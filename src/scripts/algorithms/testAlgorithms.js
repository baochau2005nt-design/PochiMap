import { dijkstra } from "./dijkstra.js";
import { astar } from "./astar.js";
import { testGraph } from "../../data/graph.js";

// DANH SÁCH TRƯỜNG HỢP KIỂM THỬ
const testCases = [
  {
    name: "Tìm đường ngắn nhất",
    start: "A",
    end: "D",
    weight: "distance",
    expectedPath: ["A", "B", "D"],
    expectedWeight: 600,
  },
  {
    name: "Tìm đường nhanh nhất",
    start: "A",
    end: "D",
    weight: "time",
    expectedPath: ["A", "C", "D"],
    expectedWeight: 90,
  },
  {
    name: "Điểm xuất phát trùng điểm đến",
    start: "A",
    end: "A",
    weight: "distance",
    expectedPath: ["A"],
    expectedWeight: 0,
  },
  {
    name: "Không tồn tại đường đi",
    start: "A",
    end: "E",
    weight: "distance",
    expectedPath: null,
    expectedWeight: null,
  },
  {
    name: "Kiểm tra đường một chiều",
    start: "D",
    end: "A",
    weight: "distance",
    expectedPath: null,
    expectedWeight: null,
  },
  {
    name: "Điểm xuất phát không tồn tại",
    start: "X",
    end: "D",
    weight: "distance",
    expectedPath: null,
    expectedWeight: null,
  },
  {
    name: "Điểm đến không tồn tại",
    start: "A",
    end: "X",
    weight: "distance",
    expectedPath: null,
    expectedWeight: null,
  },
];

// KIỂM TRA KẾT QUẢ
function checkResult(result, testCase) {
  // Trường hợp không tồn tại đường đi
  if (testCase.expectedPath === null) {
    return result === null;
  }

  if (!result) {
    return false;
  }

  // Kiểm tra danh sách đỉnh trên đường đi
  const correctPath =
    JSON.stringify(result.path) === JSON.stringify(testCase.expectedPath);

  // Kiểm tra tổng trọng số
  const correctWeight =
    Math.abs(result.totalWeight - testCase.expectedWeight) < 0.000001;

  return correctPath && correctWeight;
}

// ĐỊNH DẠNG KẾT QUẢ
function formatResult(result) {
  if (!result) {
    return {
      path: "Không có đường đi",
      totalWeight: "-",
      visitedCount: "-",
      examinedEdges: "-",
      executionTime: "-",
    };
  }

  return {
    path: result.path.join(" → "),
    totalWeight: result.totalWeight,
    visitedCount: result.visitedCount,
    examinedEdges: result.examinedEdges,
    executionTime: result.executionTime.toFixed(4),
  };
}

// CHẠY KIỂM THỬ
export function runAlgorithmTests() {
  const results = [];

  let passedTests = 0;
  let failedTests = 0;

  console.log("==============================");
  console.log("POCHIMAP - KIỂM THỬ THUẬT TOÁN");
  console.log("==============================");

  for (const testCase of testCases) {
    console.log("\nKiểm thử:", testCase.name);

    // Chạy thuật toán Dijkstra
    const dijkstraResult = dijkstra(
      testCase.start,
      testCase.end,
      testCase.weight,
      testGraph,
    );

    // Chạy thuật toán A*
    const astarResult = astar(
      testCase.start,
      testCase.end,
      testCase.weight,
      testGraph,
    );

    // Kiểm tra kết quả từng thuật toán
    const dijkstraPassed = checkResult(dijkstraResult, testCase);

    const astarPassed = checkResult(astarResult, testCase);

    // Kiểm tra tổng trọng số của hai thuật toán
    let sameWeight;

    if (!dijkstraResult && !astarResult) {
      sameWeight = true;
    } else if (dijkstraResult && astarResult) {
      sameWeight =
        Math.abs(dijkstraResult.totalWeight - astarResult.totalWeight) <
        0.000001;
    } else {
      sameWeight = false;
    }

    const passed = dijkstraPassed && astarPassed && sameWeight;

    if (passed) {
      passedTests++;
    } else {
      failedTests++;
    }

    // Hiển thị kết quả chi tiết
    console.table([
      {
        algorithm: "Dijkstra",
        ...formatResult(dijkstraResult),
        status: dijkstraPassed ? "PASS" : "FAIL",
      },
      {
        algorithm: "A*",
        ...formatResult(astarResult),
        status: astarPassed ? "PASS" : "FAIL",
      },
    ]);

    results.push({
      test: testCase.name,
      dijkstra: dijkstraPassed ? "PASS" : "FAIL",
      astar: astarPassed ? "PASS" : "FAIL",
      sameWeight: sameWeight ? "Có" : "Không",
      status: passed ? "PASS" : "FAIL",
    });
  }

  // TỔNG KẾT KIỂM THỬ
  console.log("\n==============================");
  console.log("TỔNG KẾT KIỂM THỬ");
  console.log("==============================");

  console.table(results);

  console.log("Tổng số bài kiểm thử:", testCases.length);
  console.log("Thành công:", passedTests);
  console.log("Thất bại:", failedTests);

  if (failedTests === 0) {
    console.log("Tất cả bài kiểm thử đều thành công!");
  } else {
    console.error("Có bài kiểm thử chưa thành công!");
  }

  return {
    totalTests: testCases.length,
    passedTests,
    failedTests,
    results,
  };
}

// Tự động chạy khi thực thi file
runAlgorithmTests();
