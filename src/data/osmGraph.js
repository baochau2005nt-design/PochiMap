const EARTH_RADIUS = 6371000;
const DEG_TO_RAD = Math.PI / 180;

// Tính khoảng cách giữa hai tọa độ theo công thức Haversine
function calculateDistance(lat1, lon1, lat2, lon2) {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;

  const radLat1 = lat1 * DEG_TO_RAD;
  const radLat2 = lat2 * DEG_TO_RAD;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS * c;
}

// Tốc độ ước tính theo loại đường (km/h)
function getEstimatedSpeed(highway) {
  const speeds = {
    motorway: 60,
    motorway_link: 40,
    trunk: 50,
    trunk_link: 35,
    primary: 40,
    primary_link: 30,
    secondary: 35,
    secondary_link: 25,
    tertiary: 30,
    tertiary_link: 20,
    unclassified: 25,
    residential: 25,
    living_street: 15,
    service: 15,
  };

  return speeds[highway] || 20;
}

// Kiểm tra đường có bị cấm hoặc hạn chế xe ô tô không
function isRoadAllowed(tags = {}) {
  // Xét quyền lưu thông từ cụ thể đến tổng quát
  const access =
    tags.motorcar ?? tags.motor_vehicle ?? tags.vehicle ?? tags.access;

  const restrictedValues = [
    "no",
    "private",
    "customers",
    "delivery",
    "destination",
    "agricultural",
    "forestry",
  ];

  if (restrictedValues.includes(String(access).toLowerCase())) {
    return false;
  }

  // Không sử dụng đường đang thi công hoặc đã ngừng hoạt động
  if (
    tags.highway === "construction" ||
    tags.highway === "proposed" ||
    tags.construction ||
    tags.disused === "yes" ||
    tags.abandoned === "yes"
  ) {
    return false;
  }

  return true;
}

// Xác định chiều lưu thông của đường
function getOneWay(tags = {}) {
  const oneWay = String(tags.oneway || "").toLowerCase();

  if (oneWay === "-1") {
    return -1;
  }

  if (
    oneWay === "yes" ||
    oneWay === "1" ||
    oneWay === "true" ||
    tags.junction === "roundabout"
  ) {
    return 1;
  }

  return 0;
}

// Lấy hệ số giao thông theo giờ hiện tại
function getTimeTrafficFactor() {
  const hour = new Date().getHours();

  if (hour >= 0 && hour < 6) {
    return 0.9;
  }

  if (hour >= 6 && hour < 9) {
    return 1.5;
  }

  if (hour >= 9 && hour < 16) {
    return 1.0;
  }

  if (hour >= 16 && hour < 20) {
    return 1.7;
  }

  return 1.1;
}

// Tạo tình trạng giao thông mô phỏng cho từng đoạn đường
function getTrafficStatus(roadId, fromId, toId) {
  const value = Math.abs(
    (Number(roadId) * 31 + Number(fromId) * 17 + Number(toId) * 13) % 100,
  );

  let trafficLevel;
  let trafficFactor;

  if (value < 60) {
    trafficLevel = "free";
    trafficFactor = 1;
  } else if (value < 85) {
    trafficLevel = "busy";
    trafficFactor = 1.5;
  } else {
    trafficLevel = "jam";
    trafficFactor = 2.5;
  }

  // Điều chỉnh hệ số theo thời điểm trong ngày
  const timeFactor = getTimeTrafficFactor();

  trafficFactor *= timeFactor;

  return {
    trafficLevel,
    trafficFactor,
  };
}

// Tạo cạnh đường theo chiều di chuyển
function createEdge(fromId, toId, distance, time, roadId, roadName) {
  const traffic = getTrafficStatus(roadId, fromId, toId);

  return {
    from: fromId,
    to: toId,
    distance,
    time,
    trafficLevel: traffic.trafficLevel,
    trafficFactor: traffic.trafficFactor,
    trafficTime: time * traffic.trafficFactor,
    roadName,
  };
}

// Chuyển dữ liệu OpenStreetMap thành đồ thị
export function convertOSMToGraph(elements) {
  const edges = [];
  const nodeMap = new Map();

  const allowedHighways = new Set([
    "motorway",
    "motorway_link",
    "trunk",
    "trunk_link",
    "primary",
    "primary_link",
    "secondary",
    "secondary_link",
    "tertiary",
    "tertiary_link",
    "unclassified",
    "residential",
    "living_street",
    "service",
  ]);

  // Lưu tất cả các nút
  for (const element of elements) {
    if (element.type === "node") {
      nodeMap.set(element.id, {
        id: element.id,
        latitude: element.lat,
        longitude: element.lon,
      });
    }
  }

  const connectedNodeIds = new Set();

  // Duyệt qua từng tuyến đường
  for (const element of elements) {
    if (element.type !== "way") continue;

    const tags = element.tags || {};
    const highway = tags.highway;

    // Chỉ lấy những loại đường được hỗ trợ
    if (!allowedHighways.has(highway)) continue;

    // Bỏ qua đường cấm hoặc hạn chế lưu thông
    if (!isRoadAllowed(tags)) continue;

    const nodeIds = element.nodes;

    if (!nodeIds || nodeIds.length < 2) continue;

    const speed = getEstimatedSpeed(highway);
    const roadName = tags.name || "Đường chưa có tên";

    // Xác định chiều lưu thông
    const oneWay = getOneWay(tags);

    // Tính thời gian dựa trên tốc độ ước tính
    const speedInMetersPerSecond = (speed * 1000) / 3600;

    for (let i = 0; i < nodeIds.length - 1; i++) {
      const fromId = nodeIds[i];
      const toId = nodeIds[i + 1];

      const fromNode = nodeMap.get(fromId);
      const toNode = nodeMap.get(toId);

      if (!fromNode || !toNode) continue;

      const distance = calculateDistance(
        fromNode.latitude,
        fromNode.longitude,
        toNode.latitude,
        toNode.longitude,
      );

      const time = distance / speedInMetersPerSecond;

      if (oneWay === -1) {
        // Đường một chiều ngược với thứ tự node trong OSM
        edges.push(
          createEdge(toId, fromId, distance, time, element.id, roadName),
        );
      } else {
        // Chiều đi theo thứ tự node trong OSM
        edges.push(
          createEdge(fromId, toId, distance, time, element.id, roadName),
        );

        // Nếu là đường hai chiều thì tạo thêm cạnh ngược lại
        if (oneWay === 0) {
          edges.push(
            createEdge(toId, fromId, distance, time, element.id, roadName),
          );
        }
      }

      connectedNodeIds.add(fromId);
      connectedNodeIds.add(toId);
    }
  }

  // Chỉ giữ các đỉnh có tham gia vào ít nhất một cạnh
  const vertices = [];

  for (const id of connectedNodeIds) {
    const vertex = nodeMap.get(id);

    if (vertex) {
      vertices.push(vertex);
    }
  }

  return { vertices, edges };
}

// Tìm đỉnh gần tọa độ cho trước nhất
export function findNearestVertex(graph, latitude, longitude) {
  if (!graph || graph.vertices.length === 0) {
    return null;
  }

  let nearestVertex = null;
  let minDistance = Infinity;

  for (const vertex of graph.vertices) {
    const distance = calculateDistance(
      latitude,
      longitude,
      vertex.latitude,
      vertex.longitude,
    );

    if (distance < minDistance) {
      minDistance = distance;
      nearestVertex = vertex;
    }
  }

  return {
    vertex: nearestVertex,
    distance: minDistance,
  };
}
