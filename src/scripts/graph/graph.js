export class Graph {
  constructor() {
    this.adjacencyList = {};
  }

  // Thêm một địa điểm vào đồ thị
  addVertex(vertex) {
    if (!this.adjacencyList[vertex]) {
      this.adjacencyList[vertex] = [];
    }
  }

  // Thêm một đoạn đường một chiều
  addDirectedEdge(from, to, properties = {}) {
    this.addVertex(from);
    this.addVertex(to);

    const edge = {
      to: to,
      distance: properties.distance ?? 0,
      travelTime: properties.travelTime ?? 0,
      speed: properties.speed ?? 0,
      trafficLevel: properties.trafficLevel ?? "unknown",
      trafficSource: properties.trafficSource ?? "simulation",
    };

    this.adjacencyList[from].push(edge);
  }

  // Thêm một đoạn đường hai chiều
  addUndirectedEdge(from, to, properties = {}) {
    this.addDirectedEdge(from, to, properties);
    this.addDirectedEdge(to, from, properties);
  }

  // Lấy danh sách đường đi từ một địa điểm
  getNeighbors(vertex) {
    return this.adjacencyList[vertex] ?? [];
  }
}
