import { calculateRouteArea } from "./routeArea.js";

// Các máy chủ Overpass
const OVERPASS_URLS = [
  "https://ovp.dresel.systems/api-as/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

// Ghi nhớ máy chủ tải dữ liệu thành công gần nhất
let lastSuccessfulUrl = null;

// Bộ nhớ đệm dữ liệu đường phố
const roadNetworkCache = new Map();

// Lưu các yêu cầu đang thực hiện
const pendingRequests = new Map();

// Thời gian lưu cache: 30 phút
const CACHE_DURATION = 30 * 60 * 1000;

// Thời gian chờ mỗi máy chủ: 35 giây
const REQUEST_TIMEOUT = 35000;

// Số khu vực tối đa được lưu
const MAX_CACHE_SIZE = 8;

// Gửi truy vấn và tự chuyển máy chủ khi gặp lỗi
async function requestOverpass(query) {
  let lastError = null;

  // Ưu tiên máy chủ đã tải thành công gần nhất
  const serverList = lastSuccessfulUrl
    ? [
        lastSuccessfulUrl,
        ...OVERPASS_URLS.filter((url) => url !== lastSuccessfulUrl),
      ]
    : OVERPASS_URLS;

  for (const url of serverList) {
    const controller = new AbortController();

    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    try {
      console.log("Đang kết nối máy chủ:", url);

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({
          data: query,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Máy chủ trả về HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.remark) {
        throw new Error(data.remark);
      }

      if (!Array.isArray(data.elements)) {
        throw new Error("Dữ liệu đường phố không hợp lệ.");
      }

      // Ghi nhớ máy chủ vừa tải thành công
      lastSuccessfulUrl = url;

      console.log("Tải dữ liệu thành công:", url);
      console.log("Số phần tử OSM:", data.elements.length);

      return data.elements;
    } catch (error) {
      lastError = error;

      if (error.name === "AbortError") {
        console.warn("Máy chủ phản hồi quá lâu:", url);
      } else {
        console.warn(
          "Máy chủ gặp lỗi, thử máy chủ tiếp theo:",
          url,
          error.message,
        );
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw new Error(
    "Không thể kết nối tất cả máy chủ OpenStreetMap. " +
      (lastError?.message || ""),
  );
}

// Tạo khóa cho từng khu vực
function createCacheKey(south, west, north, east) {
  return [south, west, north, east].join(",");
}

// Kiểm tra khu vực mới có nằm trong khu vực đã lưu không
function isAreaInside(newArea, oldArea) {
  return (
    newArea.south >= oldArea.south &&
    newArea.west >= oldArea.west &&
    newArea.north <= oldArea.north &&
    newArea.east <= oldArea.east
  );
}

// Tìm dữ liệu đường phố đã lưu có thể sử dụng
function findCachedArea(area) {
  for (const [key, cachedData] of roadNetworkCache) {
    if (Date.now() >= cachedData.expiry) {
      roadNetworkCache.delete(key);
      continue;
    }

    if (isAreaInside(area, cachedData.area)) {
      // Đưa khu vực vừa sử dụng lên cuối danh sách
      roadNetworkCache.delete(key);
      roadNetworkCache.set(key, cachedData);

      console.log("Tái sử dụng dữ liệu đường phố đã lưu.");

      return cachedData.elements;
    }
  }

  return null;
}

// Lấy dữ liệu đường phố từ OpenStreetMap
export async function fetchRoadNetwork(south, west, north, east) {
  const area = { south, west, north, east };
  const cacheKey = createCacheKey(south, west, north, east);

  // Kiểm tra vùng đã được tải trước đó
  const cachedData = roadNetworkCache.get(cacheKey);

  if (cachedData && Date.now() < cachedData.expiry) {
    // Đưa vùng vừa sử dụng lên cuối danh sách
    roadNetworkCache.delete(cacheKey);
    roadNetworkCache.set(cacheKey, cachedData);

    console.log("Sử dụng dữ liệu đường phố đã lưu.");

    return cachedData.elements;
  }

  // Kiểm tra vùng mới có nằm trong vùng cache lớn hơn không
  const reusableData = findCachedArea(area);

  if (reusableData) {
    return reusableData;
  }

  // Nếu khu vực đang được tải thì dùng chung yêu cầu
  if (pendingRequests.has(cacheKey)) {
    console.log("Đang sử dụng yêu cầu tải dữ liệu có sẵn.");

    return pendingRequests.get(cacheKey);
  }

  const query = `
    [out:json][timeout:25];
    way["highway"](${south},${west},${north},${east});
    (._;>;);
    out body;
  `;

  const requestPromise = requestOverpass(query)
    .then((elements) => {
      roadNetworkCache.set(cacheKey, {
        elements,
        area,
        expiry: Date.now() + CACHE_DURATION,
      });

      // Giới hạn số khu vực được lưu
      if (roadNetworkCache.size > MAX_CACHE_SIZE) {
        const oldestKey = roadNetworkCache.keys().next().value;

        roadNetworkCache.delete(oldestKey);
      }

      return elements;
    })
    .finally(() => {
      pendingRequests.delete(cacheKey);
    });

  pendingRequests.set(cacheKey, requestPromise);

  return requestPromise;
}

// Tải mạng lưới đường phố bao quanh toàn bộ hành trình
export async function fetchRouteRoadNetwork(
  start,
  end,
  intermediateStops = [],
) {
  const area = calculateRouteArea(start, end, intermediateStops);

  return fetchRoadNetwork(area.south, area.west, area.north, area.east);
}
