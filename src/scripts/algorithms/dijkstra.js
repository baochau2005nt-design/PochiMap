import {
  vertices as sampleVertices,
  getOutgoingEdges as getSampleOutgoingEdges,
} from "../../data/graph.js";

// Lưu danh sách cạnh kề của các đồ thị đã xử lý
const graphCache = new WeakMap();

// HÀNG ĐỢI ƯU TIÊN MIN HEAP
export class MinHeap {
  constructor() {
    this.items = [];
  }

  // Thêm phần tử vào hàng đợi
  push(item) {
    this.items.push(item);

    let index = this.items.length - 1;

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);

      if (this.items[parentIndex].priority <= this.items[index].priority) {
        break;
      }

      // Đổi vị trí với phần tử cha
      [this.items[parentIndex], this.items[index]] = [
        this.items[index],
        this.items[parentIndex],
      ];

      index = parentIndex;
    }
  }

  // Lấy phần tử có độ ưu tiên nhỏ nhất
  pop() {
    if (this.items.length === 0) {
      return null;
    }

    const minItem = this.items[0];
    const lastItem = this.items.pop();

    if (this.items.length === 0) {
      return minItem;
    }

    this.items[0] = lastItem;

    let index = 0;

    while (true) {
      const leftIndex = index * 2 + 1;
      const rightIndex = index * 2 + 2;

      let smallestIndex = index;

      // So sánh với nút con bên trái
      if (
        leftIndex < this.items.length &&
        this.items[leftIndex].priority < this.items[smallestIndex].priority
      ) {
        smallestIndex = leftIndex;
      }

      // So sánh với nút con bên phải
      if (
        rightIndex < this.items.length &&
        this.items[rightIndex].priority < this.items[smallestIndex].priority
      ) {
        smallestIndex = rightIndex;
      }

      if (smallestIndex === index) {
        break;
      }

      // Đổi vị trí với nút con nhỏ nhất
      [this.items[index], this.items[smallestIndex]] = [
        this.items[smallestIndex],
        this.items[index],
      ];

      index = smallestIndex;
    }

    return minItem;
  }

  // Số phần tử trong hàng đợi
  get size() {
    return this.items.length;
  }
}

// TẠO DANH SÁCH CẠNH KỀ
export function getGraphData(graph) {
  // Kiểm tra cấu trúc đồ thị
  if (!graph || !Array.isArray(graph.vertices) || !Array.isArray(graph.edges)) {
    return null;
  }

  // Tái sử dụng đồ thị đã xử lý
  if (graphCache.has(graph)) {
    return graphCache.get(graph);
  }

  const adjacencyList = new Map();
  const vertexIds = new Set();
  const vertexMap = new Map();

  // Lưu danh sách đỉnh
  for (const vertex of graph.vertices) {
    adjacencyList.set(vertex.id, []);
    vertexIds.add(vertex.id);
    vertexMap.set(vertex.id, vertex);
  }

  // Tạo danh sách cạnh đi ra từ mỗi đỉnh
  for (const edge of graph.edges) {
    if (!vertexIds.has(edge.from) || !vertexIds.has(edge.to)) {
      continue;
    }

    adjacencyList.get(edge.from).push(edge);
  }

  const graphData = {
    adjacencyList,
    vertexIds,
    vertexMap,
  };

  graphCache.set(graph, graphData);

  return graphData;
}

// Xóa cache khi cấu trúc đồ thị thay đổi
export function clearGraphCache(graph) {
  if (graph && typeof graph === "object") {
    graphCache.delete(graph);
  }
}

// XÁC ĐỊNH TRỌNG SỐ CỦA CẠNH
// Kiểm tra trọng số không âm và hợp lệ
function validateWeight(value) {
  if (value === null || value === undefined || value === "") {
    return Infinity;
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    return Infinity;
  }

  return number;
}

// Lấy trọng số theo tiêu chí tìm đường
export function getEdgeWeight(edge, weight = "distance") {
  if (weight === "time") {
    // Ưu tiên thời gian có xét giao thông
    return validateWeight(edge.trafficTime ?? edge.time);
  }

  return validateWeight(edge[weight]);
}

// TRUY VẾT ĐƯỜNG ĐI
export function reconstructPath(previous, startId, endId) {
  const path = [];
  const pathEdges = [];

  let currentId = endId;

  while (currentId !== startId) {
    path.push(currentId);

    const previousEdge = previous.get(currentId);

    // Không tồn tại đường về điểm xuất phát
    if (!previousEdge) {
      return null;
    }

    pathEdges.push(previousEdge);

    currentId = previousEdge.from;
  }

  path.push(startId);

  path.reverse();
  pathEdges.reverse();

  return {
    path,
    pathEdges,
  };
}

// TÍNH THÔNG TIN HÀNH TRÌNH
export function calculatePathDetails(pathEdges) {
  let totalDistance = 0;
  let totalTime = 0;
  let totalTrafficTime = 0;

  // Tính tổng thông tin trong một lần duyệt
  for (const edge of pathEdges) {
    // Tổng khoảng cách
    totalDistance += validateWeight(edge.distance);

    // Thời gian cơ bản, chưa xét giao thông
    totalTime += validateWeight(edge.time);

    // Thời gian có xét giao thông
    totalTrafficTime += validateWeight(edge.trafficTime ?? edge.time);
  }

  return {
    totalDistance: Number.isFinite(totalDistance) ? totalDistance : null,

    totalTime: Number.isFinite(totalTime) ? totalTime : null,

    totalTrafficTime: Number.isFinite(totalTrafficTime)
      ? totalTrafficTime
      : null,
  };
}

// THUẬT TOÁN DIJKSTRA
export function dijkstra(startId, endId, weight = "distance", graph = null) {
  const startTime = performance.now();

  let adjacencyList;
  let vertexIds;

  // Sử dụng đồ thị thực tế
  if (graph) {
    const graphData = getGraphData(graph);

    if (!graphData) {
      return null;
    }

    adjacencyList = graphData.adjacencyList;
    vertexIds = graphData.vertexIds;
  } else {
    // Sử dụng đồ thị mẫu để kiểm thử
    vertexIds = new Set(sampleVertices.map((vertex) => vertex.id));

    adjacencyList = null;
  }

  // Kiểm tra điểm xuất phát và điểm đến
  if (!vertexIds.has(startId) || !vertexIds.has(endId)) {
    return null;
  }

  // KHỞI TẠO
  const distances = new Map();
  const previous = new Map();
  const visited = new Set();

  const priorityQueue = new MinHeap();

  let examinedEdges = 0;

  distances.set(startId, 0);

  priorityQueue.push({
    id: startId,
    distance: 0,
    priority: 0,
  });

  // TÌM ĐƯỜNG ĐI NGẮN NHẤT
  while (priorityQueue.size > 0) {
    const current = priorityQueue.pop();

    const currentId = current.id;
    const currentDistance = current.distance;

    // Bỏ qua phần tử đã có kết quả tốt hơn
    if (currentDistance > (distances.get(currentId) ?? Infinity)) {
      continue;
    }

    // Bỏ qua đỉnh đã được xác định
    if (visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    // Dừng khi đã xác định được đường đến đích
    if (currentId === endId) {
      break;
    }

    // Lấy các cạnh đi ra từ đỉnh hiện tại
    const outgoingEdges = graph
      ? adjacencyList.get(currentId) || []
      : getSampleOutgoingEdges(currentId);

    // Xét từng cạnh kề
    for (const edge of outgoingEdges) {
      examinedEdges++;

      if (!vertexIds.has(edge.to) || visited.has(edge.to)) {
        continue;
      }

      const edgeWeight = getEdgeWeight(edge, weight);

      if (!Number.isFinite(edgeWeight)) {
        continue;
      }

      const newDistance = currentDistance + edgeWeight;

      const oldDistance = distances.get(edge.to) ?? Infinity;

      // Cập nhật nếu tìm được đường tốt hơn
      if (newDistance < oldDistance) {
        distances.set(edge.to, newDistance);

        // Lưu chính xác cạnh đã chọn
        previous.set(edge.to, edge);

        priorityQueue.push({
          id: edge.to,
          distance: newDistance,
          priority: newDistance,
        });
      }
    }
  }

  // Không tìm thấy đường đi
  if (!visited.has(endId)) {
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
    algorithm: "Dijkstra",

    path: result.path,
    pathEdges: result.pathEdges,

    totalWeight: distances.get(endId),

    totalDistance: pathDetails.totalDistance,
    totalTime: pathDetails.totalTime,
    totalTrafficTime: pathDetails.totalTrafficTime,

    vehicle: graph?.vehicle ?? null,
    weight,

    visitedCount: visited.size,
    examinedEdges,
    executionTime,
  };
}
