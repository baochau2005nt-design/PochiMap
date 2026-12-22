import { findBusRoute } from "../routing/busRouting.js";

// ĐỊA ĐIỂM KIỂM THỬ
const start = {
  name: "Chợ Bến Thành",
  latitude: 10.77253,
  longitude: 106.69804,
};

const end = {
  name: "Trường Đại học Sư phạm TP.HCM",
  latitude: 10.7619,
  longitude: 106.6825,
};

// QUẢN LÝ KẾT QUẢ KIỂM THỬ
const testResults = [];

function checkTest(name, condition) {
  const passed = Boolean(condition);

  testResults.push({
    "Trường hợp": name,
    "Kết quả": passed ? "PASS" : "FAIL",
  });

  console.log(`${passed ? "PASS" : "FAIL"} - ${name}`);
}

// KIỂM TRA SAI SỐ SỐ THỰC
function isEqual(a, b) {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.000001;
}

// ĐỊNH DẠNG KẾT QUẢ
function formatDistance(distance) {
  return `${(distance / 1000).toFixed(2)} km`;
}

function formatTime(time) {
  return `${(time / 60).toFixed(2)} phút`;
}

// HIỂN THỊ TỪNG CHẶNG HÀNH TRÌNH
function displayJourneySteps(steps) {
  console.log("\nCHI TIẾT HÀNH TRÌNH:");

  const stepNames = {
    walk: "Đi bộ",
    board: "Lên xe",
    ride: "Đi xe buýt",
    alight: "Xuống xe",
    transfer: "Đi bộ chuyển tuyến",
  };

  console.table(
    steps.map((step, index) => ({
      STT: index + 1,

      "Hoạt động": stepNames[step.type] || step.type,

      Từ: step.from,

      Đến: step.to,

      "Tuyến xe": step.routeNumber || "-",

      "Khoảng cách": formatDistance(step.distance),

      "Thời gian": formatTime(step.time),

      "Số trạm": step.stopCount || 0,
    })),
  );
}

// HIỂN THỊ KẾT QUẢ TỔNG HỢP
function displayRouteResult(result) {
  const summary = result.summary;

  console.log("\nTHÔNG TIN HÀNH TRÌNH:");

  console.table({
    "Thuật toán": result.algorithm,

    "Phương tiện": result.vehicle,

    "Chế độ": result.weight,

    "Tổng khoảng cách": formatDistance(summary.totalDistance),

    "Tổng thời gian ước tính": formatTime(summary.totalTime),

    "Khoảng cách đi bộ": formatDistance(summary.walkingDistance),

    "Thời gian đi bộ": formatTime(summary.walkingTime),

    "Khoảng cách đi xe buýt": formatDistance(summary.busDistance),

    "Thời gian đi xe buýt": formatTime(summary.busTime),

    "Thời gian chờ xe": formatTime(summary.waitingTime),

    "Số lần lên xe": summary.boardingCount,

    "Số lần chuyển tuyến": summary.transferCount,

    "Số đỉnh đã duyệt": result.visitedCount,

    "Số cạnh đã xét": result.examinedEdges,

    "Thời gian chạy Dijkstra": `${result.executionTime.toFixed(4)} ms`,
  });

  displayJourneySteps(result.steps);
}

// KIỂM TRA TÍNH HỢP LỆ HÀNH TRÌNH
function validateJourney(result, name, weight) {
  const edges = result.pathEdges;
  const summary = result.summary;

  // Kiểm tra hành trình có sử dụng xe buýt
  checkTest(
    `${name}: Có di chuyển bằng xe buýt`,
    edges.some((edge) => edge.type === "ride"),
  );

  // Kiểm tra có đoạn đi bộ đầu hành trình
  checkTest(`${name}: Đi bộ đến trạm đón`, edges[0]?.type === "walk");

  // Kiểm tra có đoạn đi bộ cuối hành trình
  checkTest(
    `${name}: Đi bộ đến điểm đến`,
    edges[edges.length - 1]?.type === "walk",
  );

  // Kiểm tra tính liên tục của đường đi
  const isContinuous =
    result.path.length === edges.length + 1 &&
    edges.every(
      (edge, index) =>
        edge.from === result.path[index] && edge.to === result.path[index + 1],
    );

  checkTest(`${name}: Hành trình liên tục`, isContinuous);

  // Kiểm tra trọng số không âm
  const hasValidWeights = edges.every(
    (edge) =>
      Number.isFinite(edge.distance) &&
      Number.isFinite(edge.time) &&
      Number.isFinite(edge.trafficTime) &&
      edge.distance >= 0 &&
      edge.time >= 0 &&
      edge.trafficTime >= 0,
  );

  checkTest(`${name}: Trọng số hợp lệ`, hasValidWeights);

  // Kiểm tra tổng khoảng cách
  const totalDistance = edges.reduce((total, edge) => total + edge.distance, 0);

  checkTest(
    `${name}: Tổng khoảng cách chính xác`,
    isEqual(summary.totalDistance, totalDistance) &&
      isEqual(result.totalDistance, totalDistance),
  );

  // Kiểm tra tổng thời gian
  const totalTime = edges.reduce(
    (total, edge) => total + (edge.trafficTime ?? edge.time),
    0,
  );

  checkTest(
    `${name}: Tổng thời gian chính xác`,
    isEqual(summary.totalTime, totalTime) &&
      isEqual(result.totalTrafficTime, totalTime),
  );

  // Kiểm tra thời gian chờ xe
  const boardingEdges = edges.filter((edge) => edge.type === "board");

  checkTest(
    `${name}: Thời gian chờ xe hợp lệ`,
    boardingEdges.length > 0 &&
      isEqual(summary.waitingTime, boardingEdges.length * 300),
  );

  // Kiểm tra số lần chuyển tuyến
  checkTest(
    `${name}: Số lần chuyển tuyến chính xác`,
    summary.boardingCount === boardingEdges.length &&
      summary.transferCount === Math.max(0, boardingEdges.length - 1),
  );

  // Kiểm tra tổng trọng số của Dijkstra
  const expectedWeight = weight === "distance" ? totalDistance : totalTime;

  checkTest(
    `${name}: Tổng trọng số chính xác`,
    isEqual(result.totalWeight, expectedWeight),
  );
}

// CHẠY MỘT TRƯỜNG HỢP KIỂM THỬ
async function runTest(name, from, to, weight) {
  console.log("\n==================================");
  console.log(name);
  console.log("==================================");

  console.log("Điểm xuất phát:", from.name);
  console.log("Điểm đến:", to.name);
  console.log("Chế độ:", weight);

  const startTime = performance.now();

  try {
    const result = await findBusRoute(from, to, weight);

    const executionTime = performance.now() - startTime;

    console.log(
      "Tổng thời gian xử lý:",
      `${(executionTime / 1000).toFixed(2)} giây`,
    );

    if (!result) {
      checkTest(`${name}: Tìm được hành trình`, false);

      console.warn("Không tìm được hành trình xe buýt trong phạm vi hiện tại.");

      return;
    }

    checkTest(`${name}: Tìm được hành trình`, true);

    displayRouteResult(result);

    validateJourney(result, name, weight);
  } catch (error) {
    checkTest(`${name}: Xử lý dữ liệu và tìm đường`, false);

    console.error("Lỗi:", error.message);
  }
}

// KIỂM TRA DỮ LIỆU ĐẦU VÀO
async function testInvalidInput() {
  try {
    await findBusRoute(
      {
        latitude: 100,
        longitude: 106.69804,
      },
      end,
      "time",
    );

    checkTest("Từ chối tọa độ không hợp lệ", false);
  } catch (error) {
    checkTest("Từ chối tọa độ không hợp lệ", error.message.includes("Tọa độ"));
  }

  try {
    await findBusRoute(start, end, "invalid");

    checkTest("Từ chối chế độ tìm đường không hợp lệ", false);
  } catch (error) {
    checkTest(
      "Từ chối chế độ tìm đường không hợp lệ",
      error.message.includes("Chế độ"),
    );
  }
}

// TỔNG HỢP KẾT QUẢ
function displayTestSummary() {
  const passedCount = testResults.filter(
    (test) => test["Kết quả"] === "PASS",
  ).length;

  const failedCount = testResults.length - passedCount;

  console.log("\n==================================");
  console.log("TỔNG HỢP KIỂM THỬ TÍCH HỢP");
  console.log("==================================");

  console.table(testResults);

  console.log(`Thành công: ${passedCount}/${testResults.length}`);

  console.log(`Thất bại: ${failedCount}`);

  if (failedCount === 0) {
    console.log("Tất cả trường hợp kiểm thử đều thành công!");
  } else {
    console.warn("Cần kiểm tra các trường hợp chưa thành công.");

    process.exitCode = 1;
  }
}

// CHƯƠNG TRÌNH KIỂM THỬ CHÍNH
async function runIntegrationTests() {
  console.log("KIỂM THỬ XE BUÝT POCHIMAP");
  console.log("Dữ liệu thực tế từ OpenStreetMap");

  // Test 1: Tìm đường nhanh nhất
  await runTest("TEST 1 - Thời gian nhanh nhất", start, end, "time");

  // Test 2: Tìm đường ngắn nhất
  await runTest("TEST 2 - Khoảng cách ngắn nhất", start, end, "distance");

  // Test 3: Tìm đường chiều ngược lại
  await runTest("TEST 3 - Hành trình ngược lại", end, start, "time");

  // Test 4: Kiểm tra đầu vào
  await testInvalidInput();

  displayTestSummary();
}

runIntegrationTests().catch((error) => {
  console.error("Lỗi kiểm thử:", error.message);

  process.exitCode = 1;
});
