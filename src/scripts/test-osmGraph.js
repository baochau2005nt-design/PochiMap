import { fetchRouteRoadNetwork } from "../data/osm.js";
import { convertOSMToGraph, findNearestVertex } from "../data/osmGraph.js";
import { dijkstra } from "./algorithms/dijkstra.js";
import { bellmanFord } from "./algorithms/bellmanFord.js";

// Tìm hai nút cách nhau nhiều đoạn đường
function findTestEndpoints(graph) {
  const adjacency = new Map();

  graph.edges.forEach((edge) => {
    if (!adjacency.has(edge.from)) {
      adjacency.set(edge.from, []);
    }

    adjacency.get(edge.from).push(edge.to);
  });

  const startId = graph.edges[0]?.from;

  if (startId === undefined) return null;

  const queue = [startId];
  const visited = new Set([startId]);
  const hopCount = new Map([[startId, 0]]);

  let farthestId = startId;
  let maxHops = 0;

  while (queue.length > 0) {
    const currentId = queue.shift();
    const neighbors = adjacency.get(currentId) || [];

    neighbors.forEach((nextId) => {
      if (visited.has(nextId)) return;

      visited.add(nextId);
      hopCount.set(nextId, hopCount.get(currentId) + 1);
      queue.push(nextId);

      if (hopCount.get(nextId) > maxHops) {
        maxHops = hopCount.get(nextId);
        farthestId = nextId;
      }
    });
  }

  if (maxHops < 2) return null;

  return {
    startId,
    endId: farthestId,
    hops: maxHops,
  };
}

async function testOSMGraph() {
  try {
    console.log("PochiMap đang tải dữ liệu OSM...");

    // Tọa độ điểm xuất phát và điểm đến để kiểm tra
    const start = {
      latitude: 10.762622,
      longitude: 106.660172,
    };

    const end = {
      latitude: 10.7642,
      longitude: 106.662,
    };

    // Tự động xác định khu vực và tải dữ liệu đường phố
    const elements = await fetchRouteRoadNetwork(start, end);
    const graph = convertOSMToGraph(elements);

    // Kiểm tra tìm đỉnh gần nhất
    // Kiểm tra tìm đỉnh gần nhất với điểm xuất phát
    const nearestStart = findNearestVertex(
      graph,
      start.latitude,
      start.longitude,
    );

    // Kiểm tra tìm đỉnh gần nhất với điểm đến
    const nearestEnd = findNearestVertex(graph, end.latitude, end.longitude);

    console.log("Đỉnh gần nhất với điểm xuất phát:");
    console.log(nearestStart);

    console.log("Đỉnh gần nhất với điểm đến:");
    console.log(nearestEnd);

    console.log("Đồ thị OSM đã được tạo!");
    console.log("Tổng số đỉnh thuộc mạng lưới đường:", graph.vertices.length);
    console.log("Tổng số cạnh:", graph.edges.length);
    console.log(
      "Số đỉnh không có kết nối:",
      graph.vertices.filter(
        (vertex) =>
          !graph.edges.some(
            (edge) => edge.from === vertex.id || edge.to === vertex.id,
          ),
      ).length,
    );
    if (!nearestStart || !nearestEnd) {
      console.log("Không tìm thấy đỉnh gần nhất!");
      return;
    }

    const startId = nearestStart.vertex.id;
    const endId = nearestEnd.vertex.id;

    console.log("ID đỉnh xuất phát:", startId);
    console.log("ID đỉnh đích:", endId);
    console.log("Điểm xuất phát:", startId);
    console.log("Điểm đến:", endId);

    // Kiểm tra Dijkstra
    const dijkstraResult = dijkstra(startId, endId, "distance", graph);

    console.log("Kết quả Dijkstra:");
    console.log(dijkstraResult);

    // Kiểm tra Ford–Bellman
    const bellmanFordResult = bellmanFord(startId, endId, "distance", graph);

    console.log("Kết quả Ford–Bellman:");
    console.log(bellmanFordResult);

    // So sánh kết quả
    if (dijkstraResult && bellmanFordResult) {
      const difference = Math.abs(
        dijkstraResult.totalWeight - bellmanFordResult.totalWeight,
      );

      console.log(
        "Hai thuật toán cho cùng khoảng cách:",
        difference < 0.000001,
      );
    }
  } catch (error) {
    console.error("Lỗi kiểm tra hành trình:", error);
  }
}

testOSMGraph();
