import {
  normalizeSelectedCategories,
  getSelectedCategoryTags,
  getMatchingCategories,
  getCategoryName,
} from "./placeCategories.js";

// POCHIMAP - TÌM KIẾM ĐỊA ĐIỂM
// Dữ liệu từ OpenStreetMap
// 1. CẤU HÌNH MÁY CHỦ
const OVERPASS_URLS = [
  "https://ovp.dresel.systems/api-as/interpreter",

  "https://overpass-api.de/api/interpreter",

  "https://overpass.private.coffee/api/interpreter",
];

// Thời gian chờ mỗi máy chủ.
const REQUEST_TIMEOUT = 15000;

// Tổng ngân sách thời gian cho một truy vấn Overpass.
const TOTAL_REQUEST_TIMEOUT = 40000;

// Thời gian xử lý truy vấn tối đa tại máy chủ (giây).
const QUERY_TIMEOUT = 12;

// Thời gian tạm ngừng sử dụng máy chủ gặp lỗi.
const SERVER_COOLDOWN = 30000;

const RATE_LIMIT_COOLDOWN = 60000;

// 2. CẤU HÌNH TÌM KIẾM
// Khoảng cách tối đa từ địa điểm đến tuyến đường, tính bằng mét.
const MAX_ROUTE_DISTANCE = 300;

// Kích thước ô lưới không gian.
const GRID_CELL_SIZE = 300;

// Bán kính Trái Đất, đơn vị mét.
const EARTH_RADIUS = 6371000;

const DEG_TO_RAD = Math.PI / 180;

const RAD_TO_DEG = 180 / Math.PI;

// Giới hạn số địa điểm trả về sau khi lọc và xếp hạng.
const MAX_PLACES_PER_CATEGORY = 50;

// 3. CẤU HÌNH BỘ NHỚ ĐỆM
const CACHE_TIME = 2 * 60 * 1000;

const MAX_CACHE_SIZE = 8;

const MAX_CACHED_ELEMENTS = 30000;

const placeCache = new Map();

let cacheVersion = 0;

// 4. TRẠNG THÁI MÁY CHỦ
const serverStates = new Map(
  OVERPASS_URLS.map((url) => [
    url,

    {
      successCount: 0,

      failureCount: 0,

      averageResponseTime: null,

      cooldownUntil: 0,

      lastError: null,
    },
  ]),
);

let preferredServer = null;

// 5. KIỂM TRA YÊU CẦU BỊ HỦY
function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw new DOMException(
      "Yêu cầu đã bị hủy.",

      "AbortError",
    );
  }
}

// 6. KIỂM TRA KẾT NỐI MẠNG
function isOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

// 7. TẠO LỖI OVERPASS
function createOverpassError(message, status = null, retryAfter = 0) {
  const error = new Error(message);

  error.name = "OverpassError";

  error.status = status;

  error.retryAfter = retryAfter;

  return error;
}

// 8. ĐỌC THỜI GIAN THỬ LẠI
function getRetryAfter(response) {
  const value = response.headers.get("Retry-After");

  if (!value) {
    return 0;
  }

  // Retry-After có thể là số giây cần chờ.
  if (/^\d+$/.test(value.trim())) {
    return Number(value) * 1000;
  }

  // Hoặc thời điểm HTTP cụ thể.
  const retryTime = Date.parse(value);

  if (Number.isFinite(retryTime)) {
    return Math.max(
      0,

      retryTime - Date.now(),
    );
  }

  return 0;
}

// 9. TẠO CONTROLLER CHO YÊU CẦU
function createRequestController(parentSignal, timeout) {
  const controller = new AbortController();

  let timedOut = false;

  function abortRequest() {
    controller.abort();
  }

  if (parentSignal?.aborted) {
    abortRequest();
  } else {
    parentSignal?.addEventListener(
      "abort",

      abortRequest,

      { once: true },
    );
  }

  const timeoutId = setTimeout(
    () => {
      timedOut = true;

      controller.abort();
    },

    timeout,
  );

  function cleanup() {
    clearTimeout(timeoutId);

    parentSignal?.removeEventListener(
      "abort",

      abortRequest,
    );
  }

  return {
    signal: controller.signal,

    cleanup,

    isTimedOut: () => timedOut,
  };
}

// 10. GHI NHẬN MÁY CHỦ THÀNH CÔNG
function recordServerSuccess(url, responseTime) {
  const state = serverStates.get(url);

  if (!state) {
    return;
  }

  state.successCount++;

  state.cooldownUntil = 0;

  state.lastError = null;

  // Cập nhật thời gian phản hồi trung bình có trọng số.
  if (state.averageResponseTime === null) {
    state.averageResponseTime = responseTime;
  } else {
    state.averageResponseTime =
      state.averageResponseTime * 0.7 + responseTime * 0.3;
  }

  preferredServer = url;
}

// 11. GHI NHẬN MÁY CHỦ GẶP LỖI
function recordServerFailure(url, error) {
  const state = serverStates.get(url);

  if (!state) {
    return;
  }

  state.failureCount++;

  state.lastError = error.message;

  const isRateLimited = error.status === 429 || error.status === 403;

  const cooldown = isRateLimited ? RATE_LIMIT_COOLDOWN : SERVER_COOLDOWN;

  state.cooldownUntil =
    Date.now() +
    Math.max(
      cooldown,

      error.retryAfter || 0,
    );

  if (preferredServer === url) {
    preferredServer = null;
  }
}

// 12. CHỌN MÁY CHỦ KHẢ DỤNG
function getAvailableServers() {
  const currentTime = Date.now();

  const availableServers = OVERPASS_URLS.filter((url) => {
    const state = serverStates.get(url);

    return state.cooldownUntil <= currentTime;
  });

  return availableServers.sort((first, second) => {
    // Ưu tiên máy chủ vừa phản hồi thành công.
    if (first === preferredServer) {
      return -1;
    }

    if (second === preferredServer) {
      return 1;
    }

    const firstState = serverStates.get(first);

    const secondState = serverStates.get(second);

    const firstTime = firstState.averageResponseTime ?? Infinity;

    const secondTime = secondState.averageResponseTime ?? Infinity;

    if (firstTime === secondTime) {
      return OVERPASS_URLS.indexOf(first) - OVERPASS_URLS.indexOf(second);
    }

    return firstTime - secondTime;
  });
}

// 13. KIỂM TRA DỮ LIỆU OVERPASS
function validateOverpassData(data) {
  if (!data || typeof data !== "object") {
    throw createOverpassError("Dữ liệu Overpass không hợp lệ.");
  }

  // Máy chủ có thể trả HTTP 200 nhưng truy vấn vẫn gặp lỗi.
  if (data.remark) {
    throw createOverpassError(String(data.remark));
  }

  if (!Array.isArray(data.elements)) {
    throw createOverpassError("Không tìm thấy danh sách địa điểm.");
  }

  return data;
}

// 14. GỬI YÊU CẦU ĐẾN MÁY CHỦ
async function requestOverpassServer(url, query, signal, timeout) {
  throwIfAborted(signal);

  const request = createRequestController(
    signal,

    timeout,
  );

  try {
    const response = await fetch(
      url,

      {
        method: "POST",

        headers: {
          "Content-Type": "application/x-www-form-urlencoded",

          Accept: "application/json",
        },

        body: new URLSearchParams({
          data: query,
        }),

        signal: request.signal,
      },
    );

    // Kiểm tra HTTP trước khi đọc nội dung phản hồi.
    if (!response.ok) {
      throw createOverpassError(
        `Máy chủ trả về HTTP ${response.status}`,

        response.status,

        getRetryAfter(response),
      );
    }

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      throw createOverpassError("Máy chủ không trả về JSON hợp lệ.");
    }

    throwIfAborted(signal);

    return validateOverpassData(data);
  } catch (error) {
    throwIfAborted(signal);

    if (request.isTimedOut()) {
      throw createOverpassError("Máy chủ phản hồi quá thời gian cho phép.");
    }

    throw error;
  } finally {
    request.cleanup();
  }
}

// 15. GỬI TRUY VẤN OVERPASS
async function requestOverpass(query, signal) {
  throwIfAborted(signal);

  if (isOffline()) {
    throw createOverpassError("Không có kết nối Internet.");
  }

  const startTime = performance.now();

  const servers = getAvailableServers();

  if (servers.length === 0) {
    throw createOverpassError(
      "Các máy chủ tìm kiếm đang tạm nghỉ. Vui lòng thử lại sau.",
    );
  }

  let lastError = null;

  for (const url of servers) {
    throwIfAborted(signal);

    if (isOffline()) {
      throw createOverpassError("Kết nối Internet đã bị gián đoạn.");
    }

    const remainingTime =
      TOTAL_REQUEST_TIMEOUT - (performance.now() - startTime);

    if (remainingTime <= 0) {
      break;
    }

    const timeout = Math.min(
      REQUEST_TIMEOUT,

      remainingTime,
    );

    const requestStartTime = performance.now();

    try {
      const data = await requestOverpassServer(
        url,

        query,

        signal,

        timeout,
      );

      const responseTime = performance.now() - requestStartTime;

      recordServerSuccess(
        url,

        responseTime,
      );

      console.log(
        "PochiMap - Tìm kiếm địa điểm thành công:",

        url,

        `${responseTime.toFixed(2)} ms`,
      );

      return data;
    } catch (error) {
      // Không ghi nhận lỗi máy chủ nếu người dùng chủ động hủy.
      throwIfAborted(signal);

      if (error.name === "AbortError") {
        throw error;
      }

      lastError = error;

      recordServerFailure(
        url,

        error,
      );

      console.warn(
        "PochiMap - Máy chủ tìm kiếm gặp lỗi:",

        url,

        error.message,
      );
    }
  }

  throw createOverpassError(
    "Không thể kết nối các máy chủ tìm kiếm địa điểm. " +
      (lastError?.message || ""),
  );
}

// 16. KIỂM TRA CACHE HẾT HẠN
function isCacheExpired(entry, currentTime = Date.now()) {
  const age = currentTime - entry.createdAt;

  return age < 0 || age >= CACHE_TIME;
}

// 17. ĐẾM SỐ PHẦN TỬ TRONG CACHE
function countCachedElements() {
  let totalElements = 0;

  for (const entry of placeCache.values()) {
    totalElements += entry.data.elements.length;
  }

  return totalElements;
}

// 18. DỌN DẸP CACHE
function cleanupPlaceCache() {
  const currentTime = Date.now();

  for (const [key, entry] of placeCache) {
    if (
      isCacheExpired(
        entry,

        currentTime,
      )
    ) {
      placeCache.delete(key);
    }
  }

  let totalElements = countCachedElements();

  // Xóa các mục ít được sử dụng nhất khi vượt giới hạn.
  while (
    placeCache.size > MAX_CACHE_SIZE ||
    totalElements > MAX_CACHED_ELEMENTS
  ) {
    const oldestKey = placeCache.keys().next().value;

    const oldestEntry = placeCache.get(oldestKey);

    if (!oldestEntry) {
      break;
    }

    totalElements -= oldestEntry.data.elements.length;

    placeCache.delete(oldestKey);
  }
}

// 19. ĐỌC DỮ LIỆU CACHE
function getCachedData(query) {
  const entry = placeCache.get(query);

  if (!entry) {
    return null;
  }

  if (isCacheExpired(entry)) {
    placeCache.delete(query);

    return null;
  }

  // Đưa mục vừa sử dụng về cuối Map theo cơ chế LRU.
  placeCache.delete(query);

  placeCache.set(
    query,

    entry,
  );

  return entry.data;
}

// 20. LƯU DỮ LIỆU CACHE
function saveCachedData(query, data) {
  // Không lưu truy vấn quá lớn để hạn chế sử dụng RAM.
  if (data.elements.length > MAX_CACHED_ELEMENTS) {
    return;
  }

  placeCache.delete(query);

  placeCache.set(query, {
    data,

    createdAt: Date.now(),
  });

  cleanupPlaceCache();
}

// 21. LẤY DỮ LIỆU OVERPASS
async function getOverpassData(query, signal) {
  throwIfAborted(signal);

  const cachedData = getCachedData(query);

  if (cachedData !== null) {
    console.log("PochiMap - Sử dụng dữ liệu địa điểm từ cache.");

    return cachedData;
  }

  const currentVersion = cacheVersion;

  const data = await requestOverpass(
    query,

    signal,
  );

  throwIfAborted(signal);

  // Không lưu lại dữ liệu nếu cache đã bị xóa trong lúc tải.
  if (currentVersion === cacheVersion) {
    saveCachedData(
      query,

      data,
    );
  }

  return data;
}

// 22. THỐNG KÊ CACHE ĐỊA ĐIỂM
export function getPlaceCacheStats() {
  cleanupPlaceCache();

  return {
    totalEntries: placeCache.size,

    totalElements: countCachedElements(),

    maxEntries: MAX_CACHE_SIZE,

    maxElements: MAX_CACHED_ELEMENTS,

    cacheDuration: CACHE_TIME,
  };
}

// 23. XÓA CACHE ĐỊA ĐIỂM
export function clearPlaceCache() {
  cacheVersion++;

  placeCache.clear();
}

// 24. THỐNG KÊ MÁY CHỦ
export function getPlaceServerStats() {
  const currentTime = Date.now();

  return OVERPASS_URLS.map((url) => {
    const state = serverStates.get(url);

    return {
      url,

      preferred: url === preferredServer,

      available: state.cooldownUntil <= currentTime,

      successCount: state.successCount,

      failureCount: state.failureCount,

      averageResponseTime: state.averageResponseTime,

      cooldownRemaining: Math.max(
        0,

        state.cooldownUntil - currentTime,
      ),

      lastError: state.lastError,
    };
  });
}

// 25. CẤU HÌNH HÀNH LANG TÌM KIẾM
// Khoảng sai số bổ sung khi truy vấn dữ liệu Overpass.
const SEARCH_MARGIN = 25;

// Sai số tối đa khi đơn giản hóa tuyến đường, tính bằng mét.
const ROUTE_SIMPLIFY_TOLERANCE = 15;

const EPSILON = 0.000001;

// 26. KIỂM TRA TỌA ĐỘ
function isValidCoordinates(point) {
  return Boolean(
    point &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180,
  );
}

// 27. SO SÁNH HAI TỌA ĐỘ
function isSameCoordinate(first, second) {
  return (
    first.latitude === second.latitude && first.longitude === second.longitude
  );
}

// 28. CHUẨN HÓA TỌA ĐỘ TUYẾN ĐƯỜNG
function normalizeRouteCoordinates(routeCoordinates) {
  if (!Array.isArray(routeCoordinates) || routeCoordinates.length < 2) {
    throw new Error("Không có đủ tọa độ tuyến đường để tìm kiếm địa điểm.");
  }

  const coordinates = [];

  for (const point of routeCoordinates) {
    // Hỗ trợ cả tọa độ dạng đối tượng và mảng [latitude, longitude].
    const coordinate = Array.isArray(point)
      ? {
          latitude: point[0],

          longitude: point[1],
        }
      : {
          latitude: point?.latitude,

          longitude: point?.longitude,
        };

    if (!isValidCoordinates(coordinate)) {
      throw new Error("Tọa độ tuyến đường không hợp lệ.");
    }

    const previous = coordinates[coordinates.length - 1];

    // Loại bỏ tọa độ liên tiếp bị trùng lặp.
    if (previous && isSameCoordinate(previous, coordinate)) {
      continue;
    }

    coordinates.push(coordinate);
  }

  if (coordinates.length < 2) {
    throw new Error("Tuyến đường không đủ độ dài để tìm kiếm địa điểm.");
  }

  return coordinates;
}

// 29. XÁC ĐỊNH TÂM TUYẾN ĐƯỜNG
function createProjectionContext(coordinates) {
  let minLatitude = Infinity;
  let maxLatitude = -Infinity;

  let minLongitude = Infinity;
  let maxLongitude = -Infinity;

  for (const point of coordinates) {
    minLatitude = Math.min(minLatitude, point.latitude);

    maxLatitude = Math.max(maxLatitude, point.latitude);

    minLongitude = Math.min(minLongitude, point.longitude);

    maxLongitude = Math.max(maxLongitude, point.longitude);
  }

  const latitude = (minLatitude + maxLatitude) / 2;

  const longitude = (minLongitude + maxLongitude) / 2;

  const latitudeScale = EARTH_RADIUS * DEG_TO_RAD;

  const longitudeScale =
    latitudeScale *
    Math.max(
      EPSILON,

      Math.cos(latitude * DEG_TO_RAD),
    );

  return {
    latitude,

    longitude,

    latitudeScale,

    longitudeScale,
  };
}

// 30. CHUYỂN TỌA ĐỘ SANG MẶT PHẲNG
function projectCoordinate(coordinate, context) {
  return {
    x: (coordinate.longitude - context.longitude) * context.longitudeScale,

    y: (coordinate.latitude - context.latitude) * context.latitudeScale,
  };
}

// 31. TÍNH KHOẢNG CÁCH HAI ĐIỂM
function calculateProjectedDistance(first, second) {
  return Math.hypot(
    second.x - first.x,

    second.y - first.y,
  );
}

// 32. TÌM HÌNH CHIẾU TRÊN ĐOẠN ĐƯỜNG
function projectPointToSegment(point, start, end) {
  const dx = end.x - start.x;

  const dy = end.y - start.y;

  const lengthSquared = dx * dx + dy * dy;

  // Hai đầu đoạn đường trùng nhau.
  if (lengthSquared <= EPSILON) {
    return {
      distance: calculateProjectedDistance(point, start),

      ratio: 0,
    };
  }

  const ratio = Math.max(
    0,

    Math.min(
      1,

      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
    ),
  );

  const nearestX = start.x + ratio * dx;

  const nearestY = start.y + ratio * dy;

  return {
    distance: Math.hypot(
      point.x - nearestX,

      point.y - nearestY,
    ),

    ratio,
  };
}

// 33. ĐƠN GIẢN HÓA TUYẾN ĐƯỜNG
// Sử dụng thuật toán Douglas-Peucker.
// Chỉ đơn giản hóa tuyến đường dùng để gửi truy vấn Overpass.
// Tuyến đường Dijkstra ban đầu vẫn được giữ nguyên.
function simplifyRouteCoordinates(
  coordinates,
  projectedCoordinates,
  tolerance = ROUTE_SIMPLIFY_TOLERANCE,
) {
  if (coordinates.length <= 2) {
    return [...coordinates];
  }

  const keep = new Uint8Array(coordinates.length);

  const lastIndex = coordinates.length - 1;

  keep[0] = 1;
  keep[lastIndex] = 1;

  // Sử dụng stack thay cho đệ quy để tránh tràn ngăn xếp.
  const stack = [[0, lastIndex]];

  while (stack.length > 0) {
    const [startIndex, endIndex] = stack.pop();

    if (endIndex - startIndex <= 1) {
      continue;
    }

    const start = projectedCoordinates[startIndex];

    const end = projectedCoordinates[endIndex];

    let maxDistance = 0;

    let farthestIndex = -1;

    for (let i = startIndex + 1; i < endIndex; i++) {
      const result = projectPointToSegment(
        projectedCoordinates[i],

        start,

        end,
      );

      if (result.distance > maxDistance) {
        maxDistance = result.distance;

        farthestIndex = i;
      }
    }

    // Giữ lại điểm nếu độ lệch vượt quá sai số cho phép.
    if (farthestIndex !== -1 && maxDistance > tolerance) {
      keep[farthestIndex] = 1;

      stack.push([startIndex, farthestIndex]);

      stack.push([farthestIndex, endIndex]);
    }
  }

  return coordinates.filter((_, index) => keep[index] === 1);
}

// 34. CHUẨN BỊ CÁC ĐOẠN ĐƯỜNG
function prepareRouteSegments(projectedCoordinates) {
  const segments = [];

  let totalDistance = 0;

  for (let i = 0; i < projectedCoordinates.length - 1; i++) {
    const start = projectedCoordinates[i];

    const end = projectedCoordinates[i + 1];

    const length = calculateProjectedDistance(start, end);

    if (length <= EPSILON) {
      continue;
    }

    segments.push({
      index: i,

      start,

      end,

      length,

      startDistance: totalDistance,

      minX: Math.min(start.x, end.x) - MAX_ROUTE_DISTANCE,

      maxX: Math.max(start.x, end.x) + MAX_ROUTE_DISTANCE,

      minY: Math.min(start.y, end.y) - MAX_ROUTE_DISTANCE,

      maxY: Math.max(start.y, end.y) + MAX_ROUTE_DISTANCE,
    });

    totalDistance += length;
  }

  return {
    segments,

    totalDistance,
  };
}

// 35. XÁC ĐỊNH Ô LƯỚI
function getGridPosition(point) {
  return {
    x: Math.floor(point.x / GRID_CELL_SIZE),

    y: Math.floor(point.y / GRID_CELL_SIZE),
  };
}

// 36. TẠO KHÓA Ô LƯỚI
function getGridKey(x, y) {
  return `${x}:${y}`;
}

// 37. THÊM ĐOẠN ĐƯỜNG VÀO Ô LƯỚI
function addSegmentToGrid(grid, x, y, segment) {
  const key = getGridKey(x, y);

  let cell = grid.get(key);

  if (!cell) {
    cell = [];

    grid.set(key, cell);
  }

  cell.push(segment);
}

// 38. XÂY DỰNG LƯỚI KHÔNG GIAN
function createRouteGrid(segments) {
  const grid = new Map();

  // Các đoạn đặc biệt dài sẽ được kiểm tra riêng để tránh tạo quá nhiều ô lưới.
  const overflowSegments = [];

  const MAX_CELLS_PER_SEGMENT = 256;

  for (const segment of segments) {
    const minGridX = Math.floor(segment.minX / GRID_CELL_SIZE);

    const maxGridX = Math.floor(segment.maxX / GRID_CELL_SIZE);

    const minGridY = Math.floor(segment.minY / GRID_CELL_SIZE);

    const maxGridY = Math.floor(segment.maxY / GRID_CELL_SIZE);

    const cellCount = (maxGridX - minGridX + 1) * (maxGridY - minGridY + 1);

    if (cellCount > MAX_CELLS_PER_SEGMENT) {
      overflowSegments.push(segment);

      continue;
    }

    // Đưa đoạn đường vào tất cả ô lưới thuộc vùng ảnh hưởng.
    for (let x = minGridX; x <= maxGridX; x++) {
      for (let y = minGridY; y <= maxGridY; y++) {
        addSegmentToGrid(
          grid,

          x,

          y,

          segment,
        );
      }
    }
  }

  return {
    grid,

    overflowSegments,
  };
}

// 39. LẤY CÁC ĐOẠN ĐƯỜNG GẦN ĐIỂM
function* getNearbySegments(routeContext, point) {
  const position = getGridPosition(point);

  const key = getGridKey(position.x, position.y);

  const segments = routeContext.grid.get(key);

  if (segments) {
    yield* segments;
  }

  // Kiểm tra thêm các đoạn dài không được đưa vào lưới.
  yield* routeContext.overflowSegments;
}

// 40. KIỂM TRA PHẠM VI ĐOẠN ĐƯỜNG
function isInsideSegmentBounds(point, segment) {
  return (
    point.x >= segment.minX &&
    point.x <= segment.maxX &&
    point.y >= segment.minY &&
    point.y <= segment.maxY
  );
}

// 41. TÌM VỊ TRÍ GẦN NHẤT TRÊN TUYẾN
function findNearestRoutePosition(place, routeContext) {
  if (!isValidCoordinates(place)) {
    return null;
  }

  const point = projectCoordinate(
    place,

    routeContext.projection,
  );

  let bestResult = null;

  const nearbySegments = getNearbySegments(
    routeContext,

    point,
  );

  for (const segment of nearbySegments) {
    // Loại nhanh các đoạn đường nằm ngoài vùng ảnh hưởng.
    if (!isInsideSegmentBounds(point, segment)) {
      continue;
    }

    const result = projectPointToSegment(
      point,

      segment.start,

      segment.end,
    );

    if (result.distance > MAX_ROUTE_DISTANCE + EPSILON) {
      continue;
    }

    const distanceAlongRoute =
      segment.startDistance + segment.length * result.ratio;

    const isCloser =
      !bestResult || result.distance < bestResult.distanceToRoute - EPSILON;

    const isSameDistance =
      bestResult &&
      Math.abs(result.distance - bestResult.distanceToRoute) <= EPSILON;

    const isEarlier =
      bestResult && distanceAlongRoute < bestResult.distanceAlongRoute;

    if (isCloser || (isSameDistance && isEarlier)) {
      bestResult = {
        distanceToRoute: result.distance,

        distanceAlongRoute,

        segmentIndex: segment.index,

        segmentRatio: result.ratio,
      };
    }
  }

  if (!bestResult) {
    return null;
  }

  // Tiến độ vị trí trên tuyến nằm trong khoảng từ 0 đến 1.
  bestResult.routeProgress =
    routeContext.totalDistance > 0
      ? Math.max(
          0,

          Math.min(
            1,

            bestResult.distanceAlongRoute / routeContext.totalDistance,
          ),
        )
      : 0;

  return bestResult;
}

// 42. CHUẨN BỊ DỮ LIỆU TUYẾN ĐƯỜNG
function createRouteContext(routeCoordinates) {
  const coordinates = normalizeRouteCoordinates(routeCoordinates);

  const projection = createProjectionContext(coordinates);

  // Chỉ chuyển đổi tọa độ sang mặt phẳng một lần.
  const projectedCoordinates = coordinates.map((coordinate) =>
    projectCoordinate(
      coordinate,

      projection,
    ),
  );

  const simplifiedCoordinates = simplifyRouteCoordinates(
    coordinates,

    projectedCoordinates,
  );

  const {
    segments,

    totalDistance,
  } = prepareRouteSegments(projectedCoordinates);

  if (segments.length === 0 || totalDistance <= EPSILON) {
    throw new Error("Không thể tạo hành lang tìm kiếm từ tuyến đường.");
  }

  const {
    grid,

    overflowSegments,
  } = createRouteGrid(segments);

  return {
    coordinates,

    simplifiedCoordinates,

    projection,

    segments,

    totalDistance,

    grid,

    overflowSegments,
  };
}

// 43. TẠO CHUỖI TỌA ĐỘ OVERPASS
function createRouteCoordinateString(coordinates) {
  return coordinates
    .map(
      (point) => `${point.latitude.toFixed(6)},${point.longitude.toFixed(6)}`,
    )
    .join(",");
}

// 44. TẠO ĐIỀU KIỆN HÀNH LANG
function createAroundFilter(coordinates) {
  const coordinateString = createRouteCoordinateString(coordinates);

  // Bổ sung sai số để tránh bỏ sót địa điểm khi tuyến đường đã được đơn giản hóa.
  const searchRadius = MAX_ROUTE_DISTANCE + SEARCH_MARGIN;

  return `(around:${searchRadius},${coordinateString})`;
}

// 45. TẠO CÂU TRUY VẤN OVERPASS
function createOverpassQuery(categories, routeContext) {
  const tags = getSelectedCategoryTags(categories);

  if (tags.length === 0) {
    throw new Error("Không có danh mục tìm kiếm hợp lệ.");
  }

  const aroundFilter = createAroundFilter(routeContext.simplifiedCoordinates);

  const selectors = [];

  for (const [key, value] of tags) {
    // nwr tương đương với: node, way và relation.
    selectors.push(`nwr["${key}"="${value}"]${aroundFilter};`);
  }

  // Không giới hạn 150 phần tử chung cho tất cả danh mục.
  // Giới hạn kết quả sẽ được áp dụng sau khi lọc dữ liệu.
  return `
[out:json][timeout:${QUERY_TIMEOUT}];
(
  ${selectors.join("\n  ")}
);
out center tags;
`.trim();
}

// 46. THỐNG KÊ TUYẾN TÌM KIẾM
function logRouteSearchStats(routeContext) {
  const originalCount = routeContext.coordinates.length;

  const simplifiedCount = routeContext.simplifiedCoordinates.length;

  const reduction =
    originalCount > 0 ? (1 - simplifiedCount / originalCount) * 100 : 0;

  console.log("POCHIMAP - HÀNH LANG TÌM KIẾM");

  console.table({
    "Tọa độ tuyến ban đầu": originalCount,

    "Tọa độ gửi Overpass": simplifiedCount,

    "Tỷ lệ giảm tọa độ": `${reduction.toFixed(2)}%`,

    "Số đoạn đường": routeContext.segments.length,

    "Số ô lưới": routeContext.grid.size,

    "Đoạn dài kiểm tra riêng": routeContext.overflowSegments.length,

    "Bán kính truy vấn": `${MAX_ROUTE_DISTANCE + SEARCH_MARGIN} m`,

    "Khoảng cách lọc địa điểm": `${MAX_ROUTE_DISTANCE} m`,

    "Chiều dài tuyến ước tính": `${(routeContext.totalDistance / 1000).toFixed(2)} km`,
  });
}

// 47. CHUẨN HÓA VĂN BẢN
function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[.,;:()\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 48. LẤY TỌA ĐỘ ĐỊA ĐIỂM
function getPlaceCoordinates(element) {
  if (!element) {
    return null;
  }

  let coordinates;

  // Node có tọa độ trực tiếp.
  if (element.type === "node") {
    coordinates = {
      latitude: element.lat,

      longitude: element.lon,
    };
  } else {
    // Way và relation sử dụng tọa độ trung tâm.
    coordinates = {
      latitude: element.center?.lat,

      longitude: element.center?.lon,
    };
  }

  return isValidCoordinates(coordinates) ? coordinates : null;
}

// 49. NHẬN DIỆN TRẠM XE BUÝT
function isBusStop(tags) {
  if (!tags) {
    return false;
  }

  // Trạm xe buýt được khai báo trực tiếp trong OpenStreetMap.
  if (tags.highway === "bus_stop") {
    return true;
  }

  if (tags.public_transport !== "platform") {
    return false;
  }

  // Loại các sân ga được đánh dấu không phục vụ xe buýt.
  if (tags.bus === "no") {
    return false;
  }

  // Sân ga có phục vụ xe buýt.
  if (tags.bus === "yes" || tags.bus === "designated") {
    return true;
  }

  // Loại sân ga đường sắt, tàu điện và tàu điện ngầm.
  if (
    tags.railway === "platform" ||
    tags.railway === "station" ||
    tags.train === "yes" ||
    tags.tram === "yes" ||
    tags.subway === "yes" ||
    tags.light_rail === "yes" ||
    tags.ferry === "yes"
  ) {
    return false;
  }

  // Nhận diện thông qua tên nếu dữ liệu chưa đầy đủ.
  const name = normalizeText(
    [tags.name, tags["name:vi"], tags["name:en"], tags.description]
      .filter(Boolean)
      .join(" "),
  );

  return (
    name.includes("xe buyt") ||
    name.includes("bus stop") ||
    name.includes("bus station") ||
    name.includes("bus platform")
  );
}

// 50. XÁC ĐỊNH DANH MỤC
function getPlaceCategories(tags, selectedCategories) {
  const matchingCategories = getMatchingCategories(tags);

  return matchingCategories.filter((categoryId) => {
    if (!selectedCategories.has(categoryId)) {
      return false;
    }

    // Kiểm tra riêng danh mục trạm xe buýt.
    if (categoryId === "bus") {
      return isBusStop(tags);
    }

    return true;
  });
}

// 51. LẤY TÊN ĐỊA ĐIỂM
function getPlaceNames(tags, category) {
  const originalName =
    tags.name ||
    tags["name:vi"] ||
    tags["name:en"] ||
    tags.brand ||
    tags.official_name ||
    tags.short_name ||
    "";

  const name = String(originalName).trim();

  const hasName = name.length > 0;

  const categoryName = getCategoryName(category, "vi");

  const categoryNameEn = getCategoryName(category, "en");

  return {
    name: name || "Địa điểm chưa có tên",

    nameVi: tags["name:vi"] || name || `${categoryName} chưa có tên`,

    nameEn: tags["name:en"] || name || `Unnamed ${categoryNameEn}`,

    hasName,
  };
}

// 52. TẠO ĐỊA CHỈ ĐỊA ĐIỂM
function createPlaceAddress(tags) {
  // Ghép số nhà và tên đường.
  const streetAddress = [
    tags["addr:housenumber"],

    tags["addr:street"] || tags["addr:place"],
  ]
    .filter(Boolean)
    .join(" ");

  const addressParts = [
    streetAddress,

    tags["addr:quarter"],

    tags["addr:suburb"],

    tags["addr:district"],

    tags["addr:city"],

    tags["addr:province"],

    tags["addr:state"],
  ];

  const uniqueParts = [];

  const seen = new Set();

  for (const part of addressParts) {
    if (!part) {
      continue;
    }

    const value = String(part).trim();

    const key = normalizeText(value);

    if (!key || seen.has(key)) {
      continue;
    }

    seen.add(key);

    uniqueParts.push(value);
  }

  return uniqueParts.join(", ");
}

// 53. TẠO ID ĐỊA ĐIỂM
function createPlaceId(element) {
  if (element.id === null || element.id === undefined) {
    return null;
  }

  if (!["node", "way", "relation"].includes(element.type)) {
    return null;
  }

  // Giữ nguyên định dạng ID cũ để tương thích selectedPlaces.
  return `${element.type}-${element.id}`;
}

// 54. CHUYỂN ĐỔI DỮ LIỆU ĐỊA ĐIỂM
function convertOSMPlace(element, selectedCategories, routeContext) {
  const id = createPlaceId(element);

  if (!id) {
    return null;
  }

  const coordinates = getPlaceCoordinates(element);

  if (!coordinates) {
    return null;
  }

  const tags = element.tags || {};

  const categories = getPlaceCategories(
    tags,

    selectedCategories,
  );

  if (categories.length === 0) {
    return null;
  }

  // Kiểm tra địa điểm có nằm trong hành lang 300 mét không.
  const routePosition = findNearestRoutePosition(
    coordinates,

    routeContext,
  );

  if (!routePosition) {
    return null;
  }

  // Giữ danh mục chính để tương thích với giao diện hiện tại.
  const category = categories[0];

  const names = getPlaceNames(
    tags,

    category,
  );

  return {
    // Dữ liệu tương thích code cũ
    id,

    name: names.name,

    category,

    latitude: coordinates.latitude,

    longitude: coordinates.longitude,

    address: createPlaceAddress(tags),

    tags: {
      ...tags,
    },

    // Dữ liệu bổ sung
    nameVi: names.nameVi,

    nameEn: names.nameEn,

    hasName: names.hasName,

    categories,

    osmId: element.id,

    osmType: element.type,

    distanceToRoute: routePosition.distanceToRoute,

    distanceAlongRoute: routePosition.distanceAlongRoute,

    routeProgress: routePosition.routeProgress,

    segmentIndex: routePosition.segmentIndex,

    segmentRatio: routePosition.segmentRatio,

    // Tọa độ way và relation có thể chỉ là tâm khu vực.
    isEstimatedLocation: element.type !== "node",
  };
}

// 55. CHẤM ĐIỂM CHẤT LƯỢNG
function calculatePlaceQuality(place) {
  let score = 0;

  // Ưu tiên địa điểm có tên.
  if (place.hasName) {
    score += 100;
  }

  // Ưu tiên địa điểm có địa chỉ.
  if (place.address) {
    score += 30;
  }

  if (place.tags["addr:housenumber"]) {
    score += 10;
  }

  if (place.tags["addr:street"]) {
    score += 10;
  }

  // Ưu tiên tọa độ trực tiếp hơn tọa độ tâm khu vực.
  if (!place.isEstimatedLocation) {
    score += 5;
  }

  return score;
}

// 56. SO SÁNH CHẤT LƯỢNG ĐỊA ĐIỂM
function comparePlaceQuality(first, second) {
  const qualityDifference =
    calculatePlaceQuality(second) - calculatePlaceQuality(first);

  if (qualityDifference !== 0) {
    return qualityDifference;
  }

  const distanceDifference = first.distanceToRoute - second.distanceToRoute;

  if (distanceDifference !== 0) {
    return distanceDifference;
  }

  return first.id.localeCompare(second.id);
}

// 57. TẠO KHÓA NHẬN DIỆN TRÙNG
function getPlaceLocationKey(place) {
  // Không gộp hai địa điểm khác tên hoặc khác danh mục chỉ vì trùng tọa độ.
  const categoryKey = [...place.categories].sort().join(",");

  const nameKey = place.hasName ? normalizeText(place.name) : "";

  const addressKey = normalizeText(place.address);

  // Không gộp địa điểm không có cả tên lẫn địa chỉ.
  if (!nameKey && !addressKey) {
    return null;
  }

  return [
    categoryKey,

    nameKey,

    addressKey,

    place.latitude.toFixed(5),

    place.longitude.toFixed(5),
  ].join("|");
}

// 58. LOẠI BỎ ĐỊA ĐIỂM TRÙNG
function removeDuplicatePlaces(places) {
  // Sắp xếp trước để giữ lại địa điểm có dữ liệu tốt hơn.
  const sortedPlaces = [...places].sort(comparePlaceQuality);

  const uniquePlaces = [];

  const seenIds = new Set();

  const seenLocations = new Set();

  for (const place of sortedPlaces) {
    const locationKey = getPlaceLocationKey(place);

    if (seenIds.has(place.id)) {
      continue;
    }

    if (locationKey && seenLocations.has(locationKey)) {
      continue;
    }

    seenIds.add(place.id);

    if (locationKey) {
      seenLocations.add(locationKey);
    }

    uniquePlaces.push(place);
  }

  return uniquePlaces;
}

// 59. SO SÁNH KHOẢNG CÁCH
function comparePlaceDistance(first, second) {
  const distanceDifference = first.distanceToRoute - second.distanceToRoute;

  if (distanceDifference !== 0) {
    return distanceDifference;
  }

  return comparePlaceQuality(
    first,

    second,
  );
}

// 60. SẮP XẾP THEO HÀNH TRÌNH
function compareRoutePosition(first, second) {
  const positionDifference =
    first.distanceAlongRoute - second.distanceAlongRoute;

  if (positionDifference !== 0) {
    return positionDifference;
  }

  return comparePlaceDistance(
    first,

    second,
  );
}

// 61. PHÂN NHÓM ĐỊA ĐIỂM
function groupPlacesByCategory(places, selectedCategories) {
  const groups = new Map(
    selectedCategories.map((categoryId) => [categoryId, []]),
  );

  for (const place of places) {
    for (const categoryId of place.categories) {
      const group = groups.get(categoryId);

      if (group) {
        group.push(place);
      }
    }
  }

  return groups;
}

// 62. GIỚI HẠN KẾT QUẢ MỖI DANH MỤC
function limitPlacesByCategory(places, selectedCategories) {
  const groups = groupPlacesByCategory(
    places,

    selectedCategories,
  );

  const result = new Map();

  for (const group of groups.values()) {
    // Ưu tiên địa điểm gần tuyến đường trước khi giới hạn.
    group.sort(comparePlaceDistance);

    const limitedPlaces = group.slice(
      0,

      MAX_PLACES_PER_CATEGORY,
    );

    for (const place of limitedPlaces) {
      // Một địa điểm thuộc nhiều danh mục chỉ xuất hiện một lần trong kết quả.
      if (!result.has(place.id)) {
        result.set(
          place.id,

          place,
        );
      }
    }
  }

  return Array.from(result.values());
}

// 63. XỬ LÝ DỮ LIỆU OVERPASS
function processPlaceElements(
  elements,
  selectedCategories,
  routeContext,
  signal,
) {
  const places = [];

  const categorySet = new Set(selectedCategories);

  for (const element of elements) {
    throwIfAborted(signal);

    if (!element || typeof element !== "object") {
      continue;
    }

    const place = convertOSMPlace(
      element,

      categorySet,

      routeContext,
    );

    if (place) {
      places.push(place);
    }
  }

  return places;
}

// 64. HOÀN THIỆN KẾT QUẢ
function preparePlaceResults(places, selectedCategories) {
  const uniquePlaces = removeDuplicatePlaces(places);

  const limitedPlaces = limitPlacesByCategory(
    uniquePlaces,

    selectedCategories,
  );

  // Sắp xếp từ điểm xuất phát đến điểm kết thúc hành trình.
  limitedPlaces.sort(compareRoutePosition);

  return {
    results: limitedPlaces,

    uniqueCount: uniquePlaces.length,

    duplicateCount: places.length - uniquePlaces.length,

    removedByLimit: uniquePlaces.length - limitedPlaces.length,
  };
}

// 65. THỐNG KÊ THEO DANH MỤC
function createCategoryStats(places, selectedCategories) {
  const groups = groupPlacesByCategory(
    places,

    selectedCategories,
  );

  return selectedCategories.map((categoryId) => ({
    "Danh mục": getCategoryName(categoryId, "vi"),

    "Số địa điểm": groups.get(categoryId)?.length ?? 0,
  }));
}

// 66. THỐNG KÊ HIỆU SUẤT
function createPerformanceDetails() {
  return {
    routePreparationTime: 0,

    queryPreparationTime: 0,

    fetchTime: 0,

    processingTime: 0,

    resultTime: 0,

    totalExecutionTime: 0,
  };
}

// 67. HIỂN THỊ THỐNG KÊ TÌM KIẾM
function logPlaceSearchResults(
  elements,
  nearbyPlaces,
  preparedResults,
  selectedCategories,
  performanceDetails,
) {
  const results = preparedResults.results;

  console.log("POCHIMAP - KẾT QUẢ TÌM KIẾM ĐỊA ĐIỂM");

  console.table({
    "Dữ liệu OSM nhận được": elements.length,

    "Địa điểm hợp lệ gần tuyến": nearbyPlaces.length,

    "Địa điểm trùng đã loại": preparedResults.duplicateCount,

    "Địa điểm sau khi loại trùng": preparedResults.uniqueCount,

    "Địa điểm vượt giới hạn": preparedResults.removedByLimit,

    "Kết quả cuối cùng": results.length,

    "Số danh mục tìm kiếm": selectedCategories.length,
  });

  console.table(
    createCategoryStats(
      results,

      selectedCategories,
    ),
  );

  console.log("POCHIMAP - HIỆU SUẤT TÌM KIẾM");

  console.table({
    "Chuẩn bị tuyến đường": `${performanceDetails.routePreparationTime.toFixed(2)} ms`,

    "Tạo truy vấn": `${performanceDetails.queryPreparationTime.toFixed(2)} ms`,

    "Tải dữ liệu hoặc đọc cache": `${performanceDetails.fetchTime.toFixed(2)} ms`,

    "Xử lý địa điểm": `${performanceDetails.processingTime.toFixed(2)} ms`,

    "Lọc và sắp xếp": `${performanceDetails.resultTime.toFixed(2)} ms`,

    "Tổng thời gian": `${performanceDetails.totalExecutionTime.toFixed(2)} ms`,
  });
}

// 68. TÌM ĐỊA ĐIỂM DỌC TUYẾN ĐƯỜNG
export async function fetchPlacesByCategories(
  start,
  end,
  selectedCategories,
  signal,
  routeCoordinates,
) {
  const executionStartTime = performance.now();

  throwIfAborted(signal);

  // Kiểm tra dữ liệu đầu vào
  if (!isValidCoordinates(start) || !isValidCoordinates(end)) {
    return [];
  }

  const categories = normalizeSelectedCategories(selectedCategories).sort();

  if (categories.length === 0) {
    return [];
  }

  const performanceDetails = createPerformanceDetails();

  try {
    // Chuẩn bị tuyến đường
    const routeStartTime = performance.now();

    const routeContext = createRouteContext(routeCoordinates);

    performanceDetails.routePreparationTime =
      performance.now() - routeStartTime;

    throwIfAborted(signal);

    logRouteSearchStats(routeContext);

    // Tạo truy vấn Overpass
    const queryStartTime = performance.now();

    const query = createOverpassQuery(
      categories,

      routeContext,
    );

    performanceDetails.queryPreparationTime =
      performance.now() - queryStartTime;

    // Tải dữ liệu địa điểm
    const fetchStartTime = performance.now();

    const data = await getOverpassData(
      query,

      signal,
    );

    performanceDetails.fetchTime = performance.now() - fetchStartTime;

    throwIfAborted(signal);

    // Chuyển đổi và lọc địa điểm
    const processingStartTime = performance.now();

    const nearbyPlaces = processPlaceElements(
      data.elements,

      categories,

      routeContext,

      signal,
    );

    performanceDetails.processingTime = performance.now() - processingStartTime;

    throwIfAborted(signal);

    // Loại trùng và sắp xếp
    const resultStartTime = performance.now();

    const preparedResults = preparePlaceResults(
      nearbyPlaces,

      categories,
    );

    performanceDetails.resultTime = performance.now() - resultStartTime;

    performanceDetails.totalExecutionTime =
      performance.now() - executionStartTime;

    throwIfAborted(signal);

    // Thống kê kết quả
    logPlaceSearchResults(
      data.elements,

      nearbyPlaces,

      preparedResults,

      categories,

      performanceDetails,
    );

    return preparedResults.results;
  } catch (error) {
    if (error.name !== "AbortError") {
      console.error(
        "PochiMap - Lỗi tìm kiếm địa điểm:",

        error,
      );
    }

    throw error;
  }
}
