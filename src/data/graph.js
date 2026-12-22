// DANH SÁCH ĐỈNH VÀ CẠNH
// Danh sách các đỉnh trong đồ thị
export const vertices = [];

// Danh sách các cạnh trong đồ thị
export const edges = [];

// CÁC HÀM XÂY DỰNG ĐỒ THỊ
// Hàm tạo một đỉnh
export function createVertex(id, latitude, longitude) {
  return {
    id: id,
    latitude: latitude,
    longitude: longitude,
  };
}

// Hàm tạo một cạnh có hướng
export function createEdge(from, to, distance, time, trafficTime = time) {
  return {
    from: from,
    to: to,
    distance: distance,
    time: time,
    trafficTime: trafficTime,
  };
}

// DỮ LIỆU ĐỒ THỊ MẪU BAN ĐẦU
// Thêm 3 đỉnh
vertices.push(
  createVertex(1, 10.762622, 106.660172),
  createVertex(2, 10.7635, 106.661),
  createVertex(3, 10.7642, 106.662),
);

// Thêm 2 cạnh có hướng
edges.push(createEdge(1, 2, 150, 30), createEdge(2, 3, 200, 40));

// Hàm lấy danh sách cạnh đi ra từ một đỉnh
export function getOutgoingEdges(vertexId) {
  return edges.filter((edge) => edge.from === vertexId);
}

// Hàm tìm đỉnh theo mã ID
export function getVertexById(vertexId) {
  return vertices.find((vertex) => vertex.id === vertexId);
}

// ĐỒ THỊ KIỂM THỬ DIJKSTRA VÀ A*
// Danh sách đỉnh kiểm thử
const testVertices = [
  { id: "A", name: "Nhà" },
  { id: "B", name: "Địa điểm B" },
  { id: "C", name: "Địa điểm C" },
  { id: "D", name: "Trường" },
  { id: "E", name: "Địa điểm biệt lập" },
];

// Danh sách cạnh kiểm thử
// Khoảng cách tính bằng mét
// Thời gian tính bằng giây
const testEdges = [
  createEdge("A", "B", 400, 40, 80),
  createEdge("A", "C", 200, 30, 30),
  createEdge("B", "D", 200, 20, 40),
  createEdge("C", "D", 500, 60, 60),
  createEdge("B", "C", 300, 40, 40),
];

// Xuất đồ thị phục vụ kiểm thử thuật toán
export const testGraph = {
  vertices: testVertices,
  edges: testEdges,
};
