import { convertOSMToBusGraph } from "../../data/busGraph.js";

import {
  calculateDistance,
  vehicleProfiles,
  getTimeTrafficFactor,
} from "../../data/osmGraph.js";

import { dijkstra } from "./dijkstra.js";

// CẤU HÌNH KIỂM THỬ
const EPSILON = 0.01;

const BUS_SPEED = vehicleProfiles.bus.defaultSpeed;

const STOP_TIME = 20;

const testResults = [];

// TẠO DỮ LIỆU OSM GIẢ LẬP
// Tạo một nút OpenStreetMap
function createNode(id, lat, lon, name = "") {
  return {
    type: "node",
    id,
    lat,
    lon,
    tags: name ? { name } : {},
  };
}

// Tạo một đoạn đường
function createWay(id, nodes, tags = {}) {
  return {
    type: "way",
    id,
    nodes,
    tags: {
      highway: "residential",
      ...tags,
    },
  };
}

// Tạo thành viên trạm xe buýt
function createStopMember(ref) {
  return {
    type: "node",
    ref,
    role: "stop",
  };
}

// Tạo thành viên đường phố
function createWayMember(ref, role = "") {
  return {
    type: "way",
    ref,
    role,
  };
}

// Tạo một tuyến xe buýt
function createRelation(id, stopIds, wayMembers, number = "01") {
  return {
    type: "relation",
    id,

    tags: {
      type: "route",
      route: "bus",
      ref: number,
      name: `Tuyến xe buýt ${number}`,
    },

    members: [...stopIds.map(createStopMember), ...wayMembers],
  };
}

// HÀM HỖ TRỢ KIỂM THỬ
function getDistance(first, second) {
  return calculateDistance(first.lat, first.lon, second.lat, second.lon);
}

// Tính tổng chiều dài các đoạn đường
function getTotalDistance(nodes) {
  let distance = 0;

  for (let i = 1; i < nodes.length; i++) {
    distance += getDistance(nodes[i - 1], nodes[i]);
  }

  return distance;
}

// So sánh hai số có sai số nhỏ
function nearlyEqual(first, second) {
  return (
    Number.isFinite(first) &&
    Number.isFinite(second) &&
    Math.abs(first - second) <= EPSILON
  );
}

// Lấy các cạnh di chuyển bằng xe buýt
function getRideEdges(graph) {
  return graph.edges.filter((edge) => edge.type === "ride");
}

// Kiểm tra cạnh sử dụng hình học OSM
function hasOSMGeometry(edge) {
  return (
    edge &&
    edge.geometrySource === "osm-route" &&
    edge.distanceSource === "osm-geometry" &&
    edge.isDistanceEstimated === false &&
    Array.isArray(edge.roadCoordinates) &&
    edge.roadCoordinates.length >= 2
  );
}

// Kiểm tra cạnh sử dụng Haversine dự phòng
function hasFallbackGeometry(edge) {
  return (
    edge &&
    edge.geometrySource === "straight-line" &&
    edge.distanceSource === "haversine" &&
    edge.isDistanceEstimated === true &&
    Array.isArray(edge.coordinates) &&
    edge.coordinates.length === 2
  );
}

// Kiểm tra một tọa độ có đúng vị trí nút không
function matchesCoordinate(coordinate, node) {
  return (
    Array.isArray(coordinate) &&
    Math.abs(coordinate[0] - node.lat) < 0.00000001 &&
    Math.abs(coordinate[1] - node.lon) < 0.00000001
  );
}

// Kiểm tra toàn bộ danh sách tọa độ
function matchesGeometry(coordinates, nodes) {
  return (
    Array.isArray(coordinates) &&
    coordinates.length === nodes.length &&
    coordinates.every((coordinate, index) =>
      matchesCoordinate(coordinate, nodes[index]),
    )
  );
}

// Ghi nhận kết quả kiểm thử
function runTest(name, testFunction) {
  console.log(`\n--- ${name} ---`);

  let passed = false;

  try {
    passed = Boolean(testFunction());
  } catch (error) {
    console.error("Lỗi:", error.message);
  }

  testResults.push({
    "Trường hợp": name,
    "Kết quả": passed ? "PASS" : "FAIL",
  });

  console.log(`${passed ? "PASS" : "FAIL"} - ${name}`);
}

// Hiển thị thông tin cạnh
function printEdge(edge) {
  if (!edge) {
    console.log("Không tìm thấy cạnh.");
    return;
  }

  console.table({
    "Khoảng cách": `${edge.distance.toFixed(2)} m`,

    "Thời gian": `${edge.time.toFixed(2)} giây`,

    "Nguồn hình học": edge.geometrySource,

    "Nguồn khoảng cách": edge.distanceSource,

    "Sử dụng dự phòng": edge.isDistanceEstimated ? "Có" : "Không",

    "Số tọa độ": edge.coordinates?.length || 0,
  });
}

// TEST 1 - TUYẾN ĐƯỜNG THẲNG
function testStraightRoute() {
  const A = createNode(1, 10.77, 106.69, "Trạm A");

  const B = createNode(2, 10.77, 106.695, "Trạm B");

  const way = createWay(101, [1, 2]);

  const relation = createRelation(201, [1, 2], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([A, B, way, relation]);

  const [edge] = getRideEdges(graph);

  const expectedDistance = getDistance(A, B);

  printEdge(edge);

  return (
    hasOSMGeometry(edge) &&
    nearlyEqual(edge.distance, expectedDistance) &&
    matchesGeometry(edge.roadCoordinates, [A, B])
  );
}

// TEST 2 - TUYẾN ĐƯỜNG GẤP KHÚC
function testCurvedRoute() {
  const A = createNode(1, 10.77, 106.69, "Trạm A");

  const P = createNode(2, 10.775, 106.69);

  const B = createNode(3, 10.775, 106.695, "Trạm B");

  const way = createWay(101, [1, 2, 3]);

  const relation = createRelation(201, [1, 3], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([A, P, B, way, relation]);

  const [edge] = getRideEdges(graph);

  const directDistance = getDistance(A, B);

  const expectedDistance = getTotalDistance([A, P, B]);

  console.log("Khoảng cách đường chim bay:", directDistance.toFixed(2), "m");

  console.log("Khoảng cách theo tuyến:", expectedDistance.toFixed(2), "m");

  printEdge(edge);

  return (
    hasOSMGeometry(edge) &&
    nearlyEqual(edge.distance, expectedDistance) &&
    edge.distance > directDistance &&
    matchesGeometry(edge.roadCoordinates, [A, P, B])
  );
}

// TEST 3 - NHIỀU WAY LIÊN TỤC
function testConnectedWays() {
  const A = createNode(1, 10.77, 106.69);
  const P = createNode(2, 10.77, 106.695);
  const Q = createNode(3, 10.775, 106.695);
  const B = createNode(4, 10.775, 106.7);

  const way1 = createWay(101, [1, 2]);

  const way2 = createWay(102, [2, 3]);

  const way3 = createWay(103, [3, 4]);

  const relation = createRelation(
    201,
    [1, 4],
    [createWayMember(101), createWayMember(102), createWayMember(103)],
  );

  const graph = convertOSMToBusGraph([A, P, Q, B, way1, way2, way3, relation]);

  const [edge] = getRideEdges(graph);

  const expectedDistance = getTotalDistance([A, P, Q, B]);

  printEdge(edge);

  return (
    hasOSMGeometry(edge) &&
    nearlyEqual(edge.distance, expectedDistance) &&
    matchesGeometry(edge.roadCoordinates, [A, P, Q, B])
  );
}

// TEST 4 - WAY BỊ ĐẢO THỨ TỰ NÚT
function testReversedWay() {
  const A = createNode(1, 10.77, 106.69);
  const P = createNode(2, 10.77, 106.695);
  const B = createNode(3, 10.775, 106.695);

  const way1 = createWay(101, [1, 2]);

  // Way thứ hai có thứ tự nút ngược lại
  const way2 = createWay(102, [3, 2]);

  const relation = createRelation(
    201,
    [1, 3],
    [createWayMember(101), createWayMember(102)],
  );

  const graph = convertOSMToBusGraph([A, P, B, way1, way2, relation]);

  const [edge] = getRideEdges(graph);

  const expectedDistance = getTotalDistance([A, P, B]);

  printEdge(edge);

  return (
    hasOSMGeometry(edge) &&
    nearlyEqual(edge.distance, expectedDistance) &&
    matchesGeometry(edge.roadCoordinates, [A, P, B])
  );
}

// TEST 5 - ĐƯỜNG MỘT CHIỀU
function testOneWayRoute() {
  const A = createNode(1, 10.77, 106.69);
  const B = createNode(2, 10.77, 106.695);

  const way = createWay(101, [1, 2], { oneway: "yes" });

  // Tuyến đi đúng chiều đường
  const forwardRelation = createRelation(
    201,
    [1, 2],
    [createWayMember(101)],
    "01",
  );

  // Tuyến có thứ tự trạm ngược chiều đường
  const backwardRelation = createRelation(
    202,
    [2, 1],
    [createWayMember(101)],
    "02",
  );

  const graph = convertOSMToBusGraph([
    A,
    B,
    way,
    forwardRelation,
    backwardRelation,
  ]);

  const rideEdges = getRideEdges(graph);

  const forwardEdge = rideEdges.find((edge) => edge.routeId === 201);

  const backwardEdge = rideEdges.find((edge) => edge.routeId === 202);

  console.log("Chiều thuận:");
  printEdge(forwardEdge);

  console.log("Chiều ngược:");
  printEdge(backwardEdge);

  // Không sử dụng hình học ngược chiều.
  // Code hiện tại vẫn giữ cạnh Haversine dự phòng.
  return (
    hasOSMGeometry(forwardEdge) &&
    hasFallbackGeometry(backwardEdge) &&
    matchesGeometry(forwardEdge.roadCoordinates, [A, B])
  );
}

// TEST 6 - HÌNH HỌC TUYẾN BỊ ĐỨT
function testDisconnectedGeometry() {
  const A = createNode(1, 10.77, 106.69);
  const P = createNode(2, 10.77, 106.695);
  const Q = createNode(3, 10.77, 106.7);
  const B = createNode(4, 10.77, 106.705);

  const way1 = createWay(101, [1, 2]);

  const way2 = createWay(102, [3, 4]);

  // Hai way không có nút chung
  const relation = createRelation(
    201,
    [1, 4],
    [createWayMember(101), createWayMember(102)],
  );

  const graph = convertOSMToBusGraph([A, P, Q, B, way1, way2, relation]);

  const [edge] = getRideEdges(graph);

  printEdge(edge);

  return (
    hasFallbackGeometry(edge) && nearlyEqual(edge.distance, getDistance(A, B))
  );
}

// TEST 7 - THIẾU DỮ LIỆU NÚT ĐƯỜNG
function testMissingNode() {
  const A = createNode(1, 10.77, 106.69);
  const B = createNode(2, 10.77, 106.695);

  // Nút 999 không tồn tại trong dữ liệu
  const way = createWay(101, [1, 999, 2]);

  const relation = createRelation(201, [1, 2], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([A, B, way, relation]);

  const [edge] = getRideEdges(graph);

  printEdge(edge);

  return (
    hasFallbackGeometry(edge) && nearlyEqual(edge.distance, getDistance(A, B))
  );
}

// TEST 8 - TRẠM LỆCH KHỎI TIM ĐƯỜNG
function testOffsetStops() {
  // Hai nút nằm trên đường
  const P = createNode(1, 10.77, 106.69);
  const Q = createNode(2, 10.77, 106.695);

  // Hai trạm cách tim đường khoảng 22 m
  const A = createNode(3, 10.7702, 106.69);
  const B = createNode(4, 10.7702, 106.695);

  const way = createWay(101, [1, 2]);

  const relation = createRelation(201, [3, 4], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([P, Q, A, B, way, relation]);

  const [edge] = getRideEdges(graph);

  const expectedDistance = getDistance(P, Q);

  console.log(
    "Khoảng cách từ trạm đến tim đường:",
    getDistance(A, P).toFixed(2),
    "m",
  );

  printEdge(edge);

  return (
    hasOSMGeometry(edge) &&
    nearlyEqual(edge.distance, expectedDistance) &&
    matchesGeometry(edge.roadCoordinates, [P, Q]) &&
    matchesGeometry(edge.coordinates, [A, P, Q, B])
  );
}

// TEST 9 - TRẠM QUÁ XA TUYẾN
function testFarAwayStops() {
  const P = createNode(1, 10.77, 106.69);
  const Q = createNode(2, 10.77, 106.695);

  // Hai trạm cách tim đường khoảng 222 m
  const A = createNode(3, 10.772, 106.69);
  const B = createNode(4, 10.772, 106.695);

  const way = createWay(101, [1, 2]);

  const relation = createRelation(201, [3, 4], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([P, Q, A, B, way, relation]);

  const [edge] = getRideEdges(graph);

  console.log(
    "Khoảng cách từ trạm đến tim đường:",
    getDistance(A, P).toFixed(2),
    "m",
  );

  printEdge(edge);

  return (
    hasFallbackGeometry(edge) && nearlyEqual(edge.distance, getDistance(A, B))
  );
}

// TEST 10 - TUYẾN ĐƯỜNG VÒNG
function testCircularRoute() {
  const A = createNode(1, 10.77, 106.69);
  const B = createNode(2, 10.77, 106.695);
  const C = createNode(3, 10.775, 106.695);
  const D = createNode(4, 10.775, 106.69);

  // Tuyến đường khép kín A → B → C → D → A
  const way = createWay(101, [1, 2, 3, 4, 1], { oneway: "yes" });

  const relation = createRelation(201, [1, 2, 3, 4, 1], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([A, B, C, D, way, relation]);

  const rideEdges = getRideEdges(graph);

  const expectedSegments = [
    [A, B],
    [B, C],
    [C, D],
    [D, A],
  ];

  const expectedDistance = getTotalDistance([A, B, C, D, A]);

  const actualDistance = rideEdges.reduce(
    (total, edge) => total + edge.distance,
    0,
  );

  console.log("Chiều dài vòng dự kiến:", expectedDistance.toFixed(2), "m");

  console.log("Chiều dài vòng thực tế:", actualDistance.toFixed(2), "m");

  return (
    rideEdges.length === 4 &&
    rideEdges.every(
      (edge, index) =>
        hasOSMGeometry(edge) &&
        nearlyEqual(edge.distance, getTotalDistance(expectedSegments[index])) &&
        matchesGeometry(edge.roadCoordinates, expectedSegments[index]),
    ) &&
    nearlyEqual(actualDistance, expectedDistance)
  );
}

// TEST 11 - TÍNH THỜI GIAN DI CHUYỂN
function testTravelTime() {
  const A = createNode(1, 10.77, 106.69);
  const P = createNode(2, 10.775, 106.69);
  const B = createNode(3, 10.775, 106.695);

  const way = createWay(101, [1, 2, 3]);

  const relation = createRelation(201, [1, 3], [createWayMember(101)]);

  const trafficFactorBefore = getTimeTrafficFactor("bus");

  const graph = convertOSMToBusGraph([A, P, B, way, relation]);

  const trafficFactorAfter = getTimeTrafficFactor("bus");

  const [edge] = getRideEdges(graph);

  const expectedDistance = getTotalDistance([A, P, B]);

  const drivingTime = expectedDistance / (BUS_SPEED / 3.6);

  const expectedTime = drivingTime + STOP_TIME;

  // Kiểm tra cả trường hợp hệ số giao thông thay đổi đúng lúc chạy kiểm thử
  const validTrafficTimes = [
    drivingTime * trafficFactorBefore + STOP_TIME,

    drivingTime * trafficFactorAfter + STOP_TIME,
  ];

  printEdge(edge);

  return (
    hasOSMGeometry(edge) &&
    nearlyEqual(edge.distance, expectedDistance) &&
    nearlyEqual(edge.time, expectedTime) &&
    validTrafficTimes.some((time) => nearlyEqual(edge.trafficTime, time))
  );
}

// TEST 12 - THỐNG KÊ HÌNH HỌC
function testGeometryStatistics() {
  const A = createNode(1, 10.77, 106.69);
  const B = createNode(2, 10.77, 106.695);
  const C = createNode(3, 10.77, 106.7);

  // Chỉ có hình học đoạn A → B
  const way = createWay(101, [1, 2]);

  const relation = createRelation(201, [1, 2, 3], [createWayMember(101)]);

  const graph = convertOSMToBusGraph([A, B, C, way, relation]);

  const rideEdges = getRideEdges(graph);

  const stats = graph.geometryStats;

  const routeStats = graph.routes[0]?.geometryStats;

  console.table(stats);

  return (
    rideEdges.length === 2 &&
    hasOSMGeometry(rideEdges[0]) &&
    hasFallbackGeometry(rideEdges[1]) &&
    stats?.totalRideEdges === 2 &&
    stats.geometryEdges === 1 &&
    stats.fallbackEdges === 1 &&
    nearlyEqual(stats.geometryCoverage, 50) &&
    routeStats?.totalRideEdges === 2 &&
    routeStats.geometryEdges === 1 &&
    routeStats.fallbackEdges === 1 &&
    nearlyEqual(routeStats.geometryCoverage, 50)
  );
}

// TEST 13 - DIJKSTRA VÀ HÌNH HỌC
function testDijkstraGeometry() {
  const A = createNode(1, 10.77, 106.69, "Trạm A");

  const B = createNode(2, 10.77, 106.7, "Trạm B");

  const P = createNode(3, 10.78, 106.69);

  const Q = createNode(4, 10.78, 106.7);

  const M = createNode(5, 10.77, 106.695);

  // Tuyến 01 đi vòng qua P và Q
  const longWay = createWay(101, [1, 3, 4, 2]);

  // Tuyến 02 đi thẳng qua M
  const shortWay = createWay(102, [1, 5, 2]);

  const longRelation = createRelation(
    201,
    [1, 2],
    [createWayMember(101)],
    "01",
  );

  const shortRelation = createRelation(
    202,
    [1, 2],
    [createWayMember(102)],
    "02",
  );

  const graph = convertOSMToBusGraph([
    A,
    B,
    P,
    Q,
    M,
    longWay,
    shortWay,
    longRelation,
    shortRelation,
  ]);

  const longDistance = getTotalDistance([A, P, Q, B]);

  const shortDistance = getTotalDistance([A, M, B]);

  // Tìm đường có khoảng cách ngắn nhất
  const distanceResult = dijkstra(
    "station:node:1",
    "station:node:2",
    "distance",
    graph,
  );

  // Tìm đường có thời gian nhanh nhất
  const timeResult = dijkstra(
    "station:node:1",
    "station:node:2",
    "time",
    graph,
  );

  if (!distanceResult || !timeResult) {
    return false;
  }

  const distanceRideEdges = distanceResult.pathEdges.filter(
    (edge) => edge.type === "ride",
  );

  const timeRideEdges = timeResult.pathEdges.filter(
    (edge) => edge.type === "ride",
  );

  console.table({
    "Khoảng cách tuyến 01": `${longDistance.toFixed(2)} m`,

    "Khoảng cách tuyến 02": `${shortDistance.toFixed(2)} m`,

    "Khoảng cách Dijkstra": `${distanceResult.totalDistance.toFixed(2)} m`,

    "Tuyến ngắn nhất": distanceRideEdges
      .map((edge) => edge.routeNumber)
      .join(" → "),

    "Tuyến nhanh nhất": timeRideEdges
      .map((edge) => edge.routeNumber)
      .join(" → "),
  });

  return (
    longDistance > shortDistance &&
    distanceRideEdges.length === 1 &&
    timeRideEdges.length === 1 &&
    hasOSMGeometry(distanceRideEdges[0]) &&
    hasOSMGeometry(timeRideEdges[0]) &&
    distanceRideEdges[0].routeNumber === "02" &&
    timeRideEdges[0].routeNumber === "02" &&
    nearlyEqual(distanceResult.totalWeight, shortDistance) &&
    nearlyEqual(distanceResult.totalDistance, shortDistance) &&
    nearlyEqual(timeResult.totalDistance, shortDistance) &&
    nearlyEqual(timeResult.totalWeight, timeResult.totalTrafficTime)
  );
}

// CHẠY TOÀN BỘ KIỂM THỬ
function runBusGeometryTests() {
  console.log("\n==================================");

  console.log("KIỂM THỬ HÌNH HỌC XE BUÝT POCHIMAP");

  console.log("Dữ liệu giả lập - Không sử dụng API");

  console.log("==================================");

  runTest("TEST 1 - Tuyến đường thẳng", testStraightRoute);

  runTest("TEST 2 - Tuyến đường gấp khúc", testCurvedRoute);

  runTest("TEST 3 - Nhiều way liên tục", testConnectedWays);

  runTest("TEST 4 - Way bị đảo thứ tự nút", testReversedWay);

  runTest("TEST 5 - Đường một chiều", testOneWayRoute);

  runTest("TEST 6 - Hình học tuyến bị đứt", testDisconnectedGeometry);

  runTest("TEST 7 - Thiếu dữ liệu nút đường", testMissingNode);

  runTest("TEST 8 - Trạm lệch khỏi tim đường", testOffsetStops);

  runTest("TEST 9 - Trạm quá xa tuyến", testFarAwayStops);

  runTest("TEST 10 - Tuyến đường vòng", testCircularRoute);

  runTest("TEST 11 - Tính thời gian di chuyển", testTravelTime);

  runTest("TEST 12 - Thống kê hình học", testGeometryStatistics);

  runTest("TEST 13 - Dijkstra và hình học", testDijkstraGeometry);

  // Tổng hợp kết quả
  const passedCount = testResults.filter(
    (result) => result["Kết quả"] === "PASS",
  ).length;

  const failedCount = testResults.length - passedCount;

  console.log("\n==================================");

  console.log("TỔNG HỢP KIỂM THỬ HÌNH HỌC");

  console.log("==================================");

  console.table(testResults);

  console.log(`Thành công: ${passedCount}/${testResults.length}`);

  console.log(`Thất bại: ${failedCount}`);

  if (failedCount === 0) {
    console.log("Tất cả trường hợp kiểm thử đều thành công!");
  } else {
    console.log("Cần kiểm tra các trường hợp chưa thành công.");

    process.exitCode = 1;
  }
}

runBusGeometryTests();
