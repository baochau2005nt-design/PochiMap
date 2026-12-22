import { fetchRouteBusNetwork, fetchRouteRoadNetwork } from "../../data/osm.js";

import {
  convertOSMToBusGraph,
  findNearbyBusStops,
} from "../../data/busGraph.js";

import {
  calculateDistance,
  convertOSMToGraph,
  findNearestVertex,
  vehicleProfiles,
  getTimeTrafficFactor,
} from "../../data/osmGraph.js";

import { dijkstra } from "../algorithms/dijkstra.js";

// 1. CẤU HÌNH TÌM ĐƯỜNG XE BUÝT
const MAX_STOP_DISTANCE = 800;
const MAX_TRANSFER_DISTANCE = 200;
const MAX_SNAP_DISTANCE = 100;
const MAX_NEARBY_STOPS = 10;

const WALKING_SPEED = vehicleProfiles.walking.defaultSpeed;

const EARTH_RADIUS = 6371000;
const DEG_TO_RAD = Math.PI / 180;
const KMH_TO_MS = 1 / 3.6;

const EPSILON = 0.000001;

// 2. CẤU HÌNH BỘ NHỚ ĐỆM
const MAX_GRAPH_CACHE = 2;
const MAX_NEAREST_CACHE = 5000;
const MAX_WALKING_CACHE = 5000;
const MAX_NEARBY_CACHE = 500;
const MAX_WALKING_RESULT_CACHE = 2000;

const GRAPH_CACHE_DURATION = 10 * 60 * 1000;

const graphCache = [];

// 3. KIỂM TRA TỌA ĐỘ
function isValidLocation(location) {
  return Boolean(
    location &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    Math.abs(location.latitude) <= 90 &&
    Math.abs(location.longitude) <= 180,
  );
}

function isSameLocation(first, second) {
  return (
    first.latitude === second.latitude && first.longitude === second.longitude
  );
}

// 4. KHOẢNG CÁCH VÀ THỜI GIAN
function getDistance(from, to) {
  if (!isValidLocation(from) || !isValidLocation(to)) {
    return Infinity;
  }

  return calculateDistance(
    from.latitude,
    from.longitude,
    to.latitude,
    to.longitude,
  );
}

function getWalkingTime(distance) {
  if (!Number.isFinite(distance) || distance < 0) {
    return Infinity;
  }

  return distance / (WALKING_SPEED * KMH_TO_MS);
}

function getCoordinateKey(location) {
  return `${location.latitude},${location.longitude}`;
}

// 5. QUẢN LÝ CACHE LRU
function getCacheValue(cache, key) {
  if (!cache.has(key)) {
    return undefined;
  }

  const value = cache.get(key);

  // Đưa dữ liệu vừa sử dụng về cuối bộ nhớ đệm.
  cache.delete(key);
  cache.set(key, value);

  return value;
}

function setCacheValue(cache, key, value, maxSize) {
  cache.delete(key);
  cache.set(key, value);

  while (cache.size > maxSize) {
    const oldestKey = cache.keys().next().value;

    cache.delete(oldestKey);
  }
}

// 6. XÓA CACHE ĐỒ THỊ
export function clearBusRoutingCache() {
  graphCache.length = 0;
}

// 7. LOẠI BỎ CACHE HẾT HẠN
function removeExpiredGraphCache(currentTime = Date.now()) {
  for (let i = graphCache.length - 1; i >= 0; i--) {
    const item = graphCache[i];

    const age = currentTime - item.createdAt;

    if (age < 0 || age >= GRAPH_CACHE_DURATION) {
      graphCache.splice(i, 1);
    }
  }
}

// 8. THỐNG KÊ BỘ NHỚ ĐỆM
export function getBusRoutingCacheStats() {
  removeExpiredGraphCache();

  const stats = {
    graphCount: graphCache.length,
    nearestEntries: 0,
    walkingEntries: 0,
    nearbyEntries: 0,
    walkingResultEntries: 0,
    transferEntries: 0,
    stateGraphEntries: 0,
    transferEdges: 0,
  };

  for (const context of graphCache) {
    stats.nearestEntries += context.nearestCache.size;

    stats.walkingEntries += context.walkingCache.size;

    stats.nearbyEntries += context.nearbyCache.size;

    stats.walkingResultEntries += context.walkingResultCache.size;

    stats.transferEntries += context.transferCache.size;

    stats.stateGraphEntries += context.stateGraphCache.size;

    for (const edges of context.transferCache.values()) {
      stats.transferEdges += edges.length;
    }
  }

  return stats;
}

// 9. TẠO LƯỚI KHÔNG GIAN 3D
function getGridPosition(location) {
  const latitude = location.latitude * DEG_TO_RAD;

  const longitude = location.longitude * DEG_TO_RAD;

  const radius = EARTH_RADIUS * Math.cos(latitude);

  const x = radius * Math.cos(longitude);

  const y = radius * Math.sin(longitude);

  const z = EARTH_RADIUS * Math.sin(latitude);

  return {
    x: Math.floor(x / MAX_TRANSFER_DISTANCE),

    y: Math.floor(y / MAX_TRANSFER_DISTANCE),

    z: Math.floor(z / MAX_TRANSFER_DISTANCE),
  };
}

function getGridKey(x, y, z) {
  return `${x}:${y}:${z}`;
}

// 10. XÂY DỰNG LƯỚI TRẠM XE BUÝT
function createSpatialGrid(stops) {
  const grid = new Map();

  for (let index = 0; index < stops.length; index++) {
    const stop = stops[index];

    if (!isValidLocation(stop)) {
      continue;
    }

    const position = getGridPosition(stop);

    const key = getGridKey(position.x, position.y, position.z);

    let cell = grid.get(key);

    if (!cell) {
      cell = [];
      grid.set(key, cell);
    }

    cell.push({
      stop,
      index,
      position,
    });
  }

  return grid;
}

// 11. TÌM TRẠM TRONG Ô LÂN CẬN
function* getNearbyGridStops(grid, stop, gridPosition = null) {
  const position = gridPosition || getGridPosition(stop);

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const key = getGridKey(position.x + x, position.y + y, position.z + z);

        const stops = grid.get(key);

        if (!stops) {
          continue;
        }

        // Trả từng trạm thay vì tạo thêm mảng trung gian.
        yield* stops;
      }
    }
  }
}

// 12. HỆ SỐ GIAO THÔNG XE BUÝT
function getBusTrafficFactor() {
  const factor = getTimeTrafficFactor("bus");

  return Number.isFinite(factor) && factor >= 1 ? factor : 1;
}

// 13. LƯU THÔNG TIN THỜI GIAN XE
function createRideTimingMap(busGraph, trafficFactor) {
  const timingMap = new Map();

  for (const edge of busGraph.edges) {
    if (edge.type !== "ride") {
      continue;
    }

    if (!Number.isFinite(edge.time) || edge.time < 0) {
      continue;
    }

    // busGraph.js sử dụng thời gian dừng 20 giây.
    const stopTime = Math.min(20, edge.time);

    const drivingTime = Math.max(0, edge.time - stopTime);

    timingMap.set(edge, {
      drivingTime,
      stopTime,
    });

    edge.trafficTime = drivingTime * trafficFactor + stopTime;
  }

  return timingMap;
}

// 14. CẬP NHẬT GIAO THÔNG TRONG CACHE
function refreshBusGraphTraffic(context, trafficFactor) {
  if (context.trafficFactor === trafficFactor) {
    return false;
  }

  // Tạo cạnh mới để không thay đổi kết quả hành trình đã trả về.
  const newTimingMap = new Map();

  const edges = context.busGraph.edges.map((edge) => {
    const timing = context.rideTimingMap.get(edge);

    if (!timing) {
      return edge;
    }

    const updatedEdge = {
      ...edge,

      trafficTime: timing.drivingTime * trafficFactor + timing.stopTime,
    };

    newTimingMap.set(updatedEdge, timing);

    return updatedEdge;
  });

  context.busGraph = {
    ...context.busGraph,
    edges,
  };

  context.rideTimingMap = newTimingMap;

  context.trafficFactor = trafficFactor;

  // Đồ thị trạng thái chứa trọng số cũ nên phải được tạo lại.
  context.stateGraphCache.clear();

  // Giữ nguyên cache đường đi bộ, trạm gần nhất và chuyển trạm.
  console.log("PochiMap - Đã cập nhật hệ số giao thông xe buýt.");

  return true;
}

// 15. TẠO CONTEXT ĐỒ THỊ
function createGraphContext(busElements, roadElements, trafficFactor) {
  const busGraph = convertOSMToBusGraph(busElements);

  const walkingGraph = convertOSMToGraph(roadElements, "walking");

  const walkingVertexMap = new Map(
    walkingGraph.vertices.map((vertex) => [vertex.id, vertex]),
  );

  const busVertexMap = new Map(
    busGraph.vertices.map((vertex) => [vertex.id, vertex]),
  );

  const rideTimingMap = createRideTimingMap(busGraph, trafficFactor);

  return {
    busElements,
    roadElements,

    busGraph,
    walkingGraph,

    walkingVertexMap,
    busVertexMap,

    spatialGrid: createSpatialGrid(busGraph.stops),

    rideTimingMap,

    nearestCache: new Map(),

    walkingCache: new Map(),

    nearbyCache: new Map(),

    walkingResultCache: new Map(),

    transferCache: new Map(),

    stateGraphCache: new Map(),

    trafficFactor,

    createdAt: Date.now(),
  };
}

// 16. TÁI SỬ DỤNG ĐỒ THỊ
function getGraphContext(busElements, roadElements) {
  removeExpiredGraphCache();

  const trafficFactor = getBusTrafficFactor();

  // Chỉ tái sử dụng khi hai nguồn dữ liệu OSM vẫn là cùng đối tượng.
  const cachedIndex = graphCache.findIndex(
    (item) =>
      item.busElements === busElements && item.roadElements === roadElements,
  );

  if (cachedIndex !== -1) {
    const cached = graphCache[cachedIndex];

    graphCache.splice(cachedIndex, 1);

    graphCache.push(cached);

    refreshBusGraphTraffic(cached, trafficFactor);

    console.log("PochiMap - Tái sử dụng đồ thị xe buýt và đi bộ.");

    return cached;
  }

  const context = createGraphContext(busElements, roadElements, trafficFactor);

  graphCache.push(context);

  while (graphCache.length > MAX_GRAPH_CACHE) {
    graphCache.shift();
  }

  console.log("PochiMap - Đã xây dựng đồ thị xe buýt và đi bộ.");

  return context;
}

// 17. TÌM ĐỈNH ĐI BỘ GẦN NHẤT
function getNearestWalkingVertex(context, location) {
  if (!isValidLocation(location)) {
    return null;
  }

  const key = getCoordinateKey(location);

  const cached = getCacheValue(context.nearestCache, key);

  if (cached !== undefined) {
    return cached;
  }

  const nearest = findNearestVertex(
    context.walkingGraph,
    location.latitude,
    location.longitude,
  );

  const result =
    nearest && nearest.distance <= MAX_SNAP_DISTANCE ? nearest : null;

  setCacheValue(context.nearestCache, key, result, MAX_NEAREST_CACHE);

  return result;
}

// 18. TÌM TRẠM XE BUÝT CÓ CACHE
function getNearbyStops(context, location) {
  if (!isValidLocation(location)) {
    return [];
  }

  const key = getCoordinateKey(location);

  const cached = getCacheValue(context.nearbyCache, key);

  if (cached !== undefined) {
    return cached;
  }

  const stops = findNearbyBusStops(
    context.busGraph,
    location.latitude,
    location.longitude,
    MAX_STOP_DISTANCE,
    MAX_NEARBY_STOPS,
  );

  setCacheValue(context.nearbyCache, key, stops, MAX_NEARBY_CACHE);

  return stops;
}

// 19. TÌM ĐƯỜNG GIỮA HAI ĐỈNH ĐI BỘ
function getWalkingVertexPath(context, startId, endId, weight) {
  const key = JSON.stringify([weight, startId, endId]);

  const cached = getCacheValue(context.walkingCache, key);

  if (cached !== undefined) {
    return cached;
  }

  // Không cần chạy Dijkstra nếu hai đỉnh trùng nhau.
  if (startId === endId) {
    const result = {
      path: [startId],
      distance: 0,
      time: 0,
      trafficTime: 0,
    };

    setCacheValue(context.walkingCache, key, result, MAX_WALKING_CACHE);

    return result;
  }

  const result = dijkstra(startId, endId, weight, context.walkingGraph);

  if (!result) {
    setCacheValue(context.walkingCache, key, null, MAX_WALKING_CACHE);

    return null;
  }

  const walkingResult = {
    path: result.path,

    distance: result.totalDistance,

    time: result.totalTime,

    trafficTime: result.totalTrafficTime ?? result.totalTime,
  };

  setCacheValue(context.walkingCache, key, walkingResult, MAX_WALKING_CACHE);

  return walkingResult;
}

// 20. THÊM TỌA ĐỘ KHÔNG TRÙNG
function appendWalkingCoordinate(coordinates, latitude, longitude) {
  const previous = coordinates[coordinates.length - 1];

  if (previous && previous[0] === latitude && previous[1] === longitude) {
    return;
  }

  coordinates.push([latitude, longitude]);
}

// 21. TẠO HÌNH HỌC ĐƯỜNG ĐI BỘ
function createWalkingCoordinates(context, start, end, path) {
  const coordinates = [];

  appendWalkingCoordinate(coordinates, start.latitude, start.longitude);

  for (const vertexId of path) {
    const vertex = context.walkingVertexMap.get(vertexId);

    if (!vertex) {
      continue;
    }

    appendWalkingCoordinate(coordinates, vertex.latitude, vertex.longitude);
  }

  appendWalkingCoordinate(coordinates, end.latitude, end.longitude);

  return coordinates;
}

// 22. TÍNH ĐƯỜNG ĐI BỘ
function calculateWalkingPath(context, start, end, weight, maxDistance) {
  const directDistance = getDistance(start, end);

  // Khoảng cách thực tế không thể nhỏ hơn khoảng cách Haversine.
  if (directDistance > maxDistance + EPSILON) {
    return null;
  }

  // Hai địa điểm trùng tọa độ không cần tìm trên đồ thị.
  if (isSameLocation(start, end)) {
    return {
      distance: 0,

      time: 0,

      trafficTime: 0,

      coordinates: [
        [start.latitude, start.longitude],
        [end.latitude, end.longitude],
      ],
    };
  }

  const startNearest = getNearestWalkingVertex(context, start);

  const endNearest = getNearestWalkingVertex(context, end);

  if (!startNearest || !endNearest) {
    return null;
  }

  // Khoảng cách từ địa điểm đến đỉnh đường phố gần nhất.
  const extraDistance = startNearest.distance + endNearest.distance;

  // Tính giới hạn dưới trước khi chạy thuật toán Dijkstra.
  const minimumDistance =
    extraDistance + getDistance(startNearest.vertex, endNearest.vertex);

  if (minimumDistance > maxDistance + EPSILON) {
    return null;
  }

  const result = getWalkingVertexPath(
    context,

    startNearest.vertex.id,

    endNearest.vertex.id,

    weight,
  );

  if (!result) {
    return null;
  }

  const distance = result.distance + extraDistance;

  if (
    !Number.isFinite(distance) ||
    distance < 0 ||
    distance > maxDistance + EPSILON
  ) {
    return null;
  }

  const extraTime = getWalkingTime(extraDistance);

  const time = result.time + extraTime;

  const trafficTime = result.trafficTime + extraTime;

  if (
    !Number.isFinite(time) ||
    !Number.isFinite(trafficTime) ||
    time < 0 ||
    trafficTime < 0
  ) {
    return null;
  }

  const coordinates = createWalkingCoordinates(
    context,
    start,
    end,
    result.path,
  );

  return {
    distance,

    time,

    trafficTime,

    coordinates,
  };
}

// 23. TÌM ĐƯỜNG ĐI BỘ CÓ CACHE
function findWalkingPath(context, start, end, weight, maxDistance) {
  if (
    !context ||
    !isValidLocation(start) ||
    !isValidLocation(end) ||
    !Number.isFinite(maxDistance) ||
    maxDistance < 0 ||
    (weight !== "distance" && weight !== "time")
  ) {
    return null;
  }

  // Giữ riêng kết quả theo chiều di chuyển và chế độ tìm đường.
  const key = JSON.stringify([
    weight,

    getCoordinateKey(start),

    getCoordinateKey(end),

    maxDistance,
  ]);

  const cached = getCacheValue(context.walkingResultCache, key);

  if (cached !== undefined) {
    return cached;
  }

  const result = calculateWalkingPath(
    context,

    start,

    end,

    weight,

    maxDistance,
  );

  // Lưu cả kết quả null để tránh tìm lại đường không tồn tại.
  setCacheValue(
    context.walkingResultCache,

    key,

    result,

    MAX_WALKING_RESULT_CACHE,
  );

  return result;
}

// 24. TẠO CẠNH ĐI BỘ
function createWalkingEdge(from, to, walkingResult, type = "walk") {
  return {
    from,

    to,

    distance: walkingResult.distance,

    time: walkingResult.time,

    trafficTime: walkingResult.trafficTime,

    coordinates: walkingResult.coordinates,

    type,

    vehicle: "walking",

    routeId: null,

    routeNumber: null,

    routeName: null,
  };
}

// 25. KẾT NỐI ĐỊA ĐIỂM VỚI TRẠM
function connectLocationToStops(
  graph,
  context,
  location,
  nearbyStops,
  weight,
  direction,
) {
  let connectedCount = 0;

  for (const stop of nearbyStops) {
    const from = direction === "start" ? location : stop;

    const to = direction === "start" ? stop : location;

    const walkingResult = findWalkingPath(
      context,

      from,

      to,

      weight,

      MAX_STOP_DISTANCE,
    );

    if (!walkingResult) {
      continue;
    }

    graph.edges.push(
      createWalkingEdge(
        from.id,

        to.id,

        walkingResult,
      ),
    );

    connectedCount++;
  }

  return connectedCount;
}

// 26. KẾT NỐI ĐIỂM XUẤT PHÁT
function connectStartToStops(graph, context, start, nearbyStops, weight) {
  return connectLocationToStops(
    graph,

    context,

    start,

    nearbyStops,

    weight,

    "start",
  );
}

// 27. KẾT NỐI ĐIỂM ĐẾN
function connectStopsToEnd(graph, context, end, nearbyStops, weight) {
  return connectLocationToStops(
    graph,

    context,

    end,

    nearbyStops,

    weight,

    "end",
  );
}

// 28. KIỂM TRA KHẢ NĂNG CHUYỂN TUYẾN
function hasDifferentRoute(firstStop, secondStop) {
  const firstRoutes = firstStop.routeIds;

  const secondRoutes = secondStop.routeIds;

  if (
    !Array.isArray(firstRoutes) ||
    !Array.isArray(secondRoutes) ||
    firstRoutes.length === 0 ||
    secondRoutes.length === 0
  ) {
    return false;
  }

  // Nếu một trạm phục vụ nhiều tuyến thì tồn tại ít nhất một cặp tuyến khác nhau giữa hai trạm.
  if (firstRoutes.length > 1 || secondRoutes.length > 1) {
    return true;
  }

  // Hai trạm chỉ phục vụ cùng một tuyến thì không cần tạo cạnh chuyển tuyến.
  return firstRoutes[0] !== secondRoutes[0];
}

// 29. TÌM CẶP TRẠM CÓ THỂ CHUYỂN TUYẾN
function* findTransferPairs(context) {
  const stops = context.busGraph.stops;

  const grid = context.spatialGrid;

  for (let i = 0; i < stops.length; i++) {
    const firstStop = stops[i];

    if (!isValidLocation(firstStop)) {
      continue;
    }

    const position = getGridPosition(firstStop);

    const nearbyStops = getNearbyGridStops(
      grid,

      firstStop,

      position,
    );

    for (const item of nearbyStops) {
      // Mỗi cặp trạm chỉ xét một lần.

      if (item.index <= i) {
        continue;
      }

      const secondStop = item.stop;

      if (firstStop.id === secondStop.id) {
        continue;
      }

      // Kiểm tra tuyến trước khi thực hiện phép tính Haversine.
      if (!hasDifferentRoute(firstStop, secondStop)) {
        continue;
      }

      const directDistance = getDistance(firstStop, secondStop);

      if (directDistance > MAX_TRANSFER_DISTANCE + EPSILON) {
        continue;
      }

      yield {
        firstStop,

        secondStop,
      };
    }
  }
}

// 30. TẠO CẠNH CHUYỂN TRẠM
function addTransferEdge(edges, context, from, to, weight) {
  const walkingResult = findWalkingPath(
    context,

    from,

    to,

    weight,

    MAX_TRANSFER_DISTANCE,
  );

  if (!walkingResult) {
    return false;
  }

  edges.push(
    createWalkingEdge(
      from.id,

      to.id,

      walkingResult,

      "transfer",
    ),
  );

  return true;
}

// 31. XÂY DỰNG CÁC CẠNH CHUYỂN TUYẾN
function getTransferEdges(context, weight) {
  // Tái sử dụng cạnh chuyển trạm theo từng chế độ tìm đường.
  if (context.transferCache.has(weight)) {
    console.log("PochiMap - Tái sử dụng các cạnh chuyển trạm.");

    return context.transferCache.get(weight);
  }

  const startTime = performance.now();

  const transferEdges = [];

  let candidatePairs = 0;

  let connectedPairs = 0;

  for (const { firstStop, secondStop } of findTransferPairs(context)) {
    candidatePairs++;

    // Tìm đường theo chiều thuận.
    const forwardConnected = addTransferEdge(
      transferEdges,

      context,

      firstStop,

      secondStop,

      weight,
    );

    // Tìm riêng chiều ngược.
    // Không mặc định đường đi bộ luôn cho phép hai chiều.
    const backwardConnected = addTransferEdge(
      transferEdges,

      context,

      secondStop,

      firstStop,

      weight,
    );

    if (forwardConnected || backwardConnected) {
      connectedPairs++;
    }
  }

  // Lưu kết quả để sử dụng lại cho các chặng tiếp theo.
  context.transferCache.set(
    weight,

    transferEdges,
  );

  const executionTime = performance.now() - startTime;

  console.log("PochiMap - KẾT NỐI CHUYỂN TRẠM");

  console.table({
    "Chế độ tìm đường": weight,

    "Số cặp trạm tiềm năng": candidatePairs,

    "Số cặp kết nối được": connectedPairs,

    "Số cạnh chuyển trạm": transferEdges.length,

    "Thời gian xử lý": `${executionTime.toFixed(2)} ms`,
  });

  return transferEdges;
}

// 32. TẠO ĐỈNH TRẠNG THÁI
function addStateVertices(target, vertices) {
  for (const vertex of vertices) {
    // Trạng thái 0: Chưa di chuyển bằng xe buýt.
    target.push({
      ...vertex,

      id: `0:${vertex.id}`,
    });

    // Trạng thái 1: Đã di chuyển bằng xe buýt.
    target.push({
      ...vertex,

      id: `1:${vertex.id}`,
    });
  }
}

// 33. TẠO CẠNH TRẠNG THÁI
function addStateEdges(target, edges) {
  for (const edge of edges) {
    // Chuyển sang trạng thái 1 khi thực sự đi qua cạnh ride.
    target.push({
      ...edge,

      from: `0:${edge.from}`,

      to: edge.type === "ride" ? `1:${edge.to}` : `0:${edge.to}`,
    });

    // Sau khi đã đi xe buýt, tiếp tục duy trì trạng thái 1.
    target.push({
      ...edge,

      from: `1:${edge.from}`,

      to: `1:${edge.to}`,
    });
  }
}

// 34. TẠO ĐỒ THỊ TRẠNG THÁI CƠ SỞ
function getBaseJourneyGraph(context, weight) {
  const cached = context.stateGraphCache.get(weight);

  if (cached) {
    return cached;
  }

  const busGraph = context.busGraph;

  const transferEdges = getTransferEdges(context, weight);

  const journeyGraph = {
    vertices: [],

    edges: [],

    vehicle: "bus",
  };

  // Tạo các đỉnh trạng thái của mạng lưới xe buýt.
  addStateVertices(journeyGraph.vertices, busGraph.vertices);

  // Tạo cạnh trạng thái từ các cạnh xe buýt.
  addStateEdges(journeyGraph.edges, busGraph.edges);

  // Bổ sung cạnh chuyển trạm.
  addStateEdges(journeyGraph.edges, transferEdges);

  // Lưu đồ thị trạng thái cơ sở để tái sử dụng giữa các chặng.
  context.stateGraphCache.set(
    weight,

    journeyGraph,
  );

  return journeyGraph;
}

// 35. TẠO ĐỒ THỊ CHO TỪNG CHẶNG
function createJourneyGraph(context, start, end, connectionEdges, weight) {
  const baseGraph = getBaseJourneyGraph(context, weight);

  // Sao chép mảng để không làm thay đổi đồ thị trong cache.
  const journeyGraph = {
    vertices: [...baseGraph.vertices],

    edges: [...baseGraph.edges],

    vehicle: "bus",
  };

  // Chỉ tạo thêm trạng thái cho điểm xuất phát và điểm đến.
  addStateVertices(journeyGraph.vertices, [start, end]);

  // Chỉ tạo thêm các cạnh kết nối địa điểm với trạm.
  addStateEdges(journeyGraph.edges, connectionEdges);

  return journeyGraph;
}

// 36. KIỂM TRA HÀNH TRÌNH
function validateJourney(start, end, weight, intermediateStops) {
  if (!isValidLocation(start) || !isValidLocation(end)) {
    throw new Error("Tọa độ điểm xuất phát hoặc điểm đến không hợp lệ.");
  }

  if (weight !== "distance" && weight !== "time") {
    throw new Error("Chế độ tìm đường không hợp lệ.");
  }

  if (!Array.isArray(intermediateStops)) {
    throw new Error("Danh sách điểm dừng trung gian không hợp lệ.");
  }

  for (let i = 0; i < intermediateStops.length; i++) {
    if (!isValidLocation(intermediateStops[i])) {
      throw new Error(`Tọa độ điểm dừng thứ ${i + 1} không hợp lệ.`);
    }
  }
}

// 37. TẠO CÁC ĐIỂM HÀNH TRÌNH
function createJourneyPoints(start, end, intermediateStops) {
  const locations = [start, ...intermediateStops, end];

  return locations.map((location, index) => {
    const isStart = index === 0;

    const isEnd = index === locations.length - 1;

    let id;
    let name;
    let type;

    if (isStart) {
      id = "journey:start";

      name = location.name || "Điểm xuất phát";

      type = "start";
    } else if (isEnd) {
      id = "journey:end";

      name = location.name || "Điểm đến";

      type = "end";
    } else {
      id = `journey:stop:${index}`;

      name = location.name || `Điểm dừng ${index}`;

      type = "intermediate";
    }

    return {
      ...location,

      id,

      name,

      type,

      order: index,
    };
  });
}

// 38. KHỞI TẠO THỐNG KÊ HIỆU SUẤT
function createPerformanceDetails() {
  return {
    fetchTime: 0,

    graphTime: 0,

    connectionTime: 0,

    transferTime: 0,

    stateTime: 0,

    searchTime: 0,

    resultTime: 0,

    totalExecutionTime: 0,
  };
}

// 39. TẠO ĐỒ THỊ KẾT QUẢ
function createLegGraph(context, start, end, connectionEdges, transferEdges) {
  const busGraph = context.busGraph;

  return {
    vertices: [...busGraph.vertices, start, end],

    edges: [...busGraph.edges, ...transferEdges, ...connectionEdges],

    stops: busGraph.stops,

    routes: busGraph.routes,

    vehicle: "bus",
  };
}

// 40. TÌM ĐƯỜNG XE BUÝT MỘT CHẶNG
function findBusLeg(context, start, end, weight, legIndex) {
  const totalStartTime = performance.now();

  const performanceDetails = createPerformanceDetails();

  if (
    context.busGraph.stops.length === 0 ||
    context.walkingGraph.vertices.length === 0
  ) {
    return null;
  }

  // Tìm trạm và kết nối địa điểm
  const connectionStartTime = performance.now();

  const startStops = getNearbyStops(context, start);

  const endStops = getNearbyStops(context, end);

  if (startStops.length === 0 || endStops.length === 0) {
    return null;
  }

  // Chỉ lưu các cạnh kết nối mới, chưa sao chép đồ thị xe buýt.
  const connectionGraph = {
    edges: [],
  };

  const startConnections = connectStartToStops(
    connectionGraph,

    context,

    start,

    startStops,

    weight,
  );

  if (startConnections === 0) {
    return null;
  }

  const endConnections = connectStopsToEnd(
    connectionGraph,

    context,

    end,

    endStops,

    weight,
  );

  if (endConnections === 0) {
    return null;
  }

  performanceDetails.connectionTime = performance.now() - connectionStartTime;

  // Kết nối chuyển tuyến
  const transferStartTime = performance.now();

  const transferEdges = getTransferEdges(context, weight);

  performanceDetails.transferTime = performance.now() - transferStartTime;

  // Tạo đồ thị trạng thái
  const stateStartTime = performance.now();

  const journeyGraph = createJourneyGraph(
    context,

    start,

    end,

    connectionGraph.edges,

    weight,
  );

  performanceDetails.stateTime = performance.now() - stateStartTime;

  // Áp dụng thuật toán Dijkstra
  const searchStartTime = performance.now();

  const result = dijkstra(
    `0:${start.id}`,

    `1:${end.id}`,

    weight,

    journeyGraph,
  );

  performanceDetails.searchTime = performance.now() - searchStartTime;

  if (
    !result ||
    !Array.isArray(result.path) ||
    !Array.isArray(result.pathEdges)
  ) {
    return null;
  }

  // Xử lý kết quả tìm đường
  const resultStartTime = performance.now();

  // Loại bỏ tiền tố trạng thái để khôi phục ID đỉnh ban đầu.
  const path = result.path.map((id) => id.slice(2));

  const pathEdges = result.pathEdges.map((edge) => ({
    ...edge,

    from: edge.from.slice(2),

    to: edge.to.slice(2),

    legIndex,
  }));

  // Kiểm tra hành trình thực sự có di chuyển bằng xe buýt.
  const hasBusRide = pathEdges.some((edge) => edge.type === "ride");

  if (!hasBusRide) {
    return null;
  }

  // Chỉ tạo đồ thị kết quả khi tìm được hành trình.
  const graph = createLegGraph(
    context,

    start,

    end,

    connectionGraph.edges,

    transferEdges,
  );

  const steps = createJourneySteps(pathEdges, graph).map((step) => ({
    ...step,

    legIndex,
  }));

  const summary = summarizeJourney(pathEdges);

  performanceDetails.resultTime = performance.now() - resultStartTime;

  performanceDetails.totalExecutionTime = performance.now() - totalStartTime;

  return {
    ...result,

    path,

    pathEdges,

    vehicle: "bus",

    weight,

    legIndex,

    start,

    end,

    steps,

    summary,

    graph,

    performanceDetails,

    isEstimated: true,
  };
}

// 41. TẠO KẾT QUẢ CHẶNG ĐI BỘ
function createWalkingLegResult(
  start,
  end,
  weight,
  legIndex,
  walkingResult,
  executionTime = 0,
) {
  const edge = createWalkingEdge(
    start.id,

    end.id,

    walkingResult,
  );

  edge.legIndex = legIndex;

  const graph = {
    vertices: [start, end],

    edges: [edge],

    stops: [],

    routes: [],

    vehicle: "bus",
  };

  const pathEdges = [edge];

  const steps = createJourneySteps(pathEdges, graph).map((step) => ({
    ...step,

    legIndex,
  }));

  const performanceDetails = createPerformanceDetails();

  performanceDetails.connectionTime = executionTime;

  performanceDetails.totalExecutionTime = executionTime;

  return {
    algorithm: "Dijkstra",

    vehicle: "bus",

    weight,

    legIndex,

    start,

    end,

    path: [start.id, end.id],

    pathEdges,

    steps,

    summary: summarizeJourney(pathEdges),

    graph,

    totalWeight:
      weight === "distance"
        ? walkingResult.distance
        : walkingResult.trafficTime,

    totalDistance: walkingResult.distance,

    totalTime: walkingResult.time,

    totalTrafficTime: walkingResult.trafficTime,

    visitedCount: 0,

    examinedEdges: 0,

    executionTime: 0,

    performanceDetails,

    isEstimated: true,
  };
}

// 42. XỬ LÝ HAI ĐIỂM TRÙNG NHAU
function createSameLocationLeg(start, end, weight, legIndex) {
  return createWalkingLegResult(
    start,

    end,

    weight,

    legIndex,

    {
      distance: 0,

      time: 0,

      trafficTime: 0,

      coordinates: [
        [start.latitude, start.longitude],

        [end.latitude, end.longitude],
      ],
    },
  );
}

// 43. TẠO CHẶNG ĐI BỘ NGẮN
function createWalkingLeg(context, start, end, weight, legIndex) {
  const startTime = performance.now();

  if (isSameLocation(start, end)) {
    return createSameLocationLeg(
      start,

      end,

      weight,

      legIndex,
    );
  }

  const walkingResult = findWalkingPath(
    context,

    start,

    end,

    weight,

    MAX_STOP_DISTANCE,
  );

  if (!walkingResult) {
    return null;
  }

  const executionTime = performance.now() - startTime;

  return createWalkingLegResult(
    start,

    end,

    weight,

    legIndex,

    walkingResult,

    executionTime,
  );
}

// 44. LẤY TỌA ĐỘ CỦA CẠNH
function getEdgeCoordinates(edge, vertexMap) {
  if (Array.isArray(edge.coordinates) && edge.coordinates.length > 0) {
    return edge.coordinates;
  }

  const from = vertexMap.get(edge.from);
  const to = vertexMap.get(edge.to);

  if (!isValidLocation(from) || !isValidLocation(to)) {
    return [];
  }

  return [
    [from.latitude, from.longitude],
    [to.latitude, to.longitude],
  ];
}

// 45. PHÂN LOẠI CHẶNG ĐI BỘ
function getJourneyStepType(edge, hasRidden, hasNextRide) {
  if (edge.type !== "transfer") {
    return edge.type;
  }

  // Chỉ xem là chuyển tuyến khi đã đi xe và sẽ tiếp tục đi xe.
  return hasRidden && hasNextRide ? "transfer" : "walk";
}

// 46. XÁC ĐỊNH CẠNH XE BUÝT TIẾP THEO
function findLastRideIndex(pathEdges) {
  for (let i = pathEdges.length - 1; i >= 0; i--) {
    if (pathEdges[i].type === "ride") {
      return i;
    }
  }

  return -1;
}

// 47. THÊM TỌA ĐỘ HÀNH TRÌNH
function appendJourneyCoordinates(target, coordinates) {
  for (const coordinate of coordinates) {
    if (!Array.isArray(coordinate) || coordinate.length < 2) {
      continue;
    }

    appendWalkingCoordinate(target, coordinate[0], coordinate[1]);
  }
}

// 48. KIỂM TRA KHẢ NĂNG GHÉP CHẶNG
function canMergeJourneySteps(previous, current) {
  if (!previous || previous.type !== current.type) {
    return false;
  }

  // Ghép các cạnh đi cùng một tuyến.
  if (current.type === "ride") {
    return previous.routeId === current.routeId;
  }

  // Ghép các đoạn đi bộ liên tiếp có cùng mục đích di chuyển.
  return current.type === "walk" || current.type === "transfer";
}

// 49. GHÉP CHI TIẾT HÀNH TRÌNH
function mergeJourneySteps(previous, current) {
  previous.to = current.to;

  previous.distance += current.distance;

  previous.time += current.time;

  previous.stopCount += current.stopCount;

  appendJourneyCoordinates(previous.coordinates, current.coordinates);

  previous.isDistanceEstimated =
    previous.isDistanceEstimated || current.isDistanceEstimated;

  // Ghi nhận trường hợp một chặng sử dụng nhiều nguồn hình học.
  if (previous.geometrySource !== current.geometrySource) {
    previous.geometrySource = "mixed";
  }
}

// 50. PHÂN CHIA CHI TIẾT HÀNH TRÌNH
function createJourneySteps(pathEdges, graph) {
  const steps = [];

  const vertexMap = new Map(
    graph.vertices.map((vertex) => [vertex.id, vertex]),
  );

  const lastRideIndex = findLastRideIndex(pathEdges);

  let hasRidden = false;

  for (let i = 0; i < pathEdges.length; i++) {
    const edge = pathEdges[i];

    const from = vertexMap.get(edge.from);

    const to = vertexMap.get(edge.to);

    const type = getJourneyStepType(edge, hasRidden, i < lastRideIndex);

    const coordinates = [];

    appendJourneyCoordinates(
      coordinates,

      getEdgeCoordinates(edge, vertexMap),
    );

    const step = {
      type,

      from: from?.name || "",

      to: to?.name || "",

      routeId: edge.routeId ?? null,

      routeNumber: edge.routeNumber ?? null,

      routeName: edge.routeName ?? null,

      distance: edge.distance,

      time: edge.trafficTime ?? edge.time,

      coordinates,

      stopCount: type === "ride" ? 1 : 0,

      geometrySource: edge.geometrySource ?? null,

      isDistanceEstimated: edge.isDistanceEstimated ?? false,
    };

    const previousStep = steps[steps.length - 1];

    if (canMergeJourneySteps(previousStep, step)) {
      mergeJourneySteps(previousStep, step);
    } else {
      steps.push(step);
    }

    if (edge.type === "ride") {
      hasRidden = true;
    }
  }

  return steps;
}

// 51. KHỞI TẠO THỐNG KÊ HÀNH TRÌNH
function createJourneySummary() {
  return {
    walkingDistance: 0,

    walkingTime: 0,

    busDistance: 0,

    busTime: 0,

    waitingTime: 0,

    boardingCount: 0,

    transferCount: 0,

    geometryRideCount: 0,

    fallbackRideCount: 0,

    totalDistance: 0,

    totalTime: 0,
  };
}

// 52. TÍNH THÔNG TIN HÀNH TRÌNH
function summarizeJourney(pathEdges) {
  const summary = createJourneySummary();

  for (const edge of pathEdges) {
    const time = edge.trafficTime ?? edge.time;

    switch (edge.type) {
      case "walk":
      case "transfer":
        summary.walkingDistance += edge.distance;

        summary.walkingTime += time;

        break;

      case "ride":
        summary.busDistance += edge.distance;

        summary.busTime += time;

        if (edge.geometrySource === "osm-route") {
          summary.geometryRideCount++;
        } else {
          summary.fallbackRideCount++;
        }

        break;

      case "board":
        summary.waitingTime += time;

        summary.boardingCount++;

        break;

      case "alight":
        // Xuống xe không phát sinh khoảng cách hoặc thời gian.
        break;
    }
  }

  summary.transferCount = Math.max(0, summary.boardingCount - 1);

  summary.totalDistance = summary.walkingDistance + summary.busDistance;

  summary.totalTime =
    summary.walkingTime + summary.busTime + summary.waitingTime;

  return summary;
}

// 53. TẠO THÔNG TIN GHÉ ĐỊA ĐIỂM
function createIntermediateStopStep(stop, stopIndex, legIndex) {
  return {
    type: "stop",

    from: stop.name,

    to: stop.name,

    name: stop.name,

    stopId: stop.id,

    stopIndex,

    legIndex,

    routeId: null,

    routeNumber: null,

    routeName: null,

    distance: 0,

    // Không tính thời gian người dùng ở lại địa điểm trung gian.
    time: 0,

    stopCount: 0,

    coordinates: [[stop.latitude, stop.longitude]],

    geometrySource: null,

    isDistanceEstimated: false,
  };
}

// 54. TỔNG HỢP ĐỒ THỊ CÁC CHẶNG
function combineJourneyGraphs(legs) {
  const vertexMap = new Map();

  const stationMap = new Map();

  const routeMap = new Map();

  const visitedEdges = new Set();

  const edges = [];

  for (const leg of legs) {
    const graph = leg.graph;

    if (!graph) {
      continue;
    }

    // Loại bỏ các đỉnh trùng ID.
    for (const vertex of graph.vertices) {
      if (!vertexMap.has(vertex.id)) {
        vertexMap.set(vertex.id, vertex);
      }
    }

    // Các cạnh cơ sở được dùng chung giữa nhiều chặng.
    // Set kiểm tra theo đối tượng để không làm mất cạnh song song.
    for (const edge of graph.edges) {
      if (visitedEdges.has(edge)) {
        continue;
      }

      visitedEdges.add(edge);

      edges.push(edge);
    }

    for (const station of graph.stops || []) {
      if (!stationMap.has(station.id)) {
        stationMap.set(station.id, station);
      }
    }

    for (const route of graph.routes || []) {
      if (!routeMap.has(route.id)) {
        routeMap.set(route.id, route);
      }
    }
  }

  return {
    vertices: [...vertexMap.values()],

    edges,

    stops: [...stationMap.values()],

    routes: [...routeMap.values()],

    vehicle: "bus",
  };
}

// 55. CỘNG THỐNG KÊ CỦA MỘT CHẶNG
function addLegSummary(target, source) {
  target.walkingDistance += source.walkingDistance;

  target.walkingTime += source.walkingTime;

  target.busDistance += source.busDistance;

  target.busTime += source.busTime;

  target.waitingTime += source.waitingTime;

  target.boardingCount += source.boardingCount;

  target.transferCount += source.transferCount;

  target.geometryRideCount += source.geometryRideCount;

  target.fallbackRideCount += source.fallbackRideCount;

  target.totalDistance += source.totalDistance;

  target.totalTime += source.totalTime;
}

// 56. TỔNG HỢP HIỆU SUẤT CÁC CHẶNG
function combineLegPerformance(legs) {
  const performanceDetails = createPerformanceDetails();

  for (const leg of legs) {
    const details = leg.performanceDetails;

    if (!details) {
      continue;
    }

    for (const key of Object.keys(performanceDetails)) {
      const value = details[key];

      if (Number.isFinite(value) && value >= 0) {
        performanceDetails[key] += value;
      }
    }
  }

  return performanceDetails;
}

// 57. TỔNG HỢP KẾT QUẢ HÀNH TRÌNH
function combineJourneyResults(legs, journeyPoints, weight) {
  const path = [];

  const pathEdges = [];

  const steps = [];

  const summary = createJourneySummary();

  let totalWeight = 0;

  let totalDistance = 0;

  let totalTime = 0;

  let totalTrafficTime = 0;

  let visitedCount = 0;

  let examinedEdges = 0;

  let executionTime = 0;

  let busLegCount = 0;

  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i];

    // Không lặp lại đỉnh nối giữa hai chặng liên tiếp.
    const firstPathIndex = i === 0 ? 0 : 1;

    for (let j = firstPathIndex; j < leg.path.length; j++) {
      path.push(leg.path[j]);
    }

    for (const edge of leg.pathEdges) {
      pathEdges.push(edge);
    }

    for (const step of leg.steps) {
      steps.push(step);
    }

    // Tổng hợp trọng số.
    totalWeight += leg.totalWeight;

    totalDistance += leg.totalDistance;

    totalTime += leg.totalTime;

    totalTrafficTime += leg.totalTrafficTime;

    // Tổng hợp thông tin thuật toán.
    visitedCount += leg.visitedCount ?? 0;

    examinedEdges += leg.examinedEdges ?? 0;

    executionTime += leg.executionTime ?? 0;

    // Tái sử dụng thống kê đã tính ở từng chặng.
    addLegSummary(summary, leg.summary);

    if (leg.pathEdges.some((edge) => edge.type === "ride")) {
      busLegCount++;
    }

    // Thêm bước ghé địa điểm giữa hai chặng.
    if (i < legs.length - 1) {
      const stop = journeyPoints[i + 1];

      steps.push(createIntermediateStopStep(stop, i + 1, i));
    }
  }

  // Chỉ tính chuyển tuyến trong phạm vi từng chặng.
  summary.intermediateStopCount = journeyPoints.length - 2;

  summary.legCount = legs.length;

  summary.busLegCount = busLegCount;

  summary.walkingLegCount = legs.length - busLegCount;

  // Không xem việc lên xe sau khi ghé địa điểm là chuyển tuyến.
  summary.reboardingAfterStopCount = Math.max(0, busLegCount - 1);

  const graph = combineJourneyGraphs(legs);

  const performanceDetails = combineLegPerformance(legs);

  return {
    algorithm: "Dijkstra",

    vehicle: "bus",

    weight,

    path,

    pathEdges,

    steps,

    summary,

    totalWeight,

    totalDistance,

    totalTime,

    totalTrafficTime,

    visitedCount,

    examinedEdges,

    executionTime,

    graph,

    legs,

    journeyPoints,

    intermediateStops: journeyPoints.slice(1, -1),

    performanceDetails,

    isEstimated: true,
  };
}

// 58. TẢI DỮ LIỆU HÀNH TRÌNH
async function loadJourneyContext(start, end, intermediateStops) {
  const fetchStartTime = performance.now();

  // Tải dữ liệu xe buýt và đường phố song song thay vì chờ từng nguồn.
  const [busElements, roadElements] = await Promise.all([
    fetchRouteBusNetwork(start, end, intermediateStops),

    fetchRouteRoadNetwork(start, end, intermediateStops),
  ]);

  const fetchTime = performance.now() - fetchStartTime;

  // Kiểm tra dữ liệu trước khi xây dựng hoặc tái sử dụng đồ thị.
  if (!Array.isArray(busElements) || !Array.isArray(roadElements)) {
    throw new Error("Dữ liệu mạng lưới giao thông không hợp lệ.");
  }

  const graphStartTime = performance.now();

  const context = getGraphContext(busElements, roadElements);

  const graphTime = performance.now() - graphStartTime;

  return {
    context,

    fetchTime,

    graphTime,
  };
}

// 59. KIỂM TRA CHẶNG CÓ XE BUÝT
function hasBusRide(leg) {
  return Boolean(
    leg &&
    Array.isArray(leg.pathEdges) &&
    leg.pathEdges.some((edge) => edge.type === "ride"),
  );
}

// 60. KIỂM TRA KẾT QUẢ CHẶNG
function isValidLeg(leg) {
  return Boolean(
    leg &&
    Number.isFinite(leg.totalWeight) &&
    leg.totalWeight >= 0 &&
    Number.isFinite(leg.totalDistance) &&
    leg.totalDistance >= 0 &&
    Number.isFinite(leg.totalTime) &&
    leg.totalTime >= 0 &&
    Number.isFinite(leg.totalTrafficTime) &&
    leg.totalTrafficTime >= 0 &&
    Array.isArray(leg.path) &&
    leg.path.length > 0 &&
    Array.isArray(leg.pathEdges),
  );
}

// 61. CỘNG HIỆU SUẤT HAI PHƯƠNG ÁN
function combineAlternativePerformance(busLeg, walkingLeg) {
  const details = createPerformanceDetails();

  for (const leg of [busLeg, walkingLeg]) {
    if (!leg?.performanceDetails) {
      continue;
    }

    for (const key of Object.keys(details)) {
      const value = leg.performanceDetails[key];

      if (Number.isFinite(value) && value >= 0) {
        details[key] += value;
      }
    }
  }

  return details;
}

// 62. CHỌN PHƯƠNG ÁN CHO MỘT CHẶNG
function selectLegAlternative(
  context,
  start,
  end,
  weight,
  legIndex,
  allowWalking,
) {
  const startTime = performance.now();

  // Không cần tải hoặc tìm đường nếu hai điểm trùng tọa độ.
  if (isSameLocation(start, end)) {
    return {
      leg: createSameLocationLeg(start, end, weight, legIndex),

      busAlternative: null,
    };
  }

  // Tìm phương án xe buýt.
  const busResult = findBusLeg(context, start, end, weight, legIndex);

  const busLeg =
    isValidLeg(busResult) && hasBusRide(busResult) ? busResult : null;

  // Chỉ cho phép chặng đi bộ riêng trong hành trình có điểm dừng.
  const walkingResult = allowWalking
    ? createWalkingLeg(context, start, end, weight, legIndex)
    : null;

  const walkingLeg = isValidLeg(walkingResult) ? walkingResult : null;

  if (!busLeg && !walkingLeg) {
    return {
      leg: null,

      busAlternative: null,
    };
  }

  // Ghi nhận chi phí xử lý của cả hai phương án tìm đường.
  const performanceDetails = combineAlternativePerformance(busLeg, walkingLeg);

  performanceDetails.totalExecutionTime = performance.now() - startTime;

  if (busLeg) {
    busLeg.performanceDetails = {
      ...performanceDetails,
    };
  }

  if (walkingLeg) {
    walkingLeg.performanceDetails = {
      ...performanceDetails,
    };
  }

  // Ưu tiên phương án đi bộ nếu có trọng số nhỏ hơn hoặc bằng phương án xe buýt.
  if (walkingLeg && (!busLeg || walkingLeg.totalWeight <= busLeg.totalWeight)) {
    const busAlternative = busLeg
      ? {
          index: legIndex,

          leg: busLeg,

          extraWeight: busLeg.totalWeight - walkingLeg.totalWeight,
        }
      : null;

    return {
      leg: walkingLeg,

      busAlternative,
    };
  }

  return {
    leg: busLeg,

    busAlternative: null,
  };
}

// 63. TÌM PHƯƠNG ÁN XE BUÝT THAY THẾ
function chooseBusAlternative(current, candidate) {
  if (!candidate) {
    return current;
  }

  if (!current || candidate.extraWeight < current.extraWeight) {
    return candidate;
  }

  return current;
}

// 64. TÌM ĐƯỜNG QUA CÁC ĐIỂM DỪNG
function findJourneyLegs(context, journeyPoints, weight, allSameLocation) {
  const legs = [];

  const allowWalking = journeyPoints.length > 2;

  let bestBusAlternative = null;

  let journeyHasBusRide = false;

  // Tìm đường lần lượt theo thứ tự các điểm người dùng chọn.
  for (let i = 0; i < journeyPoints.length - 1; i++) {
    const start = journeyPoints[i];

    const end = journeyPoints[i + 1];

    console.log(`PochiMap - Chặng ${i + 1}:`, `${start.name} → ${end.name}`);

    const { leg, busAlternative } = selectLegAlternative(
      context,

      start,

      end,

      weight,

      i,

      allowWalking,
    );

    // Không trả về hành trình bị thiếu bất kỳ chặng nào.
    if (!leg) {
      console.warn(
        `PochiMap - Không tìm được đường cho chặng ${i + 1}.`,
        `${start.name} → ${end.name}`,
      );

      return null;
    }

    legs.push(leg);

    if (hasBusRide(leg)) {
      journeyHasBusRide = true;
    }

    bestBusAlternative = chooseBusAlternative(
      bestBusAlternative,

      busAlternative,
    );
  }

  // Chế độ xe buýt phải có ít nhất một chặng thực sự đi xe buýt.
  // Ngoại lệ: toàn bộ điểm hành trình đều trùng tọa độ.
  if (!allSameLocation && !journeyHasBusRide) {
    if (!bestBusAlternative) {
      console.warn("PochiMap - Không tìm được phương án xe buýt phù hợp.");

      return null;
    }

    // Thay chặng đi bộ bằng phương án xe buýt có trọng số tăng ít nhất.
    legs[bestBusAlternative.index] = bestBusAlternative.leg;

    console.log(
      "PochiMap - Đã chọn phương án xe buýt cho chặng:",

      bestBusAlternative.index + 1,
    );

    console.log(
      "PochiMap - Trọng số tăng thêm:",

      bestBusAlternative.extraWeight.toFixed(2),
    );
  }

  return legs;
}

// 65. ĐỊNH DẠNG THỐNG KÊ
function formatMilliseconds(value) {
  return `${value.toFixed(2)} ms`;
}

function formatKilometers(value) {
  return `${(value / 1000).toFixed(2)} km`;
}

function formatMinutes(value) {
  return `${(value / 60).toFixed(2)} phút`;
}

// 66. HIỂN THỊ HIỆU SUẤT TÌM ĐƯỜNG
function logJourneyPerformance(result) {
  const details = result.performanceDetails;

  console.log("\nPOCHIMAP - HIỆU SUẤT TÌM ĐƯỜNG XE BUÝT");

  console.table({
    "Tải dữ liệu": formatMilliseconds(details.fetchTime),

    "Chuẩn bị đồ thị": formatMilliseconds(details.graphTime),

    "Kết nối điểm đi và đến": formatMilliseconds(details.connectionTime),

    "Kết nối chuyển trạm": formatMilliseconds(details.transferTime),

    "Tạo đồ thị trạng thái": formatMilliseconds(details.stateTime),

    "Chạy Dijkstra": formatMilliseconds(details.searchTime),

    "Xử lý kết quả": formatMilliseconds(details.resultTime),

    "Tổng thời gian": formatMilliseconds(details.totalExecutionTime),
  });
}

// 67. HIỂN THỊ THỐNG KÊ HÀNH TRÌNH
function logJourneySummary(result) {
  const summary = result.summary;

  console.log("\nPOCHIMAP - TỔNG HỢP HÀNH TRÌNH XE BUÝT");

  console.table({
    "Số điểm dừng trung gian": summary.intermediateStopCount,

    "Số chặng": summary.legCount,

    "Chặng có xe buýt": summary.busLegCount,

    "Chặng chỉ đi bộ": summary.walkingLegCount,

    "Tổng khoảng cách": formatKilometers(summary.totalDistance),

    "Khoảng cách đi bộ": formatKilometers(summary.walkingDistance),

    "Khoảng cách đi xe": formatKilometers(summary.busDistance),

    "Thời gian đi bộ": formatMinutes(summary.walkingTime),

    "Thời gian đi xe": formatMinutes(summary.busTime),

    "Thời gian chờ xe": formatMinutes(summary.waitingTime),

    "Tổng thời gian": formatMinutes(summary.totalTime),

    "Số lần lên xe": summary.boardingCount,

    "Số lần chuyển tuyến": summary.transferCount,

    "Lên xe lại sau điểm dừng": summary.reboardingAfterStopCount,

    "Cạnh có hình học OSM": summary.geometryRideCount,

    "Cạnh sử dụng Haversine": summary.fallbackRideCount,
  });
}

// 68. HIỂN THỊ THỐNG KÊ TỪNG CHẶNG
function logJourneyLegs(legs) {
  console.log("\nPOCHIMAP - CHI TIẾT CÁC CHẶNG");

  console.table(
    legs.map((leg, index) => ({
      Chặng: index + 1,

      "Điểm đi": leg.start.name,

      "Điểm đến": leg.end.name,

      "Phương tiện": hasBusRide(leg) ? "Xe buýt" : "Đi bộ",

      "Khoảng cách": formatKilometers(leg.totalDistance),

      "Thời gian": formatMinutes(leg.totalTrafficTime),

      "Lên xe": leg.summary.boardingCount,

      "Chuyển tuyến": leg.summary.transferCount,
    })),
  );
}

// 69. HIỂN THỊ THÔNG TIN CACHE
function logJourneyCache() {
  const stats = getBusRoutingCacheStats();

  console.log("\nPOCHIMAP - BỘ NHỚ ĐỆM XE BUÝT");

  console.table({
    "Đồ thị đã lưu": stats.graphCount,

    "Đỉnh đi bộ gần nhất": stats.nearestEntries,

    "Đường giữa hai đỉnh": stats.walkingEntries,

    "Danh sách trạm gần nhất": stats.nearbyEntries,

    "Kết quả đi bộ": stats.walkingResultEntries,

    "Cache chuyển trạm": stats.transferEntries,

    "Cạnh chuyển trạm": stats.transferEdges,

    "Đồ thị trạng thái": stats.stateGraphEntries,
  });
}

// 70. HIỂN THỊ TOÀN BỘ KẾT QUẢ
function logJourneyResult(result) {
  logJourneyPerformance(result);

  logJourneySummary(result);

  logJourneyLegs(result.legs);

  logJourneyCache();
}

// 71. TÌM HÀNH TRÌNH XE BUÝT
export async function findBusRoute(
  start,
  end,
  weight = "time",
  intermediateStops = [],
) {
  const totalStartTime = performance.now();

  // Kiểm tra dữ liệu đầu vào.
  validateJourney(
    start,

    end,

    weight,

    intermediateStops,
  );

  // Tạo danh sách điểm cần đi qua.
  const journeyPoints = createJourneyPoints(
    start,

    end,

    intermediateStops,
  );

  console.log(
    "PochiMap - Các điểm cần đi qua:",

    journeyPoints.map((point) => point.name),
  );

  // Kiểm tra toàn bộ điểm có cùng tọa độ hay không.
  const allSameLocation = journeyPoints.every((point) =>
    isSameLocation(
      point,

      journeyPoints[0],
    ),
  );

  let context = null;

  let fetchTime = 0;

  let graphTime = 0;

  // Tải dữ liệu một lần cho toàn bộ hành trình
  if (!allSameLocation) {
    const loaded = await loadJourneyContext(
      start,

      end,

      intermediateStops,
    );

    context = loaded.context;

    fetchTime = loaded.fetchTime;

    graphTime = loaded.graphTime;
  }

  // Tìm đường qua từng chặng
  const legs = findJourneyLegs(
    context,

    journeyPoints,

    weight,

    allSameLocation,
  );

  if (!legs) {
    return null;
  }

  // Tổng hợp toàn bộ hành trình
  const resultStartTime = performance.now();

  const result = combineJourneyResults(
    legs,

    journeyPoints,

    weight,
  );

  const resultTime = performance.now() - resultStartTime;

  // Hoàn thiện thống kê hiệu suất
  const details = result.performanceDetails;

  details.fetchTime = fetchTime;

  details.graphTime = graphTime;

  details.resultTime += resultTime;

  details.totalExecutionTime = performance.now() - totalStartTime;

  // Hiển thị thông tin kiểm thử
  logJourneyResult(result);

  return result;
}
