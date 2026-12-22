import { findBusRoute, clearBusRoutingCache } from "../routing/busRouting.js";

import { clearOSMCache } from "../../data/osm.js";

// CẤU HÌNH KIỂM THỬ
const EPSILON = 0.000001;

const results = [];

let requestCount = 0;

// DỮ LIỆU ĐỊA ĐIỂM GIẢ LẬP
const home = {
  name: "Nhà",
  latitude: 10.77,
  longitude: 106.6898,
};

const cafe = {
  name: "Quán cà phê",
  latitude: 10.77,
  longitude: 106.7002,
};

const supermarket = {
  name: "Siêu thị",
  latitude: 10.77,
  longitude: 106.7112,
};

const school = {
  name: "Trường",
  latitude: 10.77,
  longitude: 106.7222,
};

const nearbyStore = {
  name: "Cửa hàng tiện lợi",
  latitude: 10.77,
  longitude: 106.6902,
};

const isolatedPlace = {
  name: "Địa điểm không có kết nối",
  latitude: 10.8,
  longitude: 106.75,
};

// TẠO DỮ LIỆU OPENSTREETMAP
function createNode(id, longitude, name = null) {
  return {
    type: "node",
    id,
    lat: 10.77,
    lon: longitude,

    ...(name
      ? {
          tags: {
            highway: "bus_stop",
            name,
          },
        }
      : {}),
  };
}

function createWay(id, nodes) {
  return {
    type: "way",
    id,
    nodes,

    tags: {
      highway: "residential",
      name: "Đường kiểm thử",
    },
  };
}

function createBusRelation(id, routeNumber, stopIds, wayIds) {
  return {
    type: "relation",
    id,

    tags: {
      type: "route",
      route: "bus",
      ref: routeNumber,
      name: `Tuyến ${routeNumber}`,
    },

    members: [
      ...stopIds.map((stopId) => ({
        type: "node",
        ref: stopId,
        role: "stop",
      })),

      ...wayIds.map((wayId) => ({
        type: "way",
        ref: wayId,
        role: "",
      })),
    ],
  };
}

// DỮ LIỆU NÚT ĐƯỜNG
const nodes = [
  createNode(1, 106.6898),
  createNode(2, 106.69, "Trạm A"),
  createNode(3, 106.6902),

  createNode(4, 106.7, "Trạm B"),
  createNode(5, 106.7002),

  createNode(6, 106.701, "Trạm C"),

  createNode(7, 106.711, "Trạm D"),
  createNode(8, 106.7112),

  createNode(9, 106.712, "Trạm E"),

  createNode(10, 106.722, "Trạm F"),
  createNode(11, 106.7222),
];

// DỮ LIỆU ĐƯỜNG PHỐ
const ways = [
  createWay(201, [1, 2, 3, 4, 5]),
  createWay(202, [5, 6]),
  createWay(203, [6, 7, 8]),
  createWay(204, [8, 9]),
  createWay(205, [9, 10, 11]),
];

const roadElements = [...nodes, ...ways];

// DỮ LIỆU TUYẾN XE BUÝT
const busRelations = [
  createBusRelation(101, "01", [2, 4], [201]),

  createBusRelation(102, "02", [6, 7], [203]),

  createBusRelation(103, "03", [9, 10], [205]),

  // Các tuyến theo chiều ngược lại
  createBusRelation(104, "01", [4, 2], [201]),

  createBusRelation(105, "02", [7, 6], [203]),

  createBusRelation(106, "03", [10, 9], [205]),
];

const busElements = [...nodes, ...ways, ...busRelations];

// GIẢ LẬP OVERPASS API
const originalFetch = globalThis.fetch;

async function mockFetch(url, options = {}) {
  requestCount++;

  const query =
    options.body?.get?.("data") ??
    new URLSearchParams(options.body ?? "").get("data") ??
    "";

  const isBusQuery = /\["route"\s*=\s*"bus"\]/.test(query);

  const elements = isBusQuery ? busElements : roadElements;

  return new Response(
    JSON.stringify({
      version: 0.6,
      generator: "PochiMap Test",
      elements,
    }),
    {
      status: 200,

      headers: {
        "Content-Type": "application/json",
      },
    },
  );
}

// CÁC HÀM HỖ TRỢ KIỂM THỬ
function check(name, condition) {
  const passed = Boolean(condition);

  results.push({
    "Trường hợp": name,
    "Kết quả": passed ? "PASS" : "FAIL",
  });

  console.log(`${passed ? "PASS" : "FAIL"} - ${name}`);

  return passed;
}

function almostEqual(first, second) {
  return Math.abs(first - second) <= EPSILON;
}

function sum(items, property) {
  return items.reduce((total, item) => total + (item[property] ?? 0), 0);
}

function resetCache() {
  clearOSMCache();
  clearBusRoutingCache();

  requestCount = 0;
}

function printTestTitle(title) {
  console.log("\n==================================");
  console.log(title);
  console.log("==================================");
}

// KIỂM TRA TÍNH LIÊN TỤC
function isContinuous(result) {
  if (!result || !result.pathEdges.length) {
    return false;
  }

  const edges = result.pathEdges;

  for (let i = 0; i < edges.length - 1; i++) {
    if (edges[i].to !== edges[i + 1].from) {
      return false;
    }
  }

  return (
    edges[0].from === result.journeyPoints[0].id &&
    edges[edges.length - 1].to ===
      result.journeyPoints[result.journeyPoints.length - 1].id
  );
}

// KIỂM TRA THỨ TỰ ĐIỂM DỪNG
function hasCorrectStopOrder(result, expectedStops) {
  if (!result) {
    return false;
  }

  const stopSteps = result.steps.filter((step) => step.type === "stop");

  if (stopSteps.length !== expectedStops.length) {
    return false;
  }

  return expectedStops.every(
    (stop, index) =>
      stopSteps[index].name === stop.name &&
      stopSteps[index].stopIndex === index + 1,
  );
}

// KIỂM TRA TỔNG KHOẢNG CÁCH VÀ THỜI GIAN
function hasCorrectTotals(result) {
  if (!result) {
    return false;
  }

  const distance = sum(result.legs, "totalDistance");

  const time = sum(result.legs, "totalTrafficTime");

  const weight = sum(result.legs, "totalWeight");

  const edgeDistance = sum(result.pathEdges, "distance");

  const edgeTime = result.pathEdges.reduce(
    (total, edge) => total + (edge.trafficTime ?? edge.time),
    0,
  );

  return (
    almostEqual(result.totalDistance, distance) &&
    almostEqual(result.totalTrafficTime, time) &&
    almostEqual(result.totalWeight, weight) &&
    almostEqual(result.totalDistance, edgeDistance) &&
    almostEqual(result.totalTrafficTime, edgeTime) &&
    almostEqual(result.summary.totalDistance, distance) &&
    almostEqual(result.summary.totalTime, time)
  );
}

// KIỂM TRA SỐ LẦN LÊN XE VÀ CHUYỂN TUYẾN
function hasCorrectTransfers(result) {
  if (!result) {
    return false;
  }

  const boardingCount = result.pathEdges.filter(
    (edge) => edge.type === "board",
  ).length;

  const transferCount = result.legs.reduce(
    (total, leg) => total + Math.max(0, leg.summary.boardingCount - 1),
    0,
  );

  const busLegCount = result.legs.filter(
    (leg) => leg.summary.boardingCount > 0,
  ).length;

  return (
    result.summary.boardingCount === boardingCount &&
    result.summary.transferCount === transferCount &&
    result.summary.busLegCount === busLegCount &&
    result.summary.reboardingAfterStopCount === Math.max(0, busLegCount - 1) &&
    almostEqual(result.summary.waitingTime, boardingCount * 300)
  );
}

// TEST 1: KHÔNG CÓ ĐIỂM DỪNG
async function testDirectRoute() {
  printTestTitle("TEST 1 - Hành trình không có điểm dừng");

  resetCache();

  const result = await findBusRoute(home, cafe, "time");

  check("Tìm được hành trình trực tiếp", result !== null);

  check("Hành trình trực tiếp có một chặng", result?.legs.length === 1);

  check(
    "Không có điểm dừng trung gian",
    result?.summary.intermediateStopCount === 0,
  );

  check(
    "Hành trình trực tiếp có sử dụng xe buýt",
    result?.pathEdges.some((edge) => edge.type === "ride"),
  );

  check("Chỉ tải hai bộ dữ liệu OSM", requestCount === 2);
}

// TEST 2: MỘT ĐIỂM DỪNG
async function testOneIntermediateStop() {
  printTestTitle("TEST 2 - Một điểm dừng trung gian");

  resetCache();

  const result = await findBusRoute(home, supermarket, "time", [cafe]);

  check("Tìm được hành trình qua một điểm dừng", result !== null);

  check("Một điểm dừng tạo thành hai chặng", result?.legs.length === 2);

  check("Đi qua đúng quán cà phê", hasCorrectStopOrder(result, [cafe]));

  check("Hai chặng đều sử dụng xe buýt", result?.summary.busLegCount === 2);

  check("Hành trình có tính liên tục", isContinuous(result));

  check("Tổng khoảng cách và thời gian chính xác", hasCorrectTotals(result));

  check("Hai lần lên xe", result?.summary.boardingCount === 2);

  check(
    "Không tính ghé địa điểm là chuyển tuyến",
    result?.summary.transferCount === 0,
  );

  check(
    "Một lần lên xe lại sau điểm dừng",
    result?.summary.reboardingAfterStopCount === 1,
  );

  check(
    "Thời gian chờ hai lượt xe là 10 phút",
    result?.summary.waitingTime === 600,
  );

  check("Chỉ tải dữ liệu một lần cho hai chặng", requestCount === 2);
}

// TEST 3: NHIỀU ĐIỂM DỪNG
async function testMultipleIntermediateStops() {
  printTestTitle("TEST 3 - Nhiều điểm dừng trung gian");

  resetCache();

  const result = await findBusRoute(home, school, "time", [cafe, supermarket]);

  check("Tìm được hành trình nhiều điểm dừng", result !== null);

  check("Hai điểm dừng tạo thành ba chặng", result?.legs.length === 3);

  check(
    "Đi qua các điểm dừng đúng thứ tự",
    hasCorrectStopOrder(result, [cafe, supermarket]),
  );

  check("Có ba chặng sử dụng xe buýt", result?.summary.busLegCount === 3);

  check("Tổng hợp ba chặng chính xác", hasCorrectTotals(result));

  check("Ghép ba chặng liên tục", isContinuous(result));

  check(
    "Thống kê lên xe và chuyển tuyến chính xác",
    hasCorrectTransfers(result),
  );

  check("Ba lần lên xe", result?.summary.boardingCount === 3);

  check(
    "Hai lần lên xe lại sau điểm dừng",
    result?.summary.reboardingAfterStopCount === 2,
  );

  check(
    "Thời gian chờ ba lượt xe là 15 phút",
    result?.summary.waitingTime === 900,
  );

  check("Chỉ tải hai bộ dữ liệu cho ba chặng", requestCount === 2);

  if (result) {
    console.table(
      result.legs.map((leg, index) => ({
        Chặng: index + 1,
        "Điểm đi": leg.start.name,
        "Điểm đến": leg.end.name,

        "Khoảng cách (m)": leg.totalDistance.toFixed(2),

        "Thời gian (phút)": (leg.totalTrafficTime / 60).toFixed(2),

        "Lên xe": leg.summary.boardingCount,

        "Chuyển tuyến": leg.summary.transferCount,
      })),
    );
  }
}

// TEST 4: CHẾ ĐỘ KHOẢNG CÁCH
async function testShortestDistance() {
  printTestTitle("TEST 4 - Khoảng cách ngắn nhất");

  resetCache();

  const stops = [cafe, supermarket];

  const fastest = await findBusRoute(home, school, "time", stops);

  const shortest = await findBusRoute(home, school, "distance", stops);

  check(
    "Tìm được hành trình ở cả hai chế độ",
    fastest !== null && shortest !== null,
  );

  check(
    "Trọng số chế độ khoảng cách chính xác",
    shortest && almostEqual(shortest.totalWeight, shortest.totalDistance),
  );

  check(
    "Trọng số chế độ thời gian chính xác",
    fastest && almostEqual(fastest.totalWeight, fastest.totalTrafficTime),
  );

  check(
    "Chế độ ngắn nhất không có khoảng cách lớn hơn",
    fastest &&
      shortest &&
      shortest.totalDistance <= fastest.totalDistance + EPSILON,
  );

  check(
    "Chế độ nhanh nhất không có thời gian lớn hơn",
    fastest &&
      shortest &&
      fastest.totalTrafficTime <= shortest.totalTrafficTime + EPSILON,
  );

  check("Tái sử dụng dữ liệu khi đổi chế độ", requestCount === 2);
}

// TEST 5: HÀNH TRÌNH NGƯỢC LẠI
async function testReverseJourney() {
  printTestTitle("TEST 5 - Hành trình ngược lại");

  resetCache();

  const result = await findBusRoute(school, home, "time", [supermarket, cafe]);

  check("Tìm được hành trình chiều ngược lại", result !== null);

  check(
    "Đi qua các điểm dừng theo thứ tự mới",
    hasCorrectStopOrder(result, [supermarket, cafe]),
  );

  check("Hành trình ngược lại liên tục", isContinuous(result));

  check("Tổng hợp hành trình ngược lại chính xác", hasCorrectTotals(result));
}

// TEST 6: CHẶNG NGẮN CHỈ ĐI BỘ
async function testWalkingLeg() {
  printTestTitle("TEST 6 - Kết hợp đi bộ và xe buýt");

  resetCache();

  const result = await findBusRoute(home, cafe, "time", [nearbyStore]);

  check("Tìm được hành trình kết hợp", result !== null);

  check(
    "Chặng đầu tiên chỉ đi bộ",
    result?.legs[0].pathEdges.every((edge) => edge.type === "walk"),
  );

  check(
    "Chặng thứ hai sử dụng xe buýt",
    result?.legs[1].pathEdges.some((edge) => edge.type === "ride"),
  );

  check("Có một chặng đi bộ", result?.summary.walkingLegCount === 1);

  check("Có một chặng xe buýt", result?.summary.busLegCount === 1);

  check(
    "Chặng đi bộ không phát sinh thời gian chờ",
    result?.legs[0].summary.waitingTime === 0,
  );

  check("Tổng hợp hành trình kết hợp chính xác", hasCorrectTotals(result));
}

// TEST 7: ĐIỂM DỪNG TRÙNG TỌA ĐỘ
async function testDuplicateStops() {
  printTestTitle("TEST 7 - Điểm dừng trùng tọa độ");

  resetCache();

  const duplicateHome = {
    ...home,
    name: "Điểm dừng trùng với nhà",
  };

  const result = await findBusRoute(home, cafe, "time", [duplicateHome]);

  check("Xử lý được điểm dừng trùng tọa độ", result !== null);

  check(
    "Chặng trùng tọa độ có khoảng cách bằng 0",
    result?.legs[0].totalDistance === 0,
  );

  check(
    "Chặng trùng tọa độ có thời gian bằng 0",
    result?.legs[0].totalTrafficTime === 0,
  );

  check(
    "Không phát sinh thời gian chờ ở chặng trùng",
    result?.legs[0].summary.waitingTime === 0,
  );

  check(
    "Vẫn đi qua điểm dừng đã chọn",
    hasCorrectStopOrder(result, [duplicateHome]),
  );

  check("Hành trình vẫn liên tục", isContinuous(result));
}

// TEST 8: TẤT CẢ ĐIỂM TRÙNG NHAU
async function testSameLocationJourney() {
  printTestTitle("TEST 8 - Tất cả điểm trùng tọa độ");

  resetCache();

  const result = await findBusRoute(home, home, "time", [home, home]);

  check("Xử lý được hành trình trùng tọa độ", result !== null);

  check("Tổng khoảng cách bằng 0", result?.totalDistance === 0);

  check("Tổng thời gian bằng 0", result?.totalTrafficTime === 0);

  check("Không cần gọi API", requestCount === 0);
}

// TEST 9: CHẶNG KHÔNG CÓ KẾT NỐI
async function testUnreachableStop() {
  printTestTitle("TEST 9 - Điểm dừng không có kết nối");

  resetCache();

  const result = await findBusRoute(home, school, "time", [
    cafe,
    isolatedPlace,
  ]);

  check("Không trả về hành trình thiếu chặng", result === null);
}

// TEST 10: DỮ LIỆU KHÔNG HỢP LỆ
async function testInvalidInput() {
  printTestTitle("TEST 10 - Dữ liệu không hợp lệ");

  resetCache();

  let invalidCoordinateRejected = false;

  try {
    await findBusRoute(home, school, "time", [
      {
        name: "Điểm dừng lỗi",
        latitude: 100,
        longitude: 106.7,
      },
    ]);
  } catch (error) {
    invalidCoordinateRejected = error.message.includes("Tọa độ");
  }

  check("Từ chối tọa độ điểm dừng không hợp lệ", invalidCoordinateRejected);

  let invalidStopsRejected = false;

  try {
    await findBusRoute(home, school, "time", null);
  } catch (error) {
    invalidStopsRejected = error.message.includes("Danh sách");
  }

  check("Từ chối danh sách điểm dừng không hợp lệ", invalidStopsRejected);

  let invalidWeightRejected = false;

  try {
    await findBusRoute(home, school, "invalid", [cafe]);
  } catch (error) {
    invalidWeightRejected = error.message.includes("Chế độ");
  }

  check("Từ chối chế độ tìm đường không hợp lệ", invalidWeightRejected);

  check("Không gọi API khi dữ liệu đầu vào sai", requestCount === 0);
}

// TEST 11: KIỂM TRA CACHE
async function testCacheReuse() {
  printTestTitle("TEST 11 - Tái sử dụng bộ nhớ đệm");

  resetCache();

  const firstResult = await findBusRoute(home, school, "time", [
    cafe,
    supermarket,
  ]);

  const firstRequestCount = requestCount;

  const secondResult = await findBusRoute(home, school, "time", [
    cafe,
    supermarket,
  ]);

  check(
    "Hai lần đều tìm được hành trình",
    firstResult !== null && secondResult !== null,
  );

  check("Lần đầu tải hai bộ dữ liệu", firstRequestCount === 2);

  check("Lần sau không gọi lại API", requestCount === firstRequestCount);

  check(
    "Kết quả khoảng cách không thay đổi",
    firstResult &&
      secondResult &&
      almostEqual(firstResult.totalDistance, secondResult.totalDistance),
  );

  check(
    "Kết quả thời gian không thay đổi",
    firstResult &&
      secondResult &&
      almostEqual(firstResult.totalTrafficTime, secondResult.totalTrafficTime),
  );
}

// TEST 12: CHUYỂN TUYẾN THỰC SỰ
async function testActualTransfers() {
  printTestTitle("TEST 12 - Chuyển tuyến trong một chặng");

  resetCache();

  const result = await findBusRoute(home, school, "time");

  check("Tìm được hành trình qua ba tuyến", result !== null);

  check("Có ba lần lên xe", result?.summary.boardingCount === 3);

  check("Có hai lần chuyển tuyến thực sự", result?.summary.transferCount === 2);

  check(
    "Không có lần lên xe lại sau điểm dừng",
    result?.summary.reboardingAfterStopCount === 0,
  );

  check("Thống kê chuyển tuyến chính xác", hasCorrectTransfers(result));

  check("Hành trình chuyển tuyến liên tục", isContinuous(result));
}

// TEST 13: KIỂM TRA HÌNH HỌC
async function testGeometryInformation() {
  printTestTitle("TEST 13 - Thông tin hình học hành trình");

  resetCache();

  const result = await findBusRoute(home, school, "time", [cafe, supermarket]);

  const rideEdges =
    result?.pathEdges.filter((edge) => edge.type === "ride") ?? [];

  const geometryCount = rideEdges.filter(
    (edge) => edge.geometrySource === "osm-route",
  ).length;

  check("Hành trình có cạnh đi xe buýt", rideEdges.length > 0);

  check("Có sử dụng hình học OSM", geometryCount > 0);

  check(
    "Thống kê số cạnh hình học chính xác",
    result?.summary.geometryRideCount === geometryCount,
  );

  check(
    "Tổng số cạnh hình học và dự phòng chính xác",
    result &&
      result.summary.geometryRideCount + result.summary.fallbackRideCount ===
        rideEdges.length,
  );

  check(
    "Các cạnh xe buýt có tọa độ hiển thị",
    rideEdges.length > 0 &&
      rideEdges.every(
        (edge) =>
          Array.isArray(edge.coordinates) && edge.coordinates.length >= 2,
      ),
  );
}
// TEST 14: TỐI ƯU TOÀN HÀNH TRÌNH
async function testOptimalBusAlternative() {
  printTestTitle("TEST 14 - Phương án xe buýt tối ưu");

  const shortNodes = [
    createNode(301, 106.69, "Trạm A"),
    createNode(302, 106.691, "Trạm B"),
    createNode(303, 106.694, "Trạm C"),
  ];

  const shortWays = [createWay(401, [301, 302]), createWay(402, [302, 303])];

  const shortRelations = [
    createBusRelation(501, "01", [301, 302], [401]),
    createBusRelation(502, "02", [302, 303], [402]),
  ];

  const shortRoads = [...shortNodes, ...shortWays];

  const shortBuses = [...shortRoads, ...shortRelations];

  const points = shortNodes.map((node) => ({
    name: node.tags.name,
    latitude: node.lat,
    longitude: node.lon,
  }));

  const [start, stop, end] = points;

  let enableBus = true;

  // Sử dụng dữ liệu riêng cho nhóm kiểm thử 14
  globalThis.fetch = async (url, options = {}) => {
    requestCount++;

    const query = options.body?.get?.("data") ?? "";

    const isBusQuery = /\["route"\s*=\s*"bus"\]/.test(query);

    const elements = isBusQuery ? (enableBus ? shortBuses : []) : shortRoads;

    return new Response(JSON.stringify({ elements }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  };

  try {
    resetCache();

    // Tìm phương án xe buýt của từng chặng
    const firstBus = await findBusRoute(start, stop, "time");

    const secondBus = await findBusRoute(stop, end, "time");

    // Tính thời gian đi bộ theo khoảng cách đường thẳng
    // Dữ liệu kiểm thử có đường phố thẳng và tốc độ 4 km/h
    const walkingSpeed = 4 / 3.6;

    const firstWalk = firstBus
      ? firstBus.totalDistance / walkingSpeed
      : Infinity;

    const secondWalk = secondBus
      ? secondBus.totalDistance / walkingSpeed
      : Infinity;

    const firstExtra = firstBus ? firstBus.totalWeight - firstWalk : Infinity;

    const secondExtra = secondBus
      ? secondBus.totalWeight - secondWalk
      : Infinity;

    check(
      "Cả hai chặng đều có phương án xe buýt",
      firstBus !== null && secondBus !== null,
    );

    check(
      "Cả hai chặng đều ưu tiên đi bộ",
      firstExtra > 0 &&
        secondExtra > 0 &&
        Number.isFinite(firstExtra) &&
        Number.isFinite(secondExtra),
    );

    check(
      "Chặng thứ hai có mức tăng trọng số nhỏ hơn",
      secondExtra < firstExtra,
    );

    const result = await findBusRoute(start, end, "time", [stop]);

    check("Không trả về null khi có phương án xe buýt", result !== null);

    check(
      "Hành trình chỉ có một chặng xe buýt",
      result?.summary.busLegCount === 1,
    );

    check(
      "Chặng đầu tiên sử dụng phương án đi bộ",
      result?.legs[0].pathEdges.every((edge) => edge.type === "walk"),
    );

    check(
      "Chọn xe buýt ở chặng có chi phí tăng nhỏ nhất",
      result?.legs[1].pathEdges.some((edge) => edge.type === "ride"),
    );

    const expectedWeight =
      firstWalk + secondWalk + Math.min(firstExtra, secondExtra);

    check(
      "Tổng trọng số đạt giá trị tối ưu",
      result && almostEqual(result.totalWeight, expectedWeight),
    );

    check("Giữ nguyên thứ tự điểm dừng", hasCorrectStopOrder(result, [stop]));

    check("Hành trình liên tục", isContinuous(result));

    check("Tổng khoảng cách và thời gian chính xác", hasCorrectTotals(result));

    // Kiểm tra khi không tồn tại tuyến xe buýt
    enableBus = false;

    resetCache();

    const noBusResult = await findBusRoute(start, end, "time", [stop]);

    check("Trả về null khi không có phương án xe buýt", noBusResult === null);
  } finally {
    globalThis.fetch = mockFetch;

    resetCache();
  }
}

// CHẠY TOÀN BỘ KIỂM THỬ
async function runTests() {
  console.log("KIỂM THỬ ĐIỂM DỪNG TRUNG GIAN POCHIMAP");

  console.log("Sử dụng dữ liệu OpenStreetMap giả lập");

  const startTime = performance.now();

  // Thay thế fetch trong thời gian kiểm thử
  globalThis.fetch = mockFetch;

  const tests = [
    testDirectRoute,
    testOneIntermediateStop,
    testMultipleIntermediateStops,
    testShortestDistance,
    testReverseJourney,
    testWalkingLeg,
    testDuplicateStops,
    testSameLocationJourney,
    testUnreachableStop,
    testInvalidInput,
    testCacheReuse,
    testActualTransfers,
    testGeometryInformation,
    testOptimalBusAlternative,
  ];

  try {
    for (const test of tests) {
      try {
        await test();
      } catch (error) {
        console.error(error);

        check(`${test.name}: Không phát sinh lỗi`, false);
      }
    }
  } finally {
    // Khôi phục fetch ban đầu
    globalThis.fetch = originalFetch;

    clearOSMCache();
    clearBusRoutingCache();
  }

  const passedCount = results.filter(
    (item) => item["Kết quả"] === "PASS",
  ).length;

  const failedCount = results.length - passedCount;

  const executionTime = performance.now() - startTime;

  console.log("\n==================================");
  console.log("TỔNG HỢP KẾT QUẢ KIỂM THỬ");
  console.log("==================================");

  console.table(results);

  console.log("Số nhóm kiểm thử:", tests.length);

  console.log("Tổng số trường hợp:", results.length);

  console.log(`Thành công: ${passedCount}/${results.length}`);

  console.log(`Thất bại: ${failedCount}`);

  console.log(`Thời gian kiểm thử: ${executionTime.toFixed(2)} ms`);

  if (failedCount === 0) {
    console.log("Tất cả trường hợp kiểm thử đều thành công!");
  } else {
    console.log("Cần kiểm tra lại các trường hợp thất bại.");

    process.exitCode = 1;
  }
}

runTests();
