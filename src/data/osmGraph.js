// POCHIMAP - XÂY DỰNG ĐỒ THỊ OSM
const EARTH_RADIUS = 6371000;
const DEG_TO_RAD = Math.PI / 180;
const KMH_TO_MS = 1 / 3.6;

// 1. Cấu hình phương tiện di chuyển
export const vehicleProfiles = {
  car: {
    name: "Ô tô",
    maxSpeed: 60,
    defaultSpeed: 25,
    traffic: {
      free: 1,
      busy: 1.5,
      jam: 2.5,
    },
  },

  motorcycle: {
    name: "Xe máy",
    maxSpeed: 50,
    defaultSpeed: 25,
    traffic: {
      free: 1,
      busy: 1.3,
      jam: 1.8,
    },
  },

  bicycle: {
    name: "Xe đạp",
    maxSpeed: 20,
    defaultSpeed: 15,
    traffic: {
      free: 1,
      busy: 1.1,
      jam: 1.25,
    },
  },

  walking: {
    name: "Đi bộ",
    maxSpeed: 5,
    defaultSpeed: 4,
    traffic: {
      free: 1,
      busy: 1,
      jam: 1,
    },
  },

  bus: {
    name: "Xe buýt",
    maxSpeed: 50,
    defaultSpeed: 20,
    traffic: {
      free: 1,
      busy: 1.6,
      jam: 2.6,
    },
  },
};

// 2. Phân loại đường giao thông
const motorRoads = new Set([
  "motorway",
  "motorway_link",
  "trunk",
  "trunk_link",
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "tertiary",
  "tertiary_link",
  "unclassified",
  "residential",
  "living_street",
  "service",
  "road",
]);

const localRoads = new Set([
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "tertiary",
  "tertiary_link",
  "unclassified",
  "residential",
  "living_street",
  "service",
  "road",
]);

const bicycleRoads = new Set([...localRoads, "cycleway", "path", "track"]);

const walkingRoads = new Set([
  ...localRoads,
  "footway",
  "pedestrian",
  "path",
  "steps",
  "track",
]);

const restrictedAccess = new Set([
  "no",
  "private",
  "customers",
  "delivery",
  "destination",
  "agricultural",
  "forestry",
  "use_sidepath",
]);

const allowedAccess = new Set(["yes", "designated", "permissive", "official"]);

const roughSurfaces = new Set([
  "gravel",
  "ground",
  "dirt",
  "sand",
  "mud",
  "unpaved",
]);

// 3. Các hàm hỗ trợ
function normalizeVehicle(vehicle) {
  return Object.hasOwn(vehicleProfiles, vehicle) ? vehicle : "motorcycle";
}

function normalizeTag(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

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

// 4. Công thức Haversine
function calculateHaversineValue(radLat1, radLon1, radLat2, radLon2) {
  const dLat = radLat2 - radLat1;
  const dLon = radLon2 - radLon1;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(dLon / 2) ** 2;

  return Math.min(1, Math.max(0, a));
}

function haversineToDistance(value) {
  return 2 * EARTH_RADIUS * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

// Khoảng cách giữa hai tọa độ, đơn vị mét.
export function calculateDistance(lat1, lon1, lat2, lon2) {
  if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
    return Infinity;
  }

  const value = calculateHaversineValue(
    lat1 * DEG_TO_RAD,
    lon1 * DEG_TO_RAD,
    lat2 * DEG_TO_RAD,
    lon2 * DEG_TO_RAD,
  );

  return haversineToDistance(value);
}

// 5. Tốc độ ước tính theo loại đường
// Đơn vị: km/h
const roadSpeeds = {
  motorway: {
    car: 60,
    bus: 50,
  },

  motorway_link: {
    car: 40,
    bus: 35,
  },

  trunk: {
    car: 50,
    motorcycle: 45,
    bus: 40,
  },

  trunk_link: {
    car: 35,
    motorcycle: 30,
    bus: 25,
  },

  primary: {
    car: 40,
    motorcycle: 40,
    bicycle: 16,
    walking: 4,
    bus: 30,
  },

  primary_link: {
    car: 30,
    motorcycle: 30,
    bicycle: 15,
    walking: 4,
    bus: 25,
  },

  secondary: {
    car: 35,
    motorcycle: 35,
    bicycle: 16,
    walking: 4,
    bus: 25,
  },

  secondary_link: {
    car: 25,
    motorcycle: 25,
    bicycle: 14,
    walking: 4,
    bus: 20,
  },

  tertiary: {
    car: 30,
    motorcycle: 30,
    bicycle: 15,
    walking: 4,
    bus: 25,
  },

  tertiary_link: {
    car: 20,
    motorcycle: 25,
    bicycle: 14,
    walking: 4,
    bus: 20,
  },

  unclassified: {
    car: 25,
    motorcycle: 30,
    bicycle: 15,
    walking: 4,
    bus: 20,
  },

  residential: {
    car: 25,
    motorcycle: 25,
    bicycle: 15,
    walking: 4,
    bus: 20,
  },

  living_street: {
    car: 15,
    motorcycle: 15,
    bicycle: 10,
    walking: 4,
    bus: 10,
  },

  service: {
    car: 15,
    motorcycle: 15,
    bicycle: 12,
    walking: 4,
    bus: 10,
  },

  cycleway: {
    bicycle: 20,
    walking: 4,
  },

  footway: {
    bicycle: 8,
    walking: 5,
  },

  pedestrian: {
    bicycle: 8,
    walking: 5,
  },

  path: {
    bicycle: 10,
    walking: 4,
  },

  track: {
    car: 10,
    motorcycle: 15,
    bicycle: 10,
    walking: 4,
  },

  steps: {
    walking: 2,
  },

  busway: {
    bus: 30,
  },

  bus_guideway: {
    bus: 20,
  },
};

// 6. Các thẻ giới hạn tốc độ theo phương tiện
const vehicleSpeedTags = {
  car: ["maxspeed:motorcar", "maxspeed:motor_vehicle", "maxspeed"],

  motorcycle: ["maxspeed:motorcycle", "maxspeed:motor_vehicle", "maxspeed"],

  bicycle: ["maxspeed:bicycle", "maxspeed"],

  bus: ["maxspeed:bus", "maxspeed:psv", "maxspeed:motor_vehicle", "maxspeed"],

  walking: [],
};

// 7. Đọc giá trị giới hạn tốc độ
function parseSpeedLimit(value) {
  if (value === undefined || value === null) {
    return null;
  }

  const match = String(value)
    .trim()
    .match(/^(\d+(?:\.\d+)?)\s*(km\/h|kmh|kph|mph)?$/i);

  if (!match) {
    return null;
  }

  let speed = Number(match[1]);

  if (normalizeTag(match[2]) === "mph") {
    speed *= 1.609344;
  }

  return Number.isFinite(speed) && speed > 0 ? speed : null;
}

// 8. Đọc giới hạn tốc độ từ OpenStreetMap
function getSpeedLimit(tags, vehicle, direction = null) {
  const keys = vehicleSpeedTags[vehicle];

  const hasDirection = direction === "forward" || direction === "backward";

  for (const key of keys) {
    // Ưu tiên giới hạn riêng theo chiều lưu thông.
    if (hasDirection) {
      const directionalLimit = parseSpeedLimit(tags[`${key}:${direction}`]);

      if (directionalLimit !== null) {
        return directionalLimit;
      }
    }

    // Sau đó xét giới hạn chung.
    const speedLimit = parseSpeedLimit(tags[key]);

    if (speedLimit !== null) {
      return speedLimit;
    }
  }

  return null;
}

// 9. Tính tốc độ ước tính của phương tiện
export function getEstimatedSpeed(
  tags = {},
  vehicle = "motorcycle",
  direction = null,
) {
  vehicle = normalizeVehicle(vehicle);

  tags = tags || {};

  const profile = vehicleProfiles[vehicle];

  const highway = normalizeTag(tags.highway);

  let speed = roadSpeeds[highway]?.[vehicle] ?? profile.defaultSpeed;

  // Không vượt tốc độ tối đa của phương tiện.
  speed = Math.min(speed, profile.maxSpeed);

  // Xét giới hạn tốc độ trong dữ liệu OSM.
  const speedLimit = getSpeedLimit(tags, vehicle, direction);

  if (speedLimit !== null) {
    speed = Math.min(speed, speedLimit);
  }

  // Giảm tốc độ trên mặt đường khó di chuyển.
  if (roughSurfaces.has(normalizeTag(tags.surface))) {
    speed *= 0.7;
  }

  // Bảo đảm trọng số thời gian luôn hữu hạn và tốc độ luôn dương.
  if (!Number.isFinite(speed) || speed <= 0) {
    return profile.defaultSpeed;
  }

  return speed;
}

// 10. Các thẻ quyền lưu thông theo phương tiện
const vehicleAccessTags = {
  car: ["motorcar", "motor_vehicle", "vehicle", "access"],

  motorcycle: ["motorcycle", "motor_vehicle", "vehicle", "access"],

  bicycle: ["bicycle", "vehicle", "access"],

  walking: ["foot", "access"],

  bus: ["bus", "psv", "motor_vehicle", "vehicle", "access"],
};

// 11. Đọc quyền lưu thông của phương tiện
function getVehicleAccess(tags, vehicle, direction = null) {
  const keys = vehicleAccessTags[vehicle];

  const hasDirection = direction === "forward" || direction === "backward";

  // Ưu tiên quyền cụ thể của phương tiện trước quyền lưu thông chung.
  for (const key of keys) {
    if (hasDirection) {
      const directionalAccess = normalizeTag(tags[`${key}:${direction}`]);

      if (directionalAccess) {
        return directionalAccess;
      }
    }

    const access = normalizeTag(tags[key]);

    if (access) {
      return access;
    }
  }

  return "";
}

// 12. Kiểm tra quyền riêng của phương tiện
function getSpecificAccess(tags, vehicle, direction = null) {
  const keys = vehicleAccessTags[vehicle];

  const hasDirection = direction === "forward" || direction === "backward";

  for (const key of keys) {
    // Quyền lưu thông chung không được xem là quyền riêng của phương tiện.
    if (key === "access") {
      continue;
    }

    if (vehicle === "bicycle" && key !== "bicycle") {
      continue;
    }

    if (vehicle === "bus" && key !== "bus" && key !== "psv") {
      continue;
    }

    if (hasDirection) {
      const directionalAccess = normalizeTag(tags[`${key}:${direction}`]);

      if (directionalAccess) {
        return directionalAccess;
      }
    }

    const access = normalizeTag(tags[key]);

    if (access) {
      return access;
    }
  }

  return "";
}

// 13. Các loại đường không thể sử dụng
const unavailableHighways = new Set([
  "construction",
  "proposed",
  "abandoned",
  "disused",
  "razed",
  "demolished",
]);

function isUnavailableRoad(tags, highway) {
  return (
    unavailableHighways.has(highway) ||
    (Boolean(tags.construction) && normalizeTag(tags.construction) !== "no") ||
    normalizeTag(tags.disused) === "yes" ||
    normalizeTag(tags.abandoned) === "yes" ||
    normalizeTag(tags.demolished) === "yes" ||
    normalizeTag(tags.razed) === "yes"
  );
}

// 14. Các loại đường đặc biệt
const bicycleSpecialRoads = new Set([
  "footway",
  "pedestrian",
  "trunk",
  "trunk_link",
]);

const walkingSpecialRoads = new Set(["cycleway", "trunk", "trunk_link"]);

// 15. Kiểm tra loại đường theo phương tiện
function isHighwayAllowed(tags, vehicle, direction = null) {
  const highway = normalizeTag(tags.highway);

  if (!highway) {
    return false;
  }

  if (isUnavailableRoad(tags, highway)) {
    return false;
  }

  const specificAccess = getSpecificAccess(tags, vehicle, direction);

  const explicitlyAllowed = allowedAccess.has(specificAccess);

  // Đường cao tốc và đường dành riêng cho phương tiện cơ giới.
  if (
    highway === "motorway" ||
    highway === "motorway_link" ||
    normalizeTag(tags.motorroad) === "yes"
  ) {
    return vehicle === "car" || vehicle === "bus";
  }

  switch (vehicle) {
    case "car":
    case "motorcycle":
      return (
        motorRoads.has(highway) || (highway === "track" && explicitlyAllowed)
      );

    case "bicycle":
      return (
        bicycleRoads.has(highway) ||
        (bicycleSpecialRoads.has(highway) && explicitlyAllowed)
      );

    case "walking":
      return (
        walkingRoads.has(highway) ||
        (walkingSpecialRoads.has(highway) && explicitlyAllowed)
      );

    case "bus":
      return (
        motorRoads.has(highway) ||
        highway === "busway" ||
        (highway === "bus_guideway" && explicitlyAllowed)
      );

    default:
      return false;
  }
}

// 16. Đọc quy định đường một chiều
function parseOneWay(value) {
  const tag = normalizeTag(value);

  switch (tag) {
    case "-1":
      return -1;

    case "yes":
    case "1":
    case "true":
      return 1;

    case "no":
    case "0":
    case "false":
      return 0;

    case "reversible":
    case "alternating":
      // Chưa hỗ trợ đường đổi chiều theo giờ.
      return null;

    default:
      return undefined;
  }
}

// 17. Quy định một chiều riêng của phương tiện
const vehicleOneWayTags = {
  car: ["oneway:motorcar", "oneway:motor_vehicle", "oneway:vehicle"],

  motorcycle: ["oneway:motorcycle", "oneway:motor_vehicle", "oneway:vehicle"],

  bicycle: ["oneway:bicycle", "oneway:vehicle"],

  walking: ["oneway:foot"],

  bus: ["oneway:bus", "oneway:psv", "oneway:motor_vehicle", "oneway:vehicle"],
};

// 18. Kiểm tra làn xe đạp ngược chiều
const oppositeCycleways = new Set([
  "opposite",
  "opposite_lane",
  "opposite_track",
]);

function hasOppositeCycleway(tags) {
  const values = [
    tags.cycleway,
    tags["cycleway:left"],
    tags["cycleway:right"],
    tags["cycleway:both"],
  ];

  return values.some((value) => {
    return oppositeCycleways.has(normalizeTag(value));
  });
}

// 19. Xác định chiều lưu thông
function getOneWay(tags = {}, vehicle = "motorcycle") {
  vehicle = normalizeVehicle(vehicle);

  const keys = vehicleOneWayTags[vehicle];

  // Ưu tiên quy định riêng của phương tiện.
  for (const key of keys) {
    const direction = parseOneWay(tags[key]);

    if (direction !== undefined) {
      return direction;
    }
  }

  // Người đi bộ không mặc định chịu quy định một chiều của xe cơ giới.
  if (vehicle === "walking") {
    return 0;
  }

  const generalDirection = parseOneWay(tags.oneway);

  // Không suy đoán chiều lưu thông của đường thay đổi chiều theo thời gian.
  if (generalDirection === null) {
    return null;
  }

  // Xe đạp có thể đi ngược chiều nếu dữ liệu OSM ghi nhận làn ngược chiều.
  if (vehicle === "bicycle" && hasOppositeCycleway(tags)) {
    return 0;
  }

  // Xét quy định một chiều chung.
  if (generalDirection !== undefined) {
    return generalDirection;
  }

  const highway = normalizeTag(tags.highway);

  const junction = normalizeTag(tags.junction);

  // Vòng xuyến và đường cao tốc mặc định được xem là đường một chiều.
  if (
    junction === "roundabout" ||
    junction === "circular" ||
    highway === "motorway"
  ) {
    return 1;
  }

  return 0;
}

// 20. Kiểm tra quyền lưu thông theo chiều cạnh
function isDirectionAllowed(tags, vehicle, direction) {
  if (direction !== "forward" && direction !== "backward") {
    return false;
  }

  // Kiểm tra loại đường theo chiều tương ứng.
  if (!isHighwayAllowed(tags, vehicle, direction)) {
    return false;
  }

  const access = getVehicleAccess(tags, vehicle, direction);

  return !restrictedAccess.has(access);
}

// 21. Xác định các chiều cạnh hợp lệ
function getAllowedDirections(tags, vehicle) {
  const oneWay = getOneWay(tags, vehicle);

  if (oneWay === null) {
    return {
      forward: false,
      backward: false,
    };
  }

  const forward = oneWay !== -1 && isDirectionAllowed(tags, vehicle, "forward");

  const backward =
    oneWay !== 1 && isDirectionAllowed(tags, vehicle, "backward");

  return {
    forward,
    backward,
  };
}

// 22. Kiểm tra đường có phù hợp với phương tiện di chuyển hay không
export function isRoadAllowed(tags = {}, vehicle = "motorcycle") {
  vehicle = normalizeVehicle(vehicle);

  tags = tags || {};

  const directions = getAllowedDirections(tags, vehicle);

  // Chỉ cần có ít nhất một chiều hợp lệ thì đường có thể tham gia đồ thị.
  return directions.forward || directions.backward;
}

// 23. Lấy giờ hiện tại tại Việt Nam
function getCurrentHour() {
  return (new Date().getUTCHours() + 7) % 24;
}

// 24. Hệ số giao thông theo thời gian
export function getTimeTrafficFactor(
  vehicle = "motorcycle",
  hour = getCurrentHour(),
) {
  vehicle = normalizeVehicle(vehicle);

  if (!Number.isFinite(hour) || hour < 0 || hour >= 24) {
    hour = getCurrentHour();
  }

  // Người đi bộ không chịu hệ số ùn tắc xe.
  if (vehicle === "walking") {
    return 1;
  }

  const isMorningRush = hour >= 6 && hour < 9;

  const isEveningRush = hour >= 16 && hour < 20;

  switch (vehicle) {
    case "bicycle":
      return isMorningRush || isEveningRush ? 1.1 : 1;

    case "motorcycle":
      if (isMorningRush) return 1.3;
      if (isEveningRush) return 1.4;
      return 1;

    case "car":
    case "bus":
      if (isMorningRush) return 1.5;
      if (isEveningRush) return 1.7;
      return 1;

    default:
      return 1;
  }
}

// 25. Tạo giá trị giao thông ổn định
function getTrafficValue(roadId, fromId, toId) {
  const road = Number(roadId);
  const from = Number(fromId);
  const to = Number(toId);

  if (Number.isFinite(road) && Number.isFinite(from) && Number.isFinite(to)) {
    return Math.abs(
      ((road % 100) * 31 + (from % 100) * 17 + (to % 100) * 13) % 100,
    );
  }

  // Hỗ trợ trường hợp ID không phải số.
  const key = `${roadId}:${fromId}:${toId}`;

  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = (Math.imul(hash, 31) + key.charCodeAt(i)) | 0;
  }

  return Math.abs(hash % 100);
}

// 26. Mô phỏng trạng thái giao thông
function getTrafficStatus(roadId, fromId, toId, vehicle, timeFactor) {
  if (vehicle === "walking") {
    return {
      trafficLevel: "free",
      baseTrafficFactor: 1,
      trafficFactor: 1,
    };
  }

  const value = getTrafficValue(roadId, fromId, toId);

  let trafficLevel;

  if (value < 60) {
    trafficLevel = "free";
  } else if (value < 85) {
    trafficLevel = "busy";
  } else {
    trafficLevel = "jam";
  }

  const profile = vehicleProfiles[vehicle];

  const baseTrafficFactor = profile.traffic[trafficLevel];

  return {
    trafficLevel,

    baseTrafficFactor,

    trafficFactor: baseTrafficFactor * timeFactor,
  };
}

// 27. Cập nhật giao thông của đồ thị
export function updateGraphTraffic(graph) {
  if (!graph || !Array.isArray(graph.edges)) {
    return;
  }

  const hour = getCurrentHour();

  // Tính hệ số theo giờ một lần cho mỗi loại phương tiện.
  const timeFactors = {};

  for (const vehicle of Object.keys(vehicleProfiles)) {
    timeFactors[vehicle] = getTimeTrafficFactor(vehicle, hour);
  }

  for (const edge of graph.edges) {
    if (!edge || !Number.isFinite(edge.time) || edge.time < 0) {
      continue;
    }

    const vehicle = normalizeVehicle(edge.vehicle ?? graph.vehicle);

    const profile = vehicleProfiles[vehicle];

    let baseFactor =
      edge.baseTrafficFactor ?? profile.traffic[edge.trafficLevel] ?? 1;

    if (!Number.isFinite(baseFactor) || baseFactor < 1) {
      baseFactor = 1;
    }

    if (vehicle === "walking") {
      baseFactor = 1;
      edge.trafficLevel = "free";
    }

    const trafficFactor = baseFactor * timeFactors[vehicle];

    edge.baseTrafficFactor = baseFactor;

    edge.trafficFactor = trafficFactor;

    edge.trafficTime = edge.time * trafficFactor;
  }
}

// 28. Tạo cạnh của đồ thị
function createEdge(
  fromId,
  toId,
  distance,
  speed,
  roadId,
  tags,
  vehicle,
  timeFactor,
) {
  // Chuyển tốc độ từ km/h sang m/s.
  const speedInMetersPerSecond = speed * KMH_TO_MS;

  if (
    !Number.isFinite(distance) ||
    distance <= 0 ||
    !Number.isFinite(speedInMetersPerSecond) ||
    speedInMetersPerSecond <= 0
  ) {
    return null;
  }

  // Thời gian di chuyển cơ bản, đơn vị giây.
  const time = distance / speedInMetersPerSecond;

  if (!Number.isFinite(time) || time <= 0) {
    return null;
  }

  const traffic = getTrafficStatus(roadId, fromId, toId, vehicle, timeFactor);

  const trafficTime = time * traffic.trafficFactor;

  if (!Number.isFinite(trafficTime)) {
    return null;
  }

  return {
    from: fromId,
    to: toId,

    roadId,

    roadName: tags.name || "Đường chưa có tên",

    highway: tags.highway,

    surface: tags.surface || "",

    vehicle,

    speed,

    distance,

    time,

    trafficLevel: traffic.trafficLevel,

    baseTrafficFactor: traffic.baseTrafficFactor,

    trafficFactor: traffic.trafficFactor,

    trafficTime,
  };
}

// 29. Kiểm tra ID của phần tử OSM
function isValidElementId(id) {
  return (
    (typeof id === "number" && Number.isSafeInteger(id)) ||
    (typeof id === "string" && id.trim() !== "")
  );
}

// 30. Lưu tọa độ các nút OpenStreetMap
function createNodeMap(elements) {
  const nodeMap = new Map();

  for (const element of elements) {
    if (
      !element ||
      element.type !== "node" ||
      !isValidElementId(element.id) ||
      !isValidCoordinate(element.lat, element.lon)
    ) {
      continue;
    }

    nodeMap.set(element.id, {
      id: element.id,

      latitude: element.lat,

      longitude: element.lon,
    });
  }

  return nodeMap;
}

// 31. Chuyển OpenStreetMap thành đồ thị
export function convertOSMToGraph(elements, vehicle = "motorcycle") {
  vehicle = normalizeVehicle(vehicle);

  const vertices = [];
  const edges = [];

  if (!Array.isArray(elements) || elements.length === 0) {
    return {
      vertices,
      edges,
      vehicle,
    };
  }

  // Tính hệ số giao thông một lần cho toàn bộ quá trình xây dựng đồ thị.
  const hour = getCurrentHour();

  const timeFactor = getTimeTrafficFactor(vehicle, hour);

  // Bước 1: Lưu các nút có tọa độ hợp lệ.
  const nodeMap = createNodeMap(elements);

  if (nodeMap.size === 0) {
    return {
      vertices,
      edges,
      vehicle,
    };
  }

  const connectedNodeIds = new Set();

  // Bước 2: Duyệt các tuyến đường.
  for (const element of elements) {
    if (!element || element.type !== "way" || !isValidElementId(element.id)) {
      continue;
    }

    const nodeIds = element.nodes;

    if (!Array.isArray(nodeIds) || nodeIds.length < 2) {
      continue;
    }

    const tags = element.tags || {};

    // Xác định chiều lưu thông hợp lệ một lần cho mỗi tuyến đường.
    const directions = getAllowedDirections(tags, vehicle);

    const allowForward = directions.forward;

    const allowBackward = directions.backward;

    if (!allowForward && !allowBackward) {
      continue;
    }

    // Tính tốc độ riêng cho từng chiều.
    const forwardSpeed = allowForward
      ? getEstimatedSpeed(tags, vehicle, "forward")
      : 0;

    const backwardSpeed = allowBackward
      ? getEstimatedSpeed(tags, vehicle, "backward")
      : 0;

    // Bước 3: Tạo cạnh giữa các nút liên tiếp.
    for (let i = 0; i < nodeIds.length - 1; i++) {
      const fromId = nodeIds[i];

      const toId = nodeIds[i + 1];

      if (fromId === toId) {
        continue;
      }

      const fromNode = nodeMap.get(fromId);

      const toNode = nodeMap.get(toId);

      if (!fromNode || !toNode) {
        continue;
      }

      // Hai chiều dùng chung khoảng cách.
      const distance = calculateDistance(
        fromNode.latitude,
        fromNode.longitude,
        toNode.latitude,
        toNode.longitude,
      );

      if (!Number.isFinite(distance) || distance <= 0) {
        continue;
      }

      let hasConnectedEdge = false;

      // Tạo cạnh theo chiều thuận.
      if (allowForward) {
        const edge = createEdge(
          fromId,
          toId,
          distance,
          forwardSpeed,
          element.id,
          tags,
          vehicle,
          timeFactor,
        );

        if (edge) {
          edges.push(edge);

          hasConnectedEdge = true;
        }
      }

      // Tạo cạnh theo chiều ngược.
      if (allowBackward) {
        const edge = createEdge(
          toId,
          fromId,
          distance,
          backwardSpeed,
          element.id,
          tags,
          vehicle,
          timeFactor,
        );

        if (edge) {
          edges.push(edge);

          hasConnectedEdge = true;
        }
      }

      // Chỉ lưu những đỉnh có cạnh hợp lệ.
      if (hasConnectedEdge) {
        connectedNodeIds.add(fromId);

        connectedNodeIds.add(toId);
      }
    }
  }

  // Bước 4: Tạo danh sách đỉnh của đồ thị.
  for (const id of connectedNodeIds) {
    const vertex = nodeMap.get(id);

    if (vertex) {
      vertices.push(vertex);
    }
  }

  // Bước 5: Trả về đồ thị hoàn chỉnh
  return {
    vertices,
    edges,
    vehicle,
  };
}

// 32. Tìm đỉnh gần tọa độ GPS nhất
export function findNearestVertex(graph, latitude, longitude) {
  if (
    !graph ||
    !Array.isArray(graph.vertices) ||
    graph.vertices.length === 0 ||
    !isValidCoordinate(latitude, longitude)
  ) {
    return null;
  }

  let nearestVertex = null;

  let minHaversine = Infinity;

  // Chuyển tọa độ cần tìm sang radian một lần.
  const radLat = latitude * DEG_TO_RAD;

  const radLon = longitude * DEG_TO_RAD;

  // Duyệt các đỉnh của đồ thị.
  for (const vertex of graph.vertices) {
    if (!vertex || !isValidCoordinate(vertex.latitude, vertex.longitude)) {
      continue;
    }

    const value = calculateHaversineValue(
      radLat,
      radLon,
      vertex.latitude * DEG_TO_RAD,
      vertex.longitude * DEG_TO_RAD,
    );

    // Chỉ so sánh giá trị Haversine, chưa cần tính khoảng cách hoàn chỉnh.
    if (value < minHaversine) {
      minHaversine = value;

      nearestVertex = vertex;
    }

    // Nếu tọa độ trùng nhau, không cần duyệt các đỉnh còn lại.
    if (minHaversine === 0) {
      break;
    }
  }

  if (!nearestVertex) {
    return null;
  }

  // Chỉ tính khoảng cách hoàn chỉnh cho đỉnh gần nhất.
  const distance = haversineToDistance(minHaversine);

  return {
    vertex: nearestVertex,

    distance,
  };
}

// 33. Hàm ước lượng cho thuật toán A*
export function calculateHeuristic(
  currentVertex,
  endVertex,
  weight = "distance",
  vehicle = "motorcycle",
) {
  if (!currentVertex || !endVertex) {
    return 0;
  }

  vehicle = normalizeVehicle(vehicle);

  // Đồ thị xe buýt có thể chứa các cạnh đi bộ, chờ xe và chuyển tuyến.
  // Sử dụng heuristic bằng 0 để bảo đảm an toàn.
  if (vehicle === "bus") {
    return 0;
  }

  // Chỉ hỗ trợ các trọng số đã xác định.
  if (weight !== "distance" && weight !== "time" && weight !== "trafficTime") {
    return 0;
  }

  // Khoảng cách đường chim bay từ đỉnh hiện tại đến đỉnh đích.
  const distance = calculateDistance(
    currentVertex.latitude,
    currentVertex.longitude,
    endVertex.latitude,
    endVertex.longitude,
  );

  if (!Number.isFinite(distance) || distance <= 0) {
    return 0;
  }

  // Chế độ tìm đường nhanh nhất.
  if (weight === "time" || weight === "trafficTime") {
    const maxSpeed = vehicleProfiles[vehicle].maxSpeed;

    const speedInMetersPerSecond = maxSpeed * KMH_TO_MS;

    if (
      !Number.isFinite(speedInMetersPerSecond) ||
      speedInMetersPerSecond <= 0
    ) {
      return 0;
    }

    // Ước lượng thời gian nhỏ nhất trong điều kiện di chuyển lý tưởng.
    return distance / speedInMetersPerSecond;
  }

  // Chế độ tìm đường ngắn nhất.
  return distance;
}
