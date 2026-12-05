import {
  vertices as sampleVertices,
  getOutgoingEdges as getSampleOutgoingEdges,
} from "../../data/graph.js";

// Lưu danh sách cạnh kề của các đồ thị đã xử lý
const graphCache = new WeakMap();

// ==============================
// HÀNG ĐỢI ƯU TIÊN MIN HEAP
// ==============================

class MinHeap {
  constructor() {
    this.items = [];
  }

  // Thêm phần tử vào hàng đợi
  push(item) {
    this.items.push(item);

    let index = this.items.length - 1;

    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);

      if (this.items[parentIndex].distance <= item.distance) {
        break;
      }

      this.items[index] = this.items[parentIndex];
      index = parentIndex;
    }

    this.items[index] = item;
  }

  // Lấy phần tử có khoảng cách nhỏ nhất
  pop() {
    if (this.items.length === 0) {
      return null;
    }

    const minItem = this.items[0];
    const lastItem = this.items.pop();

    if (this.items.length === 0) {
      return minItem;
    }

    let index = 0;

    while (true) {
      const leftIndex = index * 2 + 1;
      const rightIndex = index * 2 + 2;

      let smallestIndex = index;

      if (
        leftIndex < this.items.length &&
        this.items[leftIndex].distance <
          (smallestIndex === index
            ? lastItem.distance
            : this.items[smallestIndex].distance)
      ) {
        smallestIndex = leftIndex;
      }

      if (
        rightIndex < this.items.length &&
        this.items[rightIndex].distance <
          (smallestIndex === index
            ? lastItem.distance
            : this.items[smallestIndex].distance)
      ) {
        smallestIndex = rightIndex;
      }

      if (smallestIndex === index) {
        break;
      }

      this.items[index] = this.items[smallestIndex];
      index = smallestIndex;
    }

    this.items[index] = lastItem;

    return minItem;
  }

  get size() {
    return this.items.length;
  }
}

// ==============================
// TẠO DANH SÁCH CẠNH KỀ
// ==============================

function getGraphData(graph) {
  // Nếu đồ thị đã được xử lý thì sử dụng lại
  if (graphCache.has(graph)) {
    return graphCache.get(graph);
  }

  const adjacencyList = new Map();
  const vertexIds = new Set();

  graph.vertices.forEach((vertex) => {
    adjacencyList.set(vertex.id, []);
    vertexIds.add(vertex.id);
  });

  // Chỉ duyệt danh sách cạnh một lần
  graph.edges.forEach((edge) => {
    if (!adjacencyList.has(edge.from)) return;

    adjacencyList.get(edge.from).push(edge);
  });

  const graphData = {
    adjacencyList,
    vertexIds,
  };

  graphCache.set(graph, graphData);

  return graphData;
}

// ==============================
// THUẬT TOÁN DIJKSTRA
// ==============================

export function dijkstra(startId, endId, weight = "distance", graph = null) {
  let adjacencyList;
  let vertexIds;

  if (graph) {
    const graphData = getGraphData(graph);

    adjacencyList = graphData.adjacencyList;
    vertexIds = graphData.vertexIds;
  } else {
    vertexIds = new Set(sampleVertices.map((vertex) => vertex.id));
    adjacencyList = null;
  }

  // Kiểm tra điểm đầu và điểm cuối
  if (!vertexIds.has(startId) || !vertexIds.has(endId)) {
    return null;
  }

  if (startId === endId) {
    return {
      path: [startId],
      totalWeight: 0,
    };
  }

  const distances = new Map();
  const previous = new Map();

  const priorityQueue = new MinHeap();

  distances.set(startId, 0);

  priorityQueue.push({
    id: startId,
    distance: 0,
  });

  // Tìm đường đi
  while (priorityQueue.size > 0) {
    const current = priorityQueue.pop();

    const currentId = current.id;
    const currentDistance = current.distance;

    // Bỏ qua phần tử đã có khoảng cách tốt hơn
    if (currentDistance > (distances.get(currentId) ?? Infinity)) {
      continue;
    }

    // Đã tìm được đường đến đích
    if (currentId === endId) {
      break;
    }

    const outgoingEdges = graph
      ? adjacencyList.get(currentId) || []
      : getSampleOutgoingEdges(currentId);

    // Xét các cạnh đi ra từ đỉnh hiện tại
    for (const edge of outgoingEdges) {
      // Lấy trọng số của cạnh
      let edgeWeight;

      if (weight === "time") {
        // Nếu có dữ liệu giao thông thì sử dụng thời gian đã tính giao thông
        edgeWeight = Number(edge.trafficTime ?? edge.time);
      } else {
        edgeWeight = Number(edge[weight]);
      }
      // Dijkstra chỉ áp dụng với trọng số không âm
      if (!Number.isFinite(edgeWeight) || edgeWeight < 0) {
        continue;
      }

      const newDistance = currentDistance + edgeWeight;

      if (newDistance < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, newDistance);

        previous.set(edge.to, currentId);

        priorityQueue.push({
          id: edge.to,
          distance: newDistance,
        });
      }
    }
  }

  // Không tìm thấy đường đi
  if (!distances.has(endId)) {
    return null;
  }

  // ==============================
  // TRUY VẾT ĐƯỜNG ĐI
  // ==============================

  const path = [];

  let currentId = endId;

  while (currentId !== undefined) {
    path.push(currentId);

    if (currentId === startId) {
      break;
    }

    currentId = previous.get(currentId);
  }

  // Kiểm tra đường đi có quay về điểm xuất phát không
  if (path[path.length - 1] !== startId) {
    return null;
  }

  path.reverse();

  return {
    path,
    totalWeight: distances.get(endId),
  };
}
