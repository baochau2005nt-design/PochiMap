// ==============================
// POCHIMAP - TÌM KIẾM ĐỊA ĐIỂM
// Dữ liệu từ OpenStreetMap
// ==============================

// Các máy chủ Overpass dự phòng
const OVERPASS_URLS = [
  "https://ovp.dresel.systems/api-as/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

// Bộ nhớ đệm dữ liệu tìm kiếm
const placeCache = new Map();

const CACHE_TIME = 2 * 60 * 1000;
const MAX_CACHE_SIZE = 8;

// Các thẻ dữ liệu OpenStreetMap tương ứng với từng danh mục
const categoryTags = {
  food: [
    ["amenity", "restaurant"],
    ["amenity", "fast_food"],
    ["amenity", "food_court"],
  ],
  cafe: [["amenity", "cafe"]],
  gas: [["amenity", "fuel"]],
  supermarket: [["shop", "supermarket"]],
  pharmacy: [["amenity", "pharmacy"]],
  convenience: [["shop", "convenience"]],
  hospital: [
    ["amenity", "hospital"],
    ["amenity", "clinic"],
  ],
  atm: [["amenity", "atm"]],
  parking: [["amenity", "parking"]],
  bus: [
    ["highway", "bus_stop"],
    ["public_transport", "platform"],
  ],
};

// Gửi truy vấn và tự động chuyển máy chủ khi gặp lỗi
async function requestOverpass(query, signal) {
  let lastError = null;

  for (const url of OVERPASS_URLS) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({
          data: query,
        }),
        signal,
      });

      const responseText = await response.text();

      if (!response.ok) {
        throw new Error(`Máy chủ trả về HTTP ${response.status}`);
      }

      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error("Máy chủ không trả về JSON hợp lệ.");
      }

      if (data.remark) {
        throw new Error(data.remark);
      }

      if (!Array.isArray(data.elements)) {
        throw new Error("Dữ liệu địa điểm không hợp lệ.");
      }

      console.log("Tìm kiếm địa điểm thành công:", url);

      return data;
    } catch (error) {
      // Không thử máy chủ khác nếu người dùng đã hủy tìm kiếm
      if (error.name === "AbortError") {
        throw error;
      }

      lastError = error;

      console.warn(
        "Máy chủ tìm kiếm gặp lỗi, thử máy chủ tiếp theo:",
        url,
        error.message,
      );
    }
  }

  throw new Error(
    "Không thể kết nối các máy chủ tìm kiếm địa điểm. " +
      (lastError?.message || ""),
  );
}

// Lấy dữ liệu từ bộ nhớ đệm hoặc gửi truy vấn mới
async function getOverpassData(query, signal) {
  if (signal?.aborted) {
    throw new DOMException("Yêu cầu đã bị hủy.", "AbortError");
  }

  const cachedData = placeCache.get(query);

  if (cachedData && Date.now() - cachedData.time < CACHE_TIME) {
    console.log("Sử dụng dữ liệu địa điểm đã lưu.");

    return cachedData.data;
  }

  // Xóa dữ liệu đã hết hạn
  if (cachedData) {
    placeCache.delete(query);
  }

  const data = await requestOverpass(query, signal);

  // Không lưu kết quả nếu yêu cầu đã bị hủy
  if (signal?.aborted) {
    throw new DOMException("Yêu cầu đã bị hủy.", "AbortError");
  }

  // Giới hạn số lượng dữ liệu được lưu
  if (placeCache.size >= MAX_CACHE_SIZE) {
    const firstKey = placeCache.keys().next().value;
    placeCache.delete(firstKey);
  }

  placeCache.set(query, {
    data,
    time: Date.now(),
  });

  return data;
}

// Tính khoảng cách từ một địa điểm đến một đoạn đường
function calculateDistanceToSegment(point, start, end) {
  const earthRadius = 6371000;

  const toRadians = (degree) => (degree * Math.PI) / 180;

  const referenceLatitude = toRadians(point.latitude);

  // Chuyển tọa độ sang hệ tọa độ phẳng gần vị trí địa điểm
  const project = (coordinate) => ({
    x:
      earthRadius *
      toRadians(coordinate.longitude - point.longitude) *
      Math.cos(referenceLatitude),

    y: earthRadius * toRadians(coordinate.latitude - point.latitude),
  });

  const a = project(start);
  const b = project(end);

  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const lengthSquared = dx * dx + dy * dy;

  // Trường hợp hai đầu đoạn đường trùng nhau
  if (lengthSquared === 0) {
    return Math.sqrt(a.x * a.x + a.y * a.y);
  }

  // Tìm hình chiếu gần nhất trên đoạn đường
  const t = Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / lengthSquared));

  const nearestX = a.x + t * dx;
  const nearestY = a.y + t * dy;

  return Math.sqrt(nearestX * nearestX + nearestY * nearestY);
}

// Chuẩn bị các đoạn đường để kiểm tra nhanh hơn
function prepareRouteSegments(routeCoordinates, maxDistance) {
  const segments = [];

  for (let i = 0; i < routeCoordinates.length - 1; i++) {
    const start = routeCoordinates[i];
    const end = routeCoordinates[i + 1];

    const middleLatitude = (start.latitude + end.latitude) / 2;

    const latitudePadding = maxDistance / 111320;

    const longitudePadding =
      maxDistance /
      (111320 * Math.max(0.1, Math.cos((middleLatitude * Math.PI) / 180)));

    segments.push({
      start,
      end,

      minLatitude: Math.min(start.latitude, end.latitude) - latitudePadding,

      maxLatitude: Math.max(start.latitude, end.latitude) + latitudePadding,

      minLongitude: Math.min(start.longitude, end.longitude) - longitudePadding,

      maxLongitude: Math.max(start.longitude, end.longitude) + longitudePadding,
    });
  }

  return segments;
}

// Kiểm tra địa điểm có nằm gần tuyến đường hay không
function isNearRoute(place, routeSegments, maxDistance = 300) {
  for (const segment of routeSegments) {
    // Loại nhanh những địa điểm nằm ngoài vùng có thể tiếp cận
    if (
      place.latitude < segment.minLatitude ||
      place.latitude > segment.maxLatitude ||
      place.longitude < segment.minLongitude ||
      place.longitude > segment.maxLongitude
    ) {
      continue;
    }

    // Chỉ tính khoảng cách chính xác khi cần thiết
    const distance = calculateDistanceToSegment(
      place,
      segment.start,
      segment.end,
    );

    if (distance <= maxDistance) {
      return true;
    }
  }

  return false;
}

// Tạo câu truy vấn OpenStreetMap
function createOverpassQuery(categories, boundingBox) {
  const selectors = [];

  categories.forEach((categoryId) => {
    const tags = categoryTags[categoryId];

    if (!tags) return;

    tags.forEach(([key, value]) => {
      ["node", "way", "relation"].forEach((type) => {
        selectors.push(`${type}["${key}"="${value}"](${boundingBox});`);
      });
    });
  });

  return `
    [out:json][timeout:25];
    (
      ${selectors.join("\n")}
    );
    out center tags 150;
  `;
}

// Lấy tọa độ của địa điểm
function getPlaceCoordinates(element) {
  if (element.type === "node") {
    return {
      latitude: element.lat,
      longitude: element.lon,
    };
  }

  if (element.center) {
    return {
      latitude: element.center.lat,
      longitude: element.center.lon,
    };
  }

  return null;
}

// Xác định danh mục của địa điểm
function getPlaceCategory(tags, selectedCategories) {
  for (const categoryId of selectedCategories) {
    const rules = categoryTags[categoryId];

    if (!rules) continue;

    const matched = rules.some(([key, value]) => tags[key] === value);

    if (matched) return categoryId;
  }

  return null;
}

// Tìm kiếm địa điểm theo danh mục dọc tuyến đường
export async function fetchPlacesByCategories(
  start,
  end,
  selectedCategories,
  signal,
  routeCoordinates,
) {
  if (
    !start ||
    !end ||
    !Array.isArray(selectedCategories) ||
    selectedCategories.length === 0
  ) {
    return [];
  }

  // Kiểm tra tọa độ tuyến đường
  if (!Array.isArray(routeCoordinates) || routeCoordinates.length < 2) {
    throw new Error("Không có đủ tọa độ tuyến đường để tìm kiếm địa điểm.");
  }

  const validRouteCoordinates = routeCoordinates.filter(
    (point) =>
      Number.isFinite(point.latitude) && Number.isFinite(point.longitude),
  );

  if (validRouteCoordinates.length < 2) {
    throw new Error("Tọa độ tuyến đường không hợp lệ.");
  }

  // Tạo vùng tìm kiếm bao quanh toàn bộ tuyến đường
  const padding = 0.005;

  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;

  for (const point of validRouteCoordinates) {
    south = Math.min(south, point.latitude);
    west = Math.min(west, point.longitude);
    north = Math.max(north, point.latitude);
    east = Math.max(east, point.longitude);
  }

  const boundingBox = [
    south - padding,
    west - padding,
    north + padding,
    east + padding,
  ].join(",");

  // Sắp xếp danh mục để tạo truy vấn ổn định
  const sortedCategories = [...selectedCategories].sort();

  const query = createOverpassQuery(sortedCategories, boundingBox);

  try {
    // Lấy dữ liệu địa điểm từ OpenStreetMap
    const data = await getOverpassData(query, signal);

    if (signal?.aborted) {
      throw new DOMException("Yêu cầu đã bị hủy.", "AbortError");
    }

    // Chuyển dữ liệu thành danh sách địa điểm
    const places = [];

    for (const element of data.elements || []) {
      const coordinates = getPlaceCoordinates(element);

      if (!coordinates) continue;

      const tags = element.tags || {};

      const category = getPlaceCategory(tags, sortedCategories);

      if (!category) continue;

      places.push({
        id: `${element.type}-${element.id}`,
        name: tags.name || "Địa điểm chưa có tên",
        category,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        address: [
          tags["addr:housenumber"],
          tags["addr:street"],
          tags["addr:suburb"],
          tags["addr:city"],
        ]
          .filter(Boolean)
          .join(", "),
        tags,
      });
    }

    // Chuẩn bị tuyến đường một lần thay vì tính lại nhiều lần
    const routeSegments = prepareRouteSegments(validRouteCoordinates, 300);

    // Chỉ giữ địa điểm nằm trong hành lang 300 mét
    const nearbyPlaces = places.filter((place) =>
      isNearRoute(place, routeSegments, 300),
    );

    // Loại bỏ địa điểm trùng tọa độ
    const uniquePlaces = new Map();

    for (const place of nearbyPlaces) {
      const key = `${place.latitude},${place.longitude}`;

      const existingPlace = uniquePlaces.get(key);

      // Ưu tiên địa điểm có tên thật
      if (
        !existingPlace ||
        (existingPlace.name === "Địa điểm chưa có tên" &&
          place.name !== "Địa điểm chưa có tên")
      ) {
        uniquePlaces.set(key, place);
      }
    }

    const result = Array.from(uniquePlaces.values());

    console.log("Tổng số địa điểm tìm được:", places.length);
    console.log("Số địa điểm nằm gần tuyến đường:", result.length);

    return result;
  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Lỗi tìm kiếm địa điểm:", error);
    }

    throw error;
  }
}
