import {
  convertOSMToBusGraph,
  findNearbyBusStops,
} from "../../data/busGraph.js";

import { dijkstra } from "./dijkstra.js";

// TẠO DỮ LIỆU XE BUÝT GIẢ LẬP
const testElements = [
  // Danh sách các trạm xe buýt
  {
    type: "node",
    id: 1,
    lat: 10.77,
    lon: 106.69,
    tags: {
      highway: "bus_stop",
      name: "Trạm A",
    },
  },

  {
    type: "node",
    id: 2,
    lat: 10.77,
    lon: 106.695,
    tags: {
      highway: "bus_stop",
      name: "Trạm B",
    },
  },

  {
    type: "node",
    id: 3,
    lat: 10.77,
    lon: 106.7,
    tags: {
      highway: "bus_stop",
      name: "Trạm C",
    },
  },

  {
    type: "node",
    id: 4,
    lat: 10.775,
    lon: 106.695,
    tags: {
      highway: "bus_stop",
      name: "Trạm D",
    },
  },

  {
    type: "node",
    id: 5,
    lat: 10.775,
    lon: 106.7,
    tags: {
      highway: "bus_stop",
      name: "Trạm E",
    },
  },

  {
    type: "node",
    id: 6,
    lat: 10.78,
    lon: 106.71,
    tags: {
      highway: "bus_stop",
      name: "Trạm F",
    },
  },

  // Tuyến xe buýt 01: A → B → C
  {
    type: "relation",
    id: 101,

    tags: {
      type: "route",
      route: "bus",
      ref: "01",
      name: "Tuyến xe buýt 01",
      from: "Trạm A",
      to: "Trạm C",
    },

    members: [
      {
        type: "node",
        ref: 1,
        role: "stop",
      },
      {
        type: "node",
        ref: 2,
        role: "stop",
      },
      {
        type: "node",
        ref: 3,
        role: "stop",
      },
    ],
  },

  // Tuyến xe buýt 02: B → D → E
  {
    type: "relation",
    id: 102,

    tags: {
      type: "route",
      route: "bus",
      ref: "02",
      name: "Tuyến xe buýt 02",
      from: "Trạm B",
      to: "Trạm E",
    },

    members: [
      {
        type: "node",
        ref: 2,
        role: "stop",
      },
      {
        type: "node",
        ref: 4,
        role: "stop",
      },
      {
        type: "node",
        ref: 5,
        role: "stop",
      },
    ],
  },
];

// TẠO ĐỒ THỊ XE BUÝT
const graph = convertOSMToBusGraph(testElements);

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

// HIỂN THỊ KẾT QUẢ TÌM ĐƯỜNG
function displayRouteResult(result) {
  if (!result) {
    console.log("Không tìm được hành trình.");
    return;
  }

  const boardingEdges = result.pathEdges.filter(
    (edge) => edge.type === "board",
  );

  const routeNumbers = boardingEdges.map((edge) => edge.routeNumber);

  const waitingTime = boardingEdges.reduce(
    (total, edge) => total + edge.time,
    0,
  );

  console.log("Đường đi:", result.path.join(" → "));

  console.log("Tuyến xe:", routeNumbers.join(" → "));

  console.log("Khoảng cách:", result.totalDistance.toFixed(2), "m");

  console.log(
    "Thời gian ước tính:",
    (result.totalTrafficTime / 60).toFixed(2),
    "phút",
  );

  console.log("Thời gian chờ xe:", waitingTime / 60, "phút");

  console.log("Số lần chuyển tuyến:", Math.max(0, boardingEdges.length - 1));
}

// BẮT ĐẦU KIỂM THỬ
console.log("\n==================================");
console.log("KIỂM THỬ ĐỒ THỊ XE BUÝT POCHIMAP");
console.log("==================================");

console.log("Số tuyến:", graph.routes.length);
console.log("Số trạm:", graph.stops.length);
console.log("Số đỉnh:", graph.vertices.length);
console.log("Số cạnh:", graph.edges.length);

// TEST 1: KIỂM TRA ĐỒ THỊ
checkTest(
  "Tạo đồ thị xe buýt",
  graph.routes.length === 2 &&
    graph.stops.length === 5 &&
    graph.vertices.length === 11 &&
    graph.edges.length === 16,
);

// TEST 2: ĐI XE BUÝT MỘT TUYẾN
console.log("\n--- TEST 2: Trạm A → Trạm C ---");

const directRoute = dijkstra("station:node:1", "station:node:3", "time", graph);

const directBoardings =
  directRoute?.pathEdges.filter((edge) => edge.type === "board") || [];

const directRides =
  directRoute?.pathEdges.filter((edge) => edge.type === "ride") || [];

checkTest(
  "Đi xe buýt một tuyến",
  directRoute !== null &&
    directBoardings.length === 1 &&
    directBoardings[0].routeNumber === "01" &&
    directRides.length === 2,
);

displayRouteResult(directRoute);

// TEST 3: CHUYỂN TUYẾN XE BUÝT
console.log("\n--- TEST 3: Trạm A → Trạm E ---");

const transferRoute = dijkstra(
  "station:node:1",
  "station:node:5",
  "time",
  graph,
);

const transferBoardings =
  transferRoute?.pathEdges.filter((edge) => edge.type === "board") || [];

checkTest(
  "Chuyển tuyến 01 sang tuyến 02",
  transferRoute !== null &&
    transferBoardings.length === 2 &&
    transferBoardings[0].routeNumber === "01" &&
    transferBoardings[1].routeNumber === "02",
);

displayRouteResult(transferRoute);

// TEST 4: THỜI GIAN CHỜ XE
const waitingTime = transferBoardings.reduce(
  (total, edge) => total + edge.time,
  0,
);

checkTest(
  "Tính thời gian chờ hai tuyến",
  transferBoardings.length === 2 && waitingTime === 600,
);

// TEST 5: ĐI NGƯỢC CHIỀU
const reverseRoute = dijkstra(
  "station:node:3",
  "station:node:1",
  "time",
  graph,
);

checkTest("Không đi ngược chiều tuyến", reverseRoute === null);

// TEST 6: TRẠM KHÔNG KẾT NỐI
// Thêm trạm F vào đồ thị nhưng không tạo cạnh
const isolatedGraph = {
  ...graph,

  vertices: [
    ...graph.vertices,
    {
      id: "station:node:6",
      name: "Trạm F",
      latitude: 10.78,
      longitude: 106.71,
      type: "station",
    },
  ],

  edges: [...graph.edges],
};

const isolatedRoute = dijkstra(
  "station:node:1",
  "station:node:6",
  "time",
  isolatedGraph,
);

checkTest("Trạm không có kết nối", isolatedRoute === null);

// TEST 7: TÌM TRẠM GẦN NHẤT
const nearbyStops = findNearbyBusStops(graph, 10.77, 106.69, 800, 10);

checkTest(
  "Tìm trạm xe buýt gần nhất",
  nearbyStops.length > 0 &&
    nearbyStops[0].name === "Trạm A" &&
    nearbyStops[0].distance === 0,
);

// TEST 8: DỮ LIỆU RỖNG
const emptyGraph = convertOSMToBusGraph([]);

checkTest(
  "Xử lý dữ liệu xe buýt rỗng",
  emptyGraph.vertices.length === 0 &&
    emptyGraph.edges.length === 0 &&
    emptyGraph.routes.length === 0 &&
    emptyGraph.stops.length === 0,
);

// TEST 9 VÀ 10: QUYỀN LÊN XUỐNG XE
const restrictedElements = [
  ...testElements.filter((element) => element.type === "node"),

  {
    type: "relation",
    id: 103,

    tags: {
      type: "route",
      route: "bus",
      ref: "03",
      name: "Tuyến xe buýt 03",
    },

    members: [
      {
        type: "node",
        ref: 1,
        role: "stop_entry_only",
      },
      {
        type: "node",
        ref: 2,
        role: "stop",
      },
      {
        type: "node",
        ref: 3,
        role: "stop_exit_only",
      },
    ],
  },
];

const restrictedGraph = convertOSMToBusGraph(restrictedElements);

// Trạm C chỉ cho phép xuống xe
const canBoardAtC = restrictedGraph.edges.some(
  (edge) => edge.from === "station:node:3" && edge.type === "board",
);

checkTest("Không lên xe tại trạm chỉ cho xuống", !canBoardAtC);

// Trạm A chỉ cho phép lên xe
const canAlightAtA = restrictedGraph.edges.some(
  (edge) => edge.to === "station:node:1" && edge.type === "alight",
);

checkTest("Không xuống xe tại trạm chỉ cho lên", !canAlightAtA);

// TỔNG HỢP KẾT QUẢ
const passedCount = testResults.filter(
  (test) => test["Kết quả"] === "PASS",
).length;

const failedCount = testResults.length - passedCount;

console.log("\n==================================");
console.log("TỔNG HỢP KẾT QUẢ KIỂM THỬ");
console.log("==================================");

console.table(testResults);

console.log(`Thành công: ${passedCount}/${testResults.length}`);

console.log(`Thất bại: ${failedCount}`);

if (failedCount === 0) {
  console.log("Tất cả trường hợp kiểm thử đều thành công!");
} else {
  console.warn("Cần kiểm tra lại các trường hợp thất bại.");

  process.exitCode = 1;
}
