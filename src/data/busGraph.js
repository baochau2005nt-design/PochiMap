import {
  calculateDistance,
  vehicleProfiles,
  getTimeTrafficFactor,
} from "./osmGraph.js";

// POCHIMAP - ĐỒ THỊ XE BUÝT
// 1. Cấu hình đồ thị xe buýt
// Thời gian chờ xe: 5 phút.
const WAITING_TIME = 5 * 60;

// Thời gian dừng tại trạm: 20 giây.
const STOP_TIME = 20;

// Tốc độ di chuyển, đơn vị km/h.
const BUS_SPEED = vehicleProfiles.bus.defaultSpeed;

const WALKING_SPEED = vehicleProfiles.walking.defaultSpeed;

// Khoảng cách tối đa từ trạm đến hình học tuyến, đơn vị mét.
const MAX_ROUTE_SNAP_DISTANCE = 100;

// Sai số khi tính khoảng cách.
const EPSILON = 0.000001;

// Các hằng số tính toán.
const EARTH_RADIUS = 6371000;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const METERS_PER_DEGREE = EARTH_RADIUS * DEG_TO_RAD;

const KMH_TO_MS = 1 / 3.6;

// 2. Các vai trò thành viên trong tuyến OSM
const STOP_ROLES = new Set(["stop", "stop_entry_only", "stop_exit_only"]);

const PLATFORM_ROLES = new Set([
  "platform",
  "platform_entry_only",
  "platform_exit_only",
]);

const ROUTE_WAY_ROLES = new Set(["", "forward", "backward"]);

// 3. Các hàm hỗ trợ tính toán
function getDistance(from, to) {
  return calculateDistance(
    from.latitude,
    from.longitude,
    to.latitude,
    to.longitude,
  );
}

function calculateTime(distance, speed) {
  if (
    !Number.isFinite(distance) ||
    distance < 0 ||
    !Number.isFinite(speed) ||
    speed <= 0
  ) {
    return Infinity;
  }

  return distance / (speed * KMH_TO_MS);
}

function toRadians(value) {
  return value * DEG_TO_RAD;
}

function toCoordinate(point) {
  return [point.latitude, point.longitude];
}

function normalizeTag(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

// 4. Kiểm tra tọa độ
function isValidCoordinate(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

// 5. Kiểm tra ID của phần tử OSM
function isValidElementId(id) {
  return (
    (typeof id === "number" && Number.isSafeInteger(id)) ||
    (typeof id === "string" && id.trim() !== "")
  );
}

// 6. Kiểm tra thành viên của relation
function isValidMember(member) {
  return Boolean(
    member &&
    typeof member === "object" &&
    isValidElementId(member.ref) &&
    (member.type === "node" ||
      member.type === "way" ||
      member.type === "relation"),
  );
}

// 7. Phân loại dữ liệu OpenStreetMap
function indexOSMElements(elements) {
  const nodes = new Map();

  const ways = new Map();

  const relationMap = new Map();

  for (const element of elements) {
    if (!element || !isValidElementId(element.id)) {
      continue;
    }

    if (element.type === "node") {
      // Chỉ lưu node có tọa độ hợp lệ.
      if (!isValidCoordinate(element.lat, element.lon)) {
        continue;
      }

      const existing = nodes.get(element.id);

      // Ưu tiên node có đầy đủ thông tin tags.
      if (existing?.tags && !element.tags) {
        continue;
      }

      nodes.set(element.id, element);

      continue;
    }

    if (element.type === "way") {
      if (!Array.isArray(element.nodes)) {
        continue;
      }

      const existing = ways.get(element.id);

      if (existing?.tags && !element.tags) {
        continue;
      }

      ways.set(element.id, element);

      continue;
    }

    // Chỉ lấy relation mô tả tuyến xe buýt.
    if (
      element.type === "relation" &&
      element.tags?.type === "route" &&
      element.tags?.route === "bus" &&
      Array.isArray(element.members)
    ) {
      relationMap.set(element.id, element);
    }
  }

  return {
    nodes,

    ways,

    relations: [...relationMap.values()],
  };
}

// 8. Tạo khóa định danh trạm
function createStopKey(member) {
  return `${member.type}:${member.ref}`;
}

// 9. Lấy tọa độ trạm dạng node
function getNodeStopCoordinates(member, nodes) {
  const node = nodes.get(member.ref);

  if (!node || !isValidCoordinate(node.lat, node.lon)) {
    return null;
  }

  return {
    latitude: node.lat,

    longitude: node.lon,

    tags: node.tags || {},
  };
}

// 10. Lấy tọa độ trạm dạng way
function getWayStopCoordinates(member, nodes, ways) {
  const way = ways.get(member.ref);

  if (!way || !Array.isArray(way.nodes) || way.nodes.length === 0) {
    return null;
  }

  const visitedNodeIds = new Set();

  let totalLatitude = 0;
  let totalLongitude = 0;

  let validNodeCount = 0;

  for (const nodeId of way.nodes) {
    // Không tính một node nhiều lần.
    if (visitedNodeIds.has(nodeId)) {
      continue;
    }

    visitedNodeIds.add(nodeId);

    const node = nodes.get(nodeId);

    if (!node || !isValidCoordinate(node.lat, node.lon)) {
      continue;
    }

    totalLatitude += node.lat;

    totalLongitude += node.lon;

    validNodeCount++;
  }

  if (validNodeCount === 0) {
    return null;
  }

  // Lấy tọa độ trung bình của các node thuộc trạm dạng đường hoặc vùng.
  return {
    latitude: totalLatitude / validNodeCount,

    longitude: totalLongitude / validNodeCount,

    tags: way.tags || {},
  };
}

// 11. Lấy và tái sử dụng tọa độ trạm
function getStopCoordinates(member, nodes, ways, stopCoordinateCache) {
  if (!isValidMember(member)) {
    return null;
  }

  const key = createStopKey(member);

  // Tái sử dụng kết quả nếu trạm đã được xử lý ở một tuyến xe buýt khác.
  if (stopCoordinateCache.has(key)) {
    return stopCoordinateCache.get(key);
  }

  let coordinates = null;

  if (member.type === "node") {
    coordinates = getNodeStopCoordinates(member, nodes);
  } else if (member.type === "way") {
    coordinates = getWayStopCoordinates(member, nodes, ways);
  }

  // Lưu cả kết quả null để không xử lý lại những trạm bị thiếu dữ liệu.
  stopCoordinateCache.set(key, coordinates);

  return coordinates;
}

// 12. Kiểm tra vai trò trạm xe buýt
function isStopMember(member) {
  return isValidMember(member) && STOP_ROLES.has(normalizeTag(member.role));
}

function isPlatformMember(member) {
  return isValidMember(member) && PLATFORM_ROLES.has(normalizeTag(member.role));
}

// 13. Phân loại thành viên là trạm
function collectRouteStopMembers(relation) {
  const stopMembers = [];

  const platformMembers = [];

  const members = Array.isArray(relation.members) ? relation.members : [];

  // Chỉ duyệt danh sách thành viên một lần.
  for (const member of members) {
    if (!isValidMember(member)) {
      continue;
    }

    const role = normalizeTag(member.role);

    if (STOP_ROLES.has(role)) {
      stopMembers.push(member);
    } else if (PLATFORM_ROLES.has(role)) {
      platformMembers.push(member);
    }
  }

  return {
    stopMembers,
    platformMembers,
  };
}

// 14. Tạo thông tin trạm xe buýt
function createRouteStop(member, coordinates) {
  const role = normalizeTag(member.role);

  return {
    id: createStopKey(member),

    osmId: member.ref,

    name:
      coordinates.tags.name ||
      coordinates.tags["name:vi"] ||
      "Trạm xe buýt chưa có tên",

    latitude: coordinates.latitude,

    longitude: coordinates.longitude,

    // exit_only: chỉ được xuống xe.
    canBoard: !role.endsWith("exit_only"),

    // entry_only: chỉ được lên xe.
    canAlight: !role.endsWith("entry_only"),
  };
}

// 15. Chuyển danh sách thành viên thành trạm
function buildRouteStops(members, nodes, ways, stopCoordinateCache) {
  const stops = [];

  for (const member of members) {
    const coordinates = getStopCoordinates(
      member,
      nodes,
      ways,
      stopCoordinateCache,
    );

    // Không tự ý bỏ qua trạm bị thiếu vì có thể làm sai thứ tự tuyến.
    if (!coordinates) {
      return [];
    }

    stops.push(createRouteStop(member, coordinates));
  }

  return stops;
}

// 16. Lấy danh sách trạm của tuyến
function extractRouteStops(relation, nodes, ways, stopCoordinateCache) {
  const { stopMembers, platformMembers } = collectRouteStopMembers(relation);

  // Ưu tiên vị trí thực tế xe dừng. Nếu không có thì sử dụng platform.
  const selectedMembers =
    stopMembers.length > 0 ? stopMembers : platformMembers;

  if (selectedMembers.length < 2) {
    return [];
  }

  // Giữ nguyên thứ tự trạm trong relation.
  // Không loại bỏ trạm lặp vì tuyến vòng có thể đi qua cùng một trạm nhiều lần.
  return buildRouteStops(selectedMembers, nodes, ways, stopCoordinateCache);
}

// 17. Kiểm tra way thuộc tuyến xe buýt
function isRouteWay(member, way) {
  if (!isValidMember(member) || member.type !== "way" || !way) {
    return false;
  }

  // Không sử dụng trạm làm đường di chuyển.
  if (isStopMember(member) || isPlatformMember(member)) {
    return false;
  }

  const tags = way.tags || {};

  if (tags.public_transport === "platform" || tags.highway === "platform") {
    return false;
  }

  // Chỉ sử dụng way thuộc mạng lưới đường phố.
  if (!tags.highway) {
    return false;
  }

  return ROUTE_WAY_ROLES.has(normalizeTag(member.role));
}

// 18. Lấy các điểm hình học của way
function getWayPoints(way, nodes, wayPointCache) {
  if (!way || !Array.isArray(way.nodes) || way.nodes.length < 2) {
    return [];
  }

  // Tái sử dụng hình học của way giữa các tuyến xe buýt.
  if (wayPointCache.has(way.id)) {
    return wayPointCache.get(way.id);
  }

  const points = [];

  for (const nodeId of way.nodes) {
    const node = nodes.get(nodeId);

    // Không nối qua những node bị thiếu.
    if (!node || !isValidCoordinate(node.lat, node.lon)) {
      wayPointCache.set(way.id, []);

      return [];
    }

    points.push({
      id: nodeId,

      latitude: node.lat,

      longitude: node.lon,
    });
  }

  wayPointCache.set(way.id, points);

  return points;
}

// 19. Xác định chiều lưu thông của way
function getWayDirection(member, way) {
  const tags = way.tags || {};

  const role = normalizeTag(member.role);

  const oneWay = normalizeTag(tags.oneway);

  // Ưu tiên quy định riêng cho xe buýt.
  const busOneWay =
    normalizeTag(tags["oneway:bus"]) || normalizeTag(tags["oneway:psv"]);

  const effectiveOneWay = busOneWay || oneWay;

  // Không xác định chiều cố định đối với đường đổi chiều lưu thông.
  if (effectiveOneWay === "reversible" || effectiveOneWay === "alternating") {
    return null;
  }

  //  0: hai chiều.
  //  1: chiều thuận.
  // -1: chiều ngược.
  let direction = 0;

  switch (effectiveOneWay) {
    case "yes":
    case "1":
    case "true":
      direction = 1;
      break;

    case "-1":
      direction = -1;
      break;

    case "no":
    case "0":
    case "false":
      direction = 0;
      break;

    default:
      // Một số loại đường mặc định được xem là đường một chiều.
      if (
        tags.junction === "roundabout" ||
        tags.junction === "circular" ||
        tags.highway === "motorway"
      ) {
        direction = 1;
      }

      break;
  }

  // Kiểm tra chiều được khai báo trong thành viên của tuyến.
  if (role === "forward") {
    return direction === -1 ? null : 1;
  }

  if (role === "backward") {
    return direction === 1 ? null : -1;
  }

  return direction;
}

// 20. Lấy các way thuộc tuyến xe buýt
function extractRouteWays(relation, nodes, ways, wayPointCache) {
  const routeWays = [];

  for (const member of relation.members || []) {
    if (
      !isValidMember(member) ||
      member.type !== "way" ||
      isStopMember(member) ||
      isPlatformMember(member)
    ) {
      continue;
    }

    const way = ways.get(member.ref);

    // Giữ dấu ngắt khi thiếu dữ liệu.
    if (!way) {
      routeWays.push(null);

      continue;
    }

    if (!isRouteWay(member, way)) {
      continue;
    }

    const direction = getWayDirection(member, way);

    if (direction === null) {
      routeWays.push(null);

      continue;
    }

    const points = getWayPoints(way, nodes, wayPointCache);

    if (points.length < 2) {
      routeWays.push(null);

      continue;
    }

    routeWays.push({
      points,
      direction,
    });
  }

  return routeWays;
}

// 21. Lấy các chiều hợp lệ của way
function getWayOrientations(routeWay) {
  if (!routeWay || routeWay.points.length < 2) {
    return [];
  }

  const points = routeWay.points;

  const firstPoint = points[0];

  const lastPoint = points[points.length - 1];

  const orientations = [];

  // Chỉ lưu thông tin chiều duyệt, không sao chép và đảo ngược mảng.
  if (routeWay.direction !== -1) {
    orientations.push({
      points,

      reversed: false,

      start: firstPoint,

      end: lastPoint,
    });
  }

  if (routeWay.direction !== 1) {
    orientations.push({
      points,

      reversed: true,

      start: lastPoint,

      end: firstPoint,
    });
  }

  return orientations;
}

// 22. Kiểm tra khả năng nối hai way
function canConnectWays(firstOrientation, secondOrientation) {
  return firstOrientation.end.id === secondOrientation.start.id;
}

// 23. Chọn chiều cho way đầu tiên
function orientFirstWay(currentWay, nextWay, firstStop) {
  const orientations = getWayOrientations(currentWay);

  if (orientations.length === 0) {
    return null;
  }

  if (orientations.length === 1) {
    return orientations[0];
  }

  const nextOrientations = getWayOrientations(nextWay);

  let bestOrientation = null;

  let bestDistance = Infinity;

  let bestConnected = false;

  for (const orientation of orientations) {
    const connected = nextOrientations.some((nextOrientation) =>
      canConnectWays(orientation, nextOrientation),
    );

    const distance = getDistance(orientation.start, firstStop);

    // Ưu tiên chiều có thể nối với way tiếp theo, sau đó xét khoảng cách đến trạm đầu tiên.
    if (
      !bestOrientation ||
      (connected && !bestConnected) ||
      (connected === bestConnected && distance < bestDistance)
    ) {
      bestOrientation = orientation;

      bestDistance = distance;

      bestConnected = connected;
    }
  }

  return bestOrientation;
}

// 24. Chọn chiều cho way tiếp theo
function orientNextWay(currentPoints, routeWay) {
  if (currentPoints.length === 0) {
    return null;
  }

  const currentEnd = currentPoints[currentPoints.length - 1];

  const orientations = getWayOrientations(routeWay);

  for (const orientation of orientations) {
    if (currentEnd.id === orientation.start.id) {
      return orientation;
    }
  }

  return null;
}

// 25. Nối hình học theo chiều đã chọn
function appendWayPoints(target, orientation, skipFirst = false) {
  if (!orientation) {
    return;
  }

  const points = orientation.points;

  // Duyệt theo chiều ngược mà không sử dụng reverse() hoặc sao chép mảng.
  if (orientation.reversed) {
    const startIndex = points.length - (skipFirst ? 2 : 1);

    for (let i = startIndex; i >= 0; i--) {
      target.push(points[i]);
    }

    return;
  }

  // Duyệt theo chiều thuận.
  const startIndex = skipFirst ? 1 : 0;

  for (let i = startIndex; i < points.length; i++) {
    target.push(points[i]);
  }
}

// 26. Tạo đoạn hình học liên tục
function createGeometrySection(points, sectionId) {
  const cumulativeDistances = [0];

  const segments = [];

  let totalDistance = 0;

  let south = Infinity;
  let north = -Infinity;

  let west = Infinity;
  let east = -Infinity;

  // Tính phạm vi tọa độ và khoảng cách tích lũy trong cùng một vòng lặp.
  for (let i = 0; i < points.length; i++) {
    const point = points[i];

    south = Math.min(south, point.latitude);

    north = Math.max(north, point.latitude);

    west = Math.min(west, point.longitude);

    east = Math.max(east, point.longitude);

    if (i === 0) {
      continue;
    }

    const previous = points[i - 1];

    const distance = getDistance(previous, point);

    if (!Number.isFinite(distance) || distance < 0) {
      return null;
    }

    // Lưu thông tin từng đoạn đường để phục vụ việc chiếu trạm lên tuyến.
    segments.push({
      index: i - 1,

      start: previous,

      end: point,

      distance,

      startDistance: totalDistance,

      south: Math.min(previous.latitude, point.latitude),

      north: Math.max(previous.latitude, point.latitude),

      west: Math.min(previous.longitude, point.longitude),

      east: Math.max(previous.longitude, point.longitude),
    });

    totalDistance += distance;

    cumulativeDistances.push(totalDistance);
  }

  return {
    id: sectionId,

    points,

    segments,

    cumulativeDistances,

    totalDistance,

    bounds: {
      south,
      west,
      north,
      east,
    },
  };
}

// 27. Ghép hình học tuyến xe buýt
function buildRouteGeometry(routeWays, firstStop) {
  const sections = [];

  let currentSection = [];

  // Lưu đoạn hình học hiện tại.
  function finishSection() {
    if (currentSection.length >= 2) {
      const section = createGeometrySection(currentSection, sections.length);

      if (section) {
        sections.push(section);
      }
    }

    currentSection = [];
  }

  // Duyệt theo thứ tự way trong relation.
  for (let i = 0; i < routeWays.length; i++) {
    const routeWay = routeWays[i];

    // Không nối qua dữ liệu bị thiếu.
    if (!routeWay) {
      finishSection();

      continue;
    }

    // Bắt đầu một đoạn hình học mới.
    if (currentSection.length === 0) {
      const orientation = orientFirstWay(routeWay, routeWays[i + 1], firstStop);

      appendWayPoints(currentSection, orientation);

      continue;
    }

    // Tìm chiều nối được với đoạn hiện tại.
    const orientation = orientNextWay(currentSection, routeWay);

    if (orientation) {
      // Bỏ node đầu tiên vì đã tồn tại ở cuối đoạn hình học trước.
      appendWayPoints(currentSection, orientation, true);

      continue;
    }

    // Nếu không nối được thì kết thúc đoạn cũ và bắt đầu đoạn mới.
    finishSection();

    const newOrientation = orientFirstWay(
      routeWay,
      routeWays[i + 1],
      firstStop,
    );

    appendWayPoints(currentSection, newOrientation);
  }

  // Lưu đoạn hình học cuối cùng.
  finishSection();

  return sections;
}

// 28. Tạo phạm vi tìm kiếm quanh trạm
function createStopSearchBounds(stop) {
  const latitudePadding = MAX_ROUTE_SNAP_DISTANCE / METERS_PER_DEGREE;

  const south = Math.max(-90, stop.latitude - latitudePadding);

  const north = Math.min(90, stop.latitude + latitudePadding);

  const referenceLatitude = Math.max(Math.abs(south), Math.abs(north));

  const longitudeScale =
    METERS_PER_DEGREE *
    Math.max(0.000001, Math.cos(toRadians(referenceLatitude)));

  const longitudePadding = MAX_ROUTE_SNAP_DISTANCE / longitudeScale;

  return {
    south,

    north,

    west: stop.longitude - longitudePadding,

    east: stop.longitude + longitudePadding,
  };
}

// 29. Kiểm tra hai phạm vi có giao nhau
function intersectsBounds(first, second) {
  return (
    first.south <= second.north &&
    first.north >= second.south &&
    first.west <= second.east &&
    first.east >= second.west
  );
}

// 30. Tạo hệ tọa độ phẳng quanh trạm
function createProjectionContext(stop) {
  const referenceLatitude = toRadians(stop.latitude);

  return {
    latitude: stop.latitude,

    longitude: stop.longitude,

    latitudeScale: METERS_PER_DEGREE,

    longitudeScale: METERS_PER_DEGREE * Math.cos(referenceLatitude),
  };
}

// 31. Chiếu trạm lên đoạn đường
function projectPointToSegment(stop, start, end, context) {
  // Chuyển tọa độ địa lý sang hệ tọa độ phẳng cục bộ.
  const startX = (start.longitude - context.longitude) * context.longitudeScale;

  const startY = (start.latitude - context.latitude) * context.latitudeScale;

  const endX = (end.longitude - context.longitude) * context.longitudeScale;

  const endY = (end.latitude - context.latitude) * context.latitudeScale;

  const dx = endX - startX;

  const dy = endY - startY;

  const lengthSquared = dx * dx + dy * dy;

  let ratio = 0;

  if (lengthSquared > 0) {
    ratio = -(startX * dx + startY * dy) / lengthSquared;
  }

  // Giới hạn hình chiếu nằm trên đoạn.
  ratio = Math.max(0, Math.min(1, ratio));

  const projectedPoint = {
    latitude: start.latitude + (end.latitude - start.latitude) * ratio,

    longitude: start.longitude + (end.longitude - start.longitude) * ratio,
  };

  // Tính khoảng cách chính xác bằng công thức Haversine.
  const distance = getDistance(stop, projectedPoint);

  return {
    point: projectedPoint,

    ratio,

    distance,
  };
}

// 32. Tìm vị trí trạm trên hình học tuyến
function findStopOnGeometry(stop, sections, previousPosition = null) {
  if (
    !stop ||
    !isValidCoordinate(stop.latitude, stop.longitude) ||
    sections.length === 0
  ) {
    return null;
  }

  let bestPosition = null;

  // Tính phạm vi và hệ tọa độ một lần cho mỗi trạm.
  const searchBounds = createStopSearchBounds(stop);

  const context = createProjectionContext(stop);

  // Không duyệt lại những section nằm trước vị trí trạm trước đó.
  const firstSectionIndex = previousPosition ? previousPosition.sectionId : 0;

  for (
    let sectionIndex = firstSectionIndex;
    sectionIndex < sections.length;
    sectionIndex++
  ) {
    const section = sections[sectionIndex];

    // Loại bỏ toàn bộ section nếu nằm ngoài phạm vi tìm kiếm.
    if (!intersectsBounds(searchBounds, section.bounds)) {
      continue;
    }

    const isPreviousSection =
      previousPosition && section.id === previousPosition.sectionId;

    // Bắt đầu từ đoạn đường của trạm trước nếu cùng section.
    const firstSegmentIndex = isPreviousSection
      ? previousPosition.segmentIndex
      : 0;

    for (let i = firstSegmentIndex; i < section.segments.length; i++) {
      const segment = section.segments[i];

      // Bỏ qua đoạn nằm ngoài phạm vi trước khi thực hiện phép chiếu.
      if (!intersectsBounds(searchBounds, segment)) {
        continue;
      }

      const projection = projectPointToSegment(
        stop,
        segment.start,
        segment.end,
        context,
      );

      if (
        !Number.isFinite(projection.distance) ||
        projection.distance > MAX_ROUTE_SNAP_DISTANCE
      ) {
        continue;
      }

      // Tính vị trí tích lũy trên tuyến.
      const positionDistance =
        segment.startDistance + segment.distance * projection.ratio;

      // Không cho phép trạm sau quay ngược về trước trạm trước.
      if (
        isPreviousSection &&
        positionDistance + EPSILON < previousPosition.positionDistance
      ) {
        continue;
      }

      // Ưu tiên hình chiếu gần trạm nhất.
      if (bestPosition && projection.distance >= bestPosition.snapDistance) {
        continue;
      }

      bestPosition = {
        sectionId: section.id,

        segmentIndex: segment.index,

        positionDistance,

        snapDistance: projection.distance,

        point: projection.point,
      };

      // Không cần tìm tiếp nếu trạm trùng với hình học tuyến.
      if (projection.distance === 0) {
        return bestPosition;
      }
    }
  }

  return bestPosition;
}

// 33. Xác định vị trí các trạm trên tuyến
function matchStopsToGeometry(stops, sections) {
  const positions = new Array(stops.length).fill(null);

  if (sections.length === 0) {
    return positions;
  }

  let previousPosition = null;

  // Duyệt theo đúng thứ tự trạm.
  for (let i = 0; i < stops.length; i++) {
    const position = findStopOnGeometry(stops[i], sections, previousPosition);

    positions[i] = position;

    // Nếu một trạm không có hình chiếu, giữ vị trí hợp lệ gần nhất trước đó.
    if (position) {
      previousPosition = position;
    }
  }

  return positions;
}

// 34. Thêm tọa độ không bị trùng
function appendUniqueCoordinate(coordinates, coordinate) {
  const previous = coordinates[coordinates.length - 1];

  if (
    previous &&
    previous[0] === coordinate[0] &&
    previous[1] === coordinate[1]
  ) {
    return;
  }

  coordinates.push(coordinate);
}

// 35. Loại bỏ tọa độ liên tiếp bị trùng
function removeDuplicateCoordinates(coordinates) {
  const result = [];

  for (const coordinate of coordinates) {
    appendUniqueCoordinate(result, coordinate);
  }

  return result;
}

// 36. Tính chiều dài hình học
function calculateGeometryDistance(coordinates) {
  let totalDistance = 0;

  for (let i = 1; i < coordinates.length; i++) {
    const previous = coordinates[i - 1];

    const current = coordinates[i];

    const distance = calculateDistance(
      previous[0],
      previous[1],
      current[0],
      current[1],
    );

    if (!Number.isFinite(distance)) {
      return Infinity;
    }

    totalDistance += distance;
  }

  return totalDistance;
}

// 37. Kiểm tra vị trí hình học hợp lệ
function isValidGeometryPosition(position, section) {
  return Boolean(
    position &&
    section &&
    position.sectionId === section.id &&
    Number.isInteger(position.segmentIndex) &&
    position.segmentIndex >= 0 &&
    position.segmentIndex < section.segments.length &&
    Number.isFinite(position.positionDistance) &&
    position.positionDistance >= 0 &&
    position.positionDistance <= section.totalDistance + EPSILON &&
    Number.isFinite(position.snapDistance) &&
    position.snapDistance >= 0 &&
    position.snapDistance <= MAX_ROUTE_SNAP_DISTANCE &&
    position.point &&
    isValidCoordinate(position.point.latitude, position.point.longitude),
  );
}

// 38. Lấy hình học giữa hai trạm
function getGeometryBetweenStops(
  startStop,
  endStop,
  startPosition,
  endPosition,
  sections,
) {
  if (!startPosition || !endPosition) {
    return null;
  }

  // Không nối qua hai section bị đứt.
  if (startPosition.sectionId !== endPosition.sectionId) {
    return null;
  }

  const section = sections[startPosition.sectionId];

  if (
    !isValidGeometryPosition(startPosition, section) ||
    !isValidGeometryPosition(endPosition, section)
  ) {
    return null;
  }

  // Không cho phép di chuyển ngược với thứ tự hình học của tuyến.
  if (
    endPosition.positionDistance + EPSILON < startPosition.positionDistance ||
    endPosition.segmentIndex < startPosition.segmentIndex
  ) {
    return null;
  }

  const roadCoordinates = [];

  // Thêm hình chiếu của trạm đầu.
  appendUniqueCoordinate(roadCoordinates, toCoordinate(startPosition.point));

  // Lấy các điểm nằm giữa hai trạm.
  for (
    let i = startPosition.segmentIndex + 1;
    i <= endPosition.segmentIndex;
    i++
  ) {
    const point = section.points[i];

    if (point) {
      appendUniqueCoordinate(roadCoordinates, toCoordinate(point));
    }
  }

  // Thêm hình chiếu của trạm cuối.
  appendUniqueCoordinate(roadCoordinates, toCoordinate(endPosition.point));

  // Tính khoảng cách theo hình học đường phố thực tế từ OSM.
  const distance = calculateGeometryDistance(roadCoordinates);

  const directDistance = getDistance(startStop, endStop);

  if (!Number.isFinite(distance) || !Number.isFinite(directDistance)) {
    return null;
  }

  // Không sử dụng hình học bằng 0 khi hai trạm có tọa độ khác nhau.
  if (distance <= EPSILON && directDistance > EPSILON) {
    return null;
  }

  // Kiểm tra giới hạn dưới của khoảng cách giữa hai hình chiếu.
  const minimumDistance = Math.max(
    0,

    directDistance - startPosition.snapDistance - endPosition.snapDistance,
  );

  if (distance + 0.01 < minimumDistance) {
    return null;
  }

  // Thêm tọa độ trạm để nối hình học với các chặng đi bộ.
  const coordinates = [];

  appendUniqueCoordinate(coordinates, toCoordinate(startStop));

  for (const coordinate of roadCoordinates) {
    appendUniqueCoordinate(coordinates, coordinate);
  }

  appendUniqueCoordinate(coordinates, toCoordinate(endStop));

  return {
    distance,

    coordinates,

    roadCoordinates,

    geometrySource: "osm-route",

    distanceSource: "osm-geometry",

    isEstimated: false,
  };
}

// 39. Tạo hình học dự phòng Haversine
function createFallbackGeometry(startStop, endStop) {
  const distance = getDistance(startStop, endStop);

  return {
    distance,

    coordinates: [toCoordinate(startStop), toCoordinate(endStop)],

    roadCoordinates: [],

    geometrySource: "straight-line",

    distanceSource: "haversine",

    isEstimated: true,
  };
}

// 40. Tạo cạnh đồ thị xe buýt
function createBusEdge(
  from,
  to,
  distance,
  time,
  type,
  route = null,
  trafficTime = time,
  geometry = null,
) {
  const edge = {
    from,

    to,

    distance,

    time,

    trafficTime,

    type,

    vehicle: type === "ride" ? "bus" : "walking",

    routeId: route?.id ?? null,

    routeNumber: route?.number ?? null,

    routeName: route?.name ?? null,

    trafficLevel: "unknown",

    trafficSource: "simulation",
  };

  // Bổ sung thông tin hình học đối với cạnh di chuyển.
  if (geometry) {
    edge.coordinates = geometry.coordinates;

    edge.roadCoordinates = geometry.roadCoordinates;

    edge.geometrySource = geometry.geometrySource;

    edge.distanceSource = geometry.distanceSource;

    edge.isDistanceEstimated = geometry.isEstimated;
  }

  return edge;
}

// 41. Khởi tạo thống kê hình học
function createGeometryStats() {
  return {
    totalRideEdges: 0,

    geometryEdges: 0,

    fallbackEdges: 0,

    geometryCoverage: 0,
  };
}

// 42. Cập nhật thống kê hình học
function updateGeometryStats(stats, geometry) {
  stats.totalRideEdges++;

  if (geometry.isEstimated) {
    stats.fallbackEdges++;
  } else {
    stats.geometryEdges++;
  }
}

// 43. Tính tỷ lệ có hình học OSM
function calculateGeometryCoverage(stats) {
  stats.geometryCoverage =
    stats.totalRideEdges > 0
      ? (stats.geometryEdges / stats.totalRideEdges) * 100
      : 0;
}

// 44. Khởi tạo đồ thị xe buýt
function createEmptyBusGraph() {
  return {
    vertices: [],

    edges: [],

    stops: [],

    routes: [],

    geometryStats: createGeometryStats(),

    vehicle: "bus",
  };
}

// 45. Tạo thông tin tuyến xe buýt
function createBusRoute(relation, routeStops) {
  const tags = relation.tags || {};

  return {
    id: relation.id,

    number: tags.ref || "Chưa rõ số tuyến",

    name: tags.name || "Tuyến xe buýt",

    from: tags.from || "",

    to: tags.to || "",

    operator: tags.operator || "",

    stops: routeStops,

    geometryStats: createGeometryStats(),
  };
}

// 46. Tạo hoặc lấy trạm dùng chung
function getOrCreateStation(stop, stationMap, vertices) {
  if (stationMap.has(stop.id)) {
    return stationMap.get(stop.id);
  }

  const station = {
    id: `station:${stop.id}`,

    stopId: stop.id,

    name: stop.name,

    latitude: stop.latitude,

    longitude: stop.longitude,

    type: "station",

    routeIds: [],
  };

  stationMap.set(stop.id, station);

  vertices.push(station);

  return station;
}

// 47. Đăng ký tuyến phục vụ tại trạm
function registerStationRoute(station, routeId, stationRouteIds) {
  let routeIds = stationRouteIds.get(station.id);

  if (!routeIds) {
    routeIds = new Set();

    stationRouteIds.set(station.id, routeIds);
  }

  // Không thêm trùng tuyến nếu xe đi qua cùng một trạm nhiều lần.
  if (routeIds.has(routeId)) {
    return;
  }

  routeIds.add(routeId);

  station.routeIds.push(routeId);
}

// 48. Tạo đỉnh riêng trên tuyến xe buýt
function createRouteVertex(route, stop, index) {
  return {
    id: `bus:${route.id}:${index}`,

    stopId: stop.id,

    routeId: route.id,

    routeNumber: route.number,

    name: stop.name,

    latitude: stop.latitude,

    longitude: stop.longitude,

    type: "bus-stop",
  };
}

// 49. Tạo cạnh lên xe và xuống xe
function addStationEdges(edges, station, routeVertex, stop, route) {
  // Cạnh lên xe: từ trạm đến trạng thái ở trên xe.
  if (stop.canBoard) {
    edges.push(
      createBusEdge(
        station.id,

        routeVertex.id,

        0,

        WAITING_TIME,

        "board",

        route,
      ),
    );
  }

  // Cạnh xuống xe: từ trạng thái trên xe về trạm.
  if (stop.canAlight) {
    edges.push(
      createBusEdge(
        routeVertex.id,

        station.id,

        0,

        0,

        "alight",

        route,
      ),
    );
  }
}

// 50. Tạo cạnh di chuyển giữa hai trạm
function createRideEdge(route, stopIndex, geometry, trafficFactor) {
  if (
    !geometry ||
    !Number.isFinite(geometry.distance) ||
    geometry.distance < 0
  ) {
    return null;
  }

  const distance = geometry.distance;

  // Thời gian xe chạy giữa hai trạm.
  const drivingTime = calculateTime(distance, BUS_SPEED);

  if (!Number.isFinite(drivingTime)) {
    return null;
  }

  // Thời gian thông thường bao gồm thời gian chạy và dừng tại trạm.
  const time = drivingTime + STOP_TIME;

  // Hệ số giao thông chỉ áp dụng cho thời gian xe đang di chuyển.
  const trafficTime = drivingTime * trafficFactor + STOP_TIME;

  if (!Number.isFinite(time) || !Number.isFinite(trafficTime)) {
    return null;
  }

  const fromId = `bus:${route.id}:${stopIndex}`;

  const toId = `bus:${route.id}:${stopIndex + 1}`;

  return createBusEdge(
    fromId,

    toId,

    distance,

    time,

    "ride",

    route,

    trafficTime,

    geometry,
  );
}

// 51. Xác định hình học của một chặng
function getRideGeometry(routeStops, stopPositions, geometrySections, index) {
  const currentStop = routeStops[index];

  const nextStop = routeStops[index + 1];

  // Ưu tiên hình học tuyến OSM.
  const geometry = getGeometryBetweenStops(
    currentStop,

    nextStop,

    stopPositions[index],

    stopPositions[index + 1],

    geometrySections,
  );

  if (geometry) {
    return geometry;
  }

  // Dự phòng khi thiếu hình học.
  return createFallbackGeometry(
    currentStop,

    nextStop,
  );
}

// 52. Xây dựng các đỉnh của tuyến
function addRouteVertices(graph, route, stationMap, stationRouteIds) {
  const routeStops = route.stops;

  for (let i = 0; i < routeStops.length; i++) {
    const stop = routeStops[i];

    // Lấy đỉnh trạm dùng chung.
    const station = getOrCreateStation(
      stop,

      stationMap,

      graph.vertices,
    );

    // Đăng ký tuyến phục vụ tại trạm.
    registerStationRoute(
      station,

      route.id,

      stationRouteIds,
    );

    // Tạo đỉnh riêng của tuyến.
    const routeVertex = createRouteVertex(
      route,

      stop,

      i,
    );

    graph.vertices.push(routeVertex);

    // Tạo cạnh lên xe và xuống xe.
    addStationEdges(
      graph.edges,

      station,

      routeVertex,

      stop,

      route,
    );
  }
}

// 53. Xây dựng các cạnh di chuyển
function addRouteRideEdges(
  graph,
  route,
  geometrySections,
  stopPositions,
  trafficFactor,
) {
  const routeStops = route.stops;

  for (let i = 0; i < routeStops.length - 1; i++) {
    const geometry = getRideGeometry(
      routeStops,

      stopPositions,

      geometrySections,

      i,
    );

    const edge = createRideEdge(
      route,

      i,

      geometry,

      trafficFactor,
    );

    if (!edge) {
      continue;
    }

    graph.edges.push(edge);

    // Cập nhật thống kê toàn đồ thị.
    updateGeometryStats(
      graph.geometryStats,

      geometry,
    );

    // Cập nhật thống kê riêng của tuyến.
    updateGeometryStats(
      route.geometryStats,

      geometry,
    );
  }

  calculateGeometryCoverage(route.geometryStats);
}

// 54. Xử lý một tuyến xe buýt
function processBusRelation(relation, graph, context) {
  const {
    nodes,

    ways,

    stationMap,

    stationRouteIds,

    stopCoordinateCache,

    wayPointCache,

    trafficFactor,
  } = context;

  // Lấy danh sách trạm của tuyến.
  const routeStops = extractRouteStops(
    relation,

    nodes,

    ways,

    stopCoordinateCache,
  );

  // Một tuyến cần ít nhất hai trạm.
  if (routeStops.length < 2) {
    return;
  }

  // Lấy các way thuộc tuyến.
  const routeWays = extractRouteWays(
    relation,

    nodes,

    ways,

    wayPointCache,
  );

  // Ghép thành các đoạn hình học liên tục theo thứ tự tuyến.
  const geometrySections = buildRouteGeometry(
    routeWays,

    routeStops[0],
  );

  // Xác định vị trí từng trạm.
  const stopPositions = matchStopsToGeometry(
    routeStops,

    geometrySections,
  );

  // Tạo thông tin tuyến.
  const route = createBusRoute(
    relation,

    routeStops,
  );

  // Tạo toàn bộ đỉnh trước khi xây dựng các cạnh di chuyển.
  addRouteVertices(
    graph,

    route,

    stationMap,

    stationRouteIds,
  );

  addRouteRideEdges(
    graph,

    route,

    geometrySections,

    stopPositions,

    trafficFactor,
  );

  graph.routes.push(route);
}

// 55. Hiển thị thống kê đồ thị
function logBusGraphStats(graph, executionTime) {
  const stats = graph.geometryStats;

  console.log("\nPOCHIMAP - ĐỒ THỊ XE BUÝT");

  console.table({
    "Số tuyến xe buýt": graph.routes.length,

    "Số trạm xe buýt": graph.stops.length,

    "Số đỉnh": graph.vertices.length,

    "Số cạnh": graph.edges.length,

    "Tổng cạnh di chuyển": stats.totalRideEdges,

    "Cạnh theo hình học OSM": stats.geometryEdges,

    "Cạnh sử dụng Haversine": stats.fallbackEdges,

    "Tỷ lệ có hình học": `${stats.geometryCoverage.toFixed(2)}%`,

    "Thời gian xây dựng đồ thị": `${executionTime.toFixed(2)} ms`,
  });
}

// 56. Chuyển dữ liệu OSM thành đồ thị xe buýt
export function convertOSMToBusGraph(elements) {
  const startTime = performance.now();

  const graph = createEmptyBusGraph();

  if (!Array.isArray(elements) || elements.length === 0) {
    return graph;
  }

  // Phân loại dữ liệu OpenStreetMap.
  const {
    nodes,

    ways,

    relations,
  } = indexOSMElements(elements);

  // Khởi tạo các bộ nhớ tạm dùng chung trong một lần xây dựng đồ thị.
  const stationMap = new Map();

  const stationRouteIds = new Map();

  const stopCoordinateCache = new Map();

  const wayPointCache = new Map();

  // Tính hệ số giao thông một lần.
  const currentTrafficFactor = getTimeTrafficFactor("bus");

  const trafficFactor =
    Number.isFinite(currentTrafficFactor) && currentTrafficFactor >= 1
      ? currentTrafficFactor
      : 1;

  // Dữ liệu dùng chung giữa các tuyến.
  const context = {
    nodes,

    ways,

    stationMap,

    stationRouteIds,

    stopCoordinateCache,

    wayPointCache,

    trafficFactor,
  };

  // Xây dựng từng tuyến xe buýt.
  for (const relation of relations) {
    processBusRelation(
      relation,

      graph,

      context,
    );
  }

  // Chuyển danh sách trạm sang mảng.
  graph.stops = [...stationMap.values()];

  // Tính tỷ lệ hình học toàn đồ thị.
  calculateGeometryCoverage(graph.geometryStats);

  const executionTime = performance.now() - startTime;

  // Hiển thị thông tin phục vụ quá trình kiểm thử và tối ưu.
  logBusGraphStats(
    graph,

    executionTime,
  );

  return graph;
}

// 57. Tạo phạm vi tìm kiếm trạm xe buýt
function createNearbySearchBounds(latitude, longitude, maxDistance) {
  const latitudePadding = maxDistance / METERS_PER_DEGREE;

  const south = Math.max(-90, latitude - latitudePadding);

  const north = Math.min(90, latitude + latitudePadding);

  const referenceLatitude = Math.max(Math.abs(south), Math.abs(north));

  const longitudeScale =
    METERS_PER_DEGREE *
    Math.max(0.000001, Math.cos(toRadians(referenceLatitude)));

  const longitudePadding = maxDistance / longitudeScale;

  return {
    south,

    north,

    west: longitude - longitudePadding,

    east: longitude + longitudePadding,
  };
}

// 58. Kiểm tra trạm nằm trong phạm vi
function isStopInsideBounds(stop, bounds) {
  return (
    stop.latitude >= bounds.south &&
    stop.latitude <= bounds.north &&
    stop.longitude >= bounds.west &&
    stop.longitude <= bounds.east
  );
}

// 59. Tìm các trạm xe buýt gần nhất
export function findNearbyBusStops(
  graph,
  latitude,
  longitude,
  maxDistance = 800,
  limit = 10,
) {
  // Kiểm tra dữ liệu đầu vào.
  if (
    !graph ||
    !Array.isArray(graph.stops) ||
    graph.stops.length === 0 ||
    !isValidCoordinate(latitude, longitude) ||
    !Number.isFinite(maxDistance) ||
    maxDistance < 0 ||
    !Number.isInteger(limit) ||
    limit <= 0
  ) {
    return [];
  }

  const location = {
    latitude,

    longitude,
  };

  // Xác định phạm vi cần tìm kiếm.
  const searchBounds = createNearbySearchBounds(
    latitude,

    longitude,

    maxDistance,
  );

  const nearbyStops = [];

  // Chỉ duyệt danh sách trạm một lần.
  for (const stop of graph.stops) {
    // Bỏ qua trạm có tọa độ không hợp lệ.
    if (!stop || !isValidCoordinate(stop.latitude, stop.longitude)) {
      continue;
    }
    // Loại nhanh các trạm nằm ngoài phạm vi tọa độ tìm kiếm.
    if (!isStopInsideBounds(stop, searchBounds)) {
      continue;
    }

    // Chỉ tính Haversine đối với những trạm có khả năng phù hợp.
    const distance = getDistance(location, stop);

    if (!Number.isFinite(distance) || distance > maxDistance) {
      continue;
    }

    nearbyStops.push({
      stop,

      distance,
    });
  }

  // Sắp xếp theo khoảng cách tăng dần.
  nearbyStops.sort((first, second) => first.distance - second.distance);

  // Chỉ lấy số lượng trạm cần thiết.
  const resultCount = Math.min(limit, nearbyStops.length);

  const result = [];

  for (let i = 0; i < resultCount; i++) {
    const { stop, distance } = nearbyStops[i];

    result.push({
      ...stop,

      distance,

      walkingTime: calculateTime(distance, WALKING_SPEED),
    });
  }

  return result;
}
