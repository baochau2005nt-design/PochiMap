// Danh sách các đỉnh trong đồ thị
export const vertices = [];

// Danh sách các cạnh trong đồ thị
export const edges = [];

// Hàm tạo một đỉnh
export function createVertex(id, latitude, longitude) {
  return {
    id: id,
    latitude: latitude,
    longitude: longitude,
  };
}

// Hàm tạo một cạnh có hướng
export function createEdge(from, to, distance, time) {
  return {
    from: from,
    to: to,
    distance: distance,
    time: time,
  };
}

// Dữ liệu đồ thị mẫu để kiểm tra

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
