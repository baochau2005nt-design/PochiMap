// Xác định phạm vi khu vực cần tải dữ liệu đường phố
export function calculateRouteArea(start, end, intermediateStops = []) {
  const padding = 0.005;

  // Gộp điểm xuất phát, điểm đến và các điểm dừng
  const allPoints = [start, ...intermediateStops, end].filter(
    (point) =>
      point &&
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude),
  );

  if (allPoints.length < 2) {
    throw new Error("Không đủ tọa độ để xác định khu vực tìm đường.");
  }

  // Xác định giới hạn tọa độ
  const bounds = allPoints.reduce(
    (result, point) => ({
      south: Math.min(result.south, point.latitude),
      north: Math.max(result.north, point.latitude),
      west: Math.min(result.west, point.longitude),
      east: Math.max(result.east, point.longitude),
    }),
    {
      south: Infinity,
      north: -Infinity,
      west: Infinity,
      east: -Infinity,
    },
  );

  return {
    south: bounds.south - padding,
    west: bounds.west - padding,
    north: bounds.north + padding,
    east: bounds.east + padding,
  };
}
