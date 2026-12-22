import {
  MinHeap,
  getGraphData,
  getEdgeWeight,
  reconstructPath,
  calculatePathDetails,
} from "./dijkstra.js";

import { calculateHeuristic, vehicleProfiles } from "../../data/osmGraph.js";

// THUẬT TOÁN A* (A-STAR)
export function astar(startId, endId, weight = "distance", graph = null) {
  const startTime = performance.now();

  // Kiểm tra đồ thị
  const graphData = getGraphData(graph);

  if (!graphData) {
    return null;
  }

  const { adjacencyList, vertexIds, vertexMap } = graphData;

  // Kiểm tra điểm xuất phát và điểm đến
  if (!vertexIds.has(startId) || !vertexIds.has(endId)) {
    return null;
  }

  const endVertex = vertexMap.get(endId);
  const vehicle = graph.vehicle;

  // Chỉ sử dụng heuristic cho đồ thị đường bộ có phương tiện và trọng số phù hợp
  const useHeuristic =
    Object.hasOwn(vehicleProfiles, vehicle) &&
    vehicle !== "bus" &&
    (weight === "distance" || weight === "time");

  // Lưu kết quả heuristic để tránh tính nhiều lần
  const heuristicCache = new Map();

  function getHeuristic(vertexId) {
    if (!useHeuristic) {
      return 0;
    }

    if (heuristicCache.has(vertexId)) {
      return heuristicCache.get(vertexId);
    }

    const vertex = vertexMap.get(vertexId);

    const heuristic = calculateHeuristic(vertex, endVertex, weight, vehicle);

    const value = Number.isFinite(heuristic) && heuristic >= 0 ? heuristic : 0;

    heuristicCache.set(vertexId, value);

    return value;
  }

  // KHỞI TẠO
  // gScore: tổng trọng số thực tế từ điểm xuất phát
  const gScore = new Map();

  // Lưu cạnh trước đó để truy vết đường đi
  const previous = new Map();

  // Lưu các đỉnh đã duyệt
  const visited = new Set();

  // Hàng đợi ưu tiên theo f(n) = g(n) + h(n)
  const priorityQueue = new MinHeap();

  let examinedEdges = 0;
  let foundRoute = false;

  gScore.set(startId, 0);

  priorityQueue.push({
    id: startId,
    distance: 0,
    priority: getHeuristic(startId),
  });

  // TÌM ĐƯỜNG ĐI NGẮN NHẤT
  while (priorityQueue.size > 0) {
    const current = priorityQueue.pop();

    const currentId = current.id;
    const currentDistance = current.distance;

    // Bỏ qua phần tử đã có kết quả tốt hơn
    if (currentDistance > (gScore.get(currentId) ?? Infinity)) {
      continue;
    }

    visited.add(currentId);

    // Đã tìm được đường đến đích
    if (currentId === endId) {
      foundRoute = true;
      break;
    }

    // Lấy các cạnh đi ra từ đỉnh hiện tại
    const outgoingEdges = adjacencyList.get(currentId) || [];

    // Xét từng cạnh kề
    for (const edge of outgoingEdges) {
      examinedEdges++;

      const edgeWeight = getEdgeWeight(edge, weight);

      // Bỏ qua trọng số không hợp lệ
      if (!Number.isFinite(edgeWeight)) {
        continue;
      }

      // Tính g(n) mới
      const newDistance = currentDistance + edgeWeight;

      const oldDistance = gScore.get(edge.to) ?? Infinity;

      // Cập nhật nếu tìm được đường tốt hơn
      if (newDistance < oldDistance) {
        gScore.set(edge.to, newDistance);

        previous.set(edge.to, edge);

        // Tính h(n)
        const heuristic = getHeuristic(edge.to);

        // Tính f(n) = g(n) + h(n)
        const priority = newDistance + heuristic;

        priorityQueue.push({
          id: edge.to,
          distance: newDistance,
          priority,
        });
      }
    }
  }

  // Không tìm thấy đường đi
  if (!foundRoute) {
    return null;
  }

  // TRUY VẾT KẾT QUẢ
  const result = reconstructPath(previous, startId, endId);

  if (!result) {
    return null;
  }

  const pathDetails = calculatePathDetails(result.pathEdges);

  // Đo thời gian thực thi (mili giây)
  const executionTime = performance.now() - startTime;

  // TRẢ VỀ KẾT QUẢ
  return {
    algorithm: "A*",

    path: result.path,
    pathEdges: result.pathEdges,

    totalWeight: gScore.get(endId),

    totalDistance: pathDetails.totalDistance,
    totalTime: pathDetails.totalTime,
    totalTrafficTime: pathDetails.totalTrafficTime,

    vehicle: graph.vehicle ?? null,
    weight,

    visitedCount: visited.size,
    examinedEdges,
    executionTime,
  };
}
