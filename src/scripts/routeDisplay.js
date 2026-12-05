import L from "leaflet";

// Lưu các đoạn đường đang hiển thị
let currentRouteLayers = [];

// Màu sắc theo tình trạng giao thông
function getTrafficColor(trafficLevel) {
  if (trafficLevel === "free") {
    return "#4caf50";
  }

  if (trafficLevel === "busy") {
    return "#ffc107";
  }

  if (trafficLevel === "jam") {
    return "#ef5350";
  }

  return "#e879a5";
}

// Vẽ đường đi lên bản đồ
export function displayRoute(map, graph, path) {
  // Kiểm tra dữ liệu đầu vào
  if (!map || !graph || !path || path.length < 2) {
    console.error("Dữ liệu đường đi không hợp lệ!");
    return null;
  }

  // Tạo bảng tra cứu các đỉnh theo ID
  const vertexMap = new Map(
    graph.vertices.map((vertex) => [vertex.id, vertex]),
  );

  // Tạo bảng tra cứu các cạnh
  const edgeMap = new Map();

  graph.edges.forEach((edge) => {
    edgeMap.set(`${edge.from}-${edge.to}`, edge);
  });

  // Xóa đường đi cũ
  clearRoute(map);

  // Vẽ từng đoạn đường theo tình trạng giao thông
  for (let i = 0; i < path.length - 1; i++) {
    const fromVertex = vertexMap.get(path[i]);
    const toVertex = vertexMap.get(path[i + 1]);

    if (!fromVertex || !toVertex) {
      console.error("Không tìm thấy tọa độ của một số đỉnh!");
      continue;
    }

    const edge = edgeMap.get(`${path[i]}-${path[i + 1]}`);

    const trafficLevel = edge?.trafficLevel || "free";

    const routeLayer = L.polyline(
      [
        [fromVertex.latitude, fromVertex.longitude],
        [toVertex.latitude, toVertex.longitude],
      ],
      {
        color: getTrafficColor(trafficLevel),
        weight: 6,
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
      },
    ).addTo(map);

    currentRouteLayers.push(routeLayer);
  }

  return currentRouteLayers;
}

// Xóa đường đi đang hiển thị
export function clearRoute(map) {
  currentRouteLayers.forEach((layer) => {
    map.removeLayer(layer);
  });

  currentRouteLayers = [];
}
