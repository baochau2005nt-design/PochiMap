import { calculateDistance } from "./osmGraph.js";

// POCHIMAP - PHẠM VI TÌM ĐƯỜNG
// 1. Cấu hình phạm vi tìm đường
const EARTH_RADIUS = 6371000;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// Phạm vi mở rộng tối thiểu và tối đa (mét).
const MIN_PADDING = 300;
const MAX_PADDING = 1500;

// Tỷ lệ mở rộng theo độ dài hành trình.
const PADDING_RATIO = 0.08;

// 2. Kiểm tra tọa độ
function isValidPoint(point) {
  return Boolean(
    point &&
    typeof point === "object" &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    point.latitude >= -90 &&
    point.latitude <= 90 &&
    point.longitude >= -180 &&
    point.longitude <= 180,
  );
}

// 3. Kiểm tra phạm vi khu vực
function isValidArea(area) {
  if (!area || typeof area !== "object") {
    return false;
  }

  const { south, west, north, east } = area;

  return (
    [south, west, north, east].every(Number.isFinite) &&
    south >= -90 &&
    north <= 90 &&
    west >= -180 &&
    east <= 180 &&
    south <= north &&
    west <= east
  );
}

// 4. Tính độ dài ước lượng của hành trình
function calculateJourneyDistance(points) {
  let totalDistance = 0;

  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];

    const distance = calculateDistance(
      previous.latitude,
      previous.longitude,
      current.latitude,
      current.longitude,
    );

    if (!Number.isFinite(distance)) {
      throw new Error("Không thể tính khoảng cách hành trình.");
    }

    totalDistance += distance;
  }

  return totalDistance;
}

// 5. Tính phạm vi mở rộng phù hợp
function calculatePadding(distance) {
  if (!Number.isFinite(distance) || distance < 0) {
    throw new Error("Độ dài hành trình không hợp lệ.");
  }

  return Math.min(MAX_PADDING, Math.max(MIN_PADDING, distance * PADDING_RATIO));
}

// 6. Chuyển khoảng cách sang độ vĩ
function metersToLatitude(meters) {
  return (meters / EARTH_RADIUS) * RAD_TO_DEG;
}

// 7. Chuyển khoảng cách sang độ kinh
function metersToLongitude(meters, latitude) {
  const latitudeRad = latitude * DEG_TO_RAD;

  const cosLatitude = Math.max(0.000001, Math.abs(Math.cos(latitudeRad)));

  return (meters / (EARTH_RADIUS * cosLatitude)) * RAD_TO_DEG;
}

// 8. Xác định giới hạn của các điểm
function calculateBounds(points) {
  let south = Infinity;
  let north = -Infinity;

  let west = Infinity;
  let east = -Infinity;

  for (const point of points) {
    south = Math.min(south, point.latitude);

    north = Math.max(north, point.latitude);

    west = Math.min(west, point.longitude);

    east = Math.max(east, point.longitude);
  }

  return {
    south,
    west,
    north,
    east,
  };
}

// 9. Mở rộng phạm vi tìm đường
export function expandRouteArea(area, padding = 500) {
  if (!isValidArea(area) || !Number.isFinite(padding) || padding < 0) {
    throw new Error("Phạm vi mở rộng không hợp lệ.");
  }

  const latitudePadding = metersToLatitude(padding);

  const south = Math.max(-90, area.south - latitudePadding);

  const north = Math.min(90, area.north + latitudePadding);

  // Sử dụng vĩ độ xa xích đạo nhất để tránh mở rộng kinh độ quá ít.
  const referenceLatitude = Math.max(Math.abs(south), Math.abs(north));

  const longitudePadding = metersToLongitude(padding, referenceLatitude);

  const west = Math.max(-180, area.west - longitudePadding);

  const east = Math.min(180, area.east + longitudePadding);

  return {
    south,
    west,
    north,
    east,
  };
}

// 10. Xác định phạm vi tải dữ liệu
export function calculateRouteArea(start, end, intermediateStops = []) {
  // Kiểm tra điểm xuất phát và điểm đến.
  if (!isValidPoint(start) || !isValidPoint(end)) {
    throw new Error("Tọa độ điểm xuất phát hoặc điểm đến không hợp lệ.");
  }

  // Kiểm tra danh sách điểm dừng.
  if (!Array.isArray(intermediateStops)) {
    throw new Error("Danh sách điểm dừng không hợp lệ.");
  }

  if (!intermediateStops.every(isValidPoint)) {
    throw new Error("Có điểm dừng chứa tọa độ không hợp lệ.");
  }

  // Gộp các điểm theo thứ tự hành trình.
  const allPoints = [start, ...intermediateStops, end];

  // Kiểm tra tọa độ thực tế của hành trình
  console.log("POCHIMAP - KIỂM TRA TỌA ĐỘ");

  console.table(
    allPoints.map((point, index) => ({
      type:
        index === 0
          ? "Điểm xuất phát"
          : index === allPoints.length - 1
            ? "Điểm đến"
            : `Điểm dừng ${index}`,
      latitude: point.latitude,
      longitude: point.longitude,
    })),
  );

  // Xác định giới hạn bao phủ toàn bộ các điểm.
  const bounds = calculateBounds(allPoints);

  // Tính tổng khoảng cách ước lượng giữa các điểm liên tiếp.
  const journeyDistance = calculateJourneyDistance(allPoints);

  // Tính khoảng mở rộng theo hành trình.
  const padding = calculatePadding(journeyDistance);

  console.log("POCHIMAP - KIỂM TRA PHẠM VI", {
    bounds,
    journeyDistanceKm: journeyDistance / 1000,
    paddingMeters: padding,
  });

  // Trả về phạm vi cần tải dữ liệu OSM.
  return expandRouteArea(bounds, padding);
}
