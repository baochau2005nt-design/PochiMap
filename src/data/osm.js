import { calculateRouteArea } from "./routeArea.js";
import {
  readPersistentOSMCache,
  savePersistentOSMCache,
  clearPersistentOSMCache,
  getPersistentOSMCacheStats,
} from "./osmCache.js";

// POCHIMAP - DỮ LIỆU OPENSTREETMAP
// 1. Cấu hình máy chủ Overpass
const OVERPASS_URLS = [
  "https://ovp.dresel.systems/api-as/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

const REQUEST_CONFIG = {
  road: {
    requestTimeout: 20000,
    totalTimeout: 60000,
    queryTimeout: 18,
  },

  bus: {
    requestTimeout: 35000,
    totalTimeout: 90000,
    queryTimeout: 30,
  },
};

const MIN_REQUEST_TIME = 2000;

const SERVER_COOLDOWN = 60 * 1000;
const OVERLOAD_COOLDOWN = 120 * 1000;

const lastSuccessfulUrls = new Map();

const serverStates = new Map(
  OVERPASS_URLS.map((url) => [
    url,
    {
      failures: {
        road: 0,
        bus: 0,
      },

      cooldownUntil: {
        road: 0,
        bus: 0,
      },

      globalCooldownUntil: 0,

      activeRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,

      lastSuccessAt: 0,
      lastFailureAt: 0,
      lastError: "",

      lastFailureByType: {
        road: 0,
        bus: 0,
      },

      responseTimes: {
        road: null,
        bus: null,
      },
    },
  ]),
);

// 2. Cấu hình bộ nhớ đệm
const DAY = 24 * 60 * 60 * 1000;

const CACHE_DURATION = DAY;
const BUS_CACHE_DURATION = DAY;

const STALE_CACHE_DURATION = 7 * DAY;

const MAX_CACHE_SIZE = 8;
const MAX_CACHE_ELEMENTS = 250000;

// Giới hạn thời gian chờ đọc IndexedDB
const PERSISTENT_READ_TIMEOUT = 1500;

const roadNetworkCache = new Map();
const busNetworkCache = new Map();

const pendingRequests = new Map();

const cacheVersions = {
  road: 0,
  bus: 0,
};

const persistentOperations = {
  road: Promise.resolve(),
  bus: Promise.resolve(),
};

// 3. Các loại đường được hỗ trợ
const ROAD_TYPES = [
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
  "road",
  "cycleway",
  "footway",
  "pedestrian",
  "path",
  "track",
  "steps",
  "busway",
  "bus_guideway",
];

const HIGHWAY_PATTERN = ROAD_TYPES.join("|");

// 4. Kiểm tra phạm vi tìm kiếm
function validateArea(area) {
  if (!area || typeof area !== "object") {
    throw new Error("Khu vực tìm kiếm không hợp lệ.");
  }

  const { south, west, north, east } = area;

  if (![south, west, north, east].every(Number.isFinite)) {
    throw new Error("Tọa độ khu vực không hợp lệ.");
  }

  if (
    south < -90 ||
    north > 90 ||
    west < -180 ||
    east > 180 ||
    south >= north ||
    west >= east
  ) {
    throw new Error("Phạm vi tìm kiếm không hợp lệ.");
  }
}

// 5. Các hàm hỗ trợ
function getDataName(type) {
  return type === "bus" ? "Xe buýt" : "Đường phố";
}

function getRequestConfig(type) {
  return REQUEST_CONFIG[type] || REQUEST_CONFIG.road;
}

function isOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function getCooldownUntil(state, type) {
  return Math.max(state.globalCooldownUntil, state.cooldownUntil[type]);
}

function isServerAvailable(url, type, now = Date.now()) {
  const state = serverStates.get(url);

  return Boolean(state && getCooldownUntil(state, type) <= now);
}

function hasAvailableServer(type) {
  const now = Date.now();

  return OVERPASS_URLS.some((url) => isServerAvailable(url, type, now));
}

// 6. Sắp xếp máy chủ theo mức độ phù hợp
function getServerList(type) {
  const now = Date.now();

  const preferredUrl = lastSuccessfulUrls.get(type);

  const defaultTime = getRequestConfig(type).requestTimeout / 2;

  return [...OVERPASS_URLS].sort((first, second) => {
    if (first === second) {
      return 0;
    }

    const firstState = serverStates.get(first);
    const secondState = serverStates.get(second);

    const firstCooling = getCooldownUntil(firstState, type) > now;

    const secondCooling = getCooldownUntil(secondState, type) > now;

    // Ưu tiên máy chủ không trong thời gian nghỉ

    if (firstCooling !== secondCooling) {
      return firstCooling ? 1 : -1;
    }

    // Ưu tiên máy chủ ít yêu cầu đang xử lý
    if (firstState.activeRequests !== secondState.activeRequests) {
      return firstState.activeRequests - secondState.activeRequests;
    }

    // Ưu tiên máy chủ ít lỗi
    if (firstState.failures[type] !== secondState.failures[type]) {
      return firstState.failures[type] - secondState.failures[type];
    }

    // So sánh thời gian phản hồi trung bình
    const firstTime = firstState.responseTimes[type] ?? defaultTime;

    const secondTime = secondState.responseTimes[type] ?? defaultTime;

    const firstScore = Math.floor(firstTime / 1000);
    const secondScore = Math.floor(secondTime / 1000);

    if (firstScore !== secondScore) {
      return firstScore - secondScore;
    }

    // Ưu tiên máy chủ thành công gần nhất
    if (first === preferredUrl) {
      return -1;
    }

    if (second === preferredUrl) {
      return 1;
    }

    return OVERPASS_URLS.indexOf(first) - OVERPASS_URLS.indexOf(second);
  });
}

// 7. Ghi nhận máy chủ thành công
function markServerSuccess(url, type, executionTime, requestStartedAt) {
  const state = serverStates.get(url);

  state.successfulRequests++;
  state.lastSuccessAt = Date.now();

  // Chỉ xóa lỗi của loại truy vấn tương ứng nếu không có lỗi mới phát sinh.
  if (state.lastFailureByType[type] <= requestStartedAt) {
    state.failures[type] = 0;
    state.cooldownUntil[type] = 0;
  }

  if (state.lastFailureAt <= requestStartedAt) {
    state.lastError = "";
  }

  // Không xóa thời gian nghỉ chung của máy chủ.
  if (Number.isFinite(executionTime)) {
    const previousTime = state.responseTimes[type];

    state.responseTimes[type] = Number.isFinite(previousTime)
      ? previousTime * 0.7 + executionTime * 0.3
      : executionTime;
  }

  lastSuccessfulUrls.set(type, url);
}

// 8. Ghi nhận máy chủ gặp lỗi
function markServerFailure(
  url,
  type,
  status = null,
  retryAfter = 0,
  message = "",
) {
  const state = serverStates.get(url);
  const now = Date.now();

  state.failures[type]++;
  state.failedRequests++;

  state.lastFailureAt = now;
  state.lastFailureByType[type] = now;
  state.lastError = message;

  const retryDelay = Number.isFinite(retryAfter) ? Math.max(0, retryAfter) : 0;

  // Lỗi quá tải hoặc không thể truy cập máy chủ
  const overloaded = [429, 502, 503, 504].includes(status);

  const accessDenied = status === 401 || status === 403;

  if (overloaded || accessDenied || retryDelay > 0) {
    const cooldown =
      overloaded || accessDenied ? OVERLOAD_COOLDOWN : SERVER_COOLDOWN;

    state.globalCooldownUntil = Math.max(
      state.globalCooldownUntil,
      now + Math.max(cooldown, retryDelay),
    );

    return;
  }

  // Timeout hoặc lỗi dữ liệu chỉ ảnh hưởng đến loại truy vấn đang thực hiện.
  state.cooldownUntil[type] = Math.max(
    state.cooldownUntil[type],
    now + SERVER_COOLDOWN,
  );
}

// 9. Xử lý Retry-After
function getRetryAfter(response) {
  const value = response.headers.get("Retry-After");

  if (!value) {
    return 0;
  }

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const retryDate = Date.parse(value);

  if (Number.isFinite(retryDate)) {
    return Math.max(0, retryDate - Date.now());
  }

  return 0;
}

// 10. Thời gian máy chủ khả dụng trở lại
function getNextAvailableTime(type) {
  const now = Date.now();

  return Math.min(
    ...OVERPASS_URLS.map((url) => {
      const state = serverStates.get(url);

      return Math.max(0, getCooldownUntil(state, type) - now);
    }),
  );
}

// 11. Kiểm tra dữ liệu Overpass
function parseOverpassResponse(responseText) {
  let data;

  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error("Máy chủ không trả về JSON hợp lệ.");
  }

  if (!data || typeof data !== "object") {
    throw new Error("Cấu trúc dữ liệu OpenStreetMap không hợp lệ.");
  }

  // Không sử dụng dữ liệu truy vấn chưa hoàn thành.
  if (data.remark) {
    throw new Error(String(data.remark));
  }

  if (!Array.isArray(data.elements)) {
    throw new Error("Dữ liệu OpenStreetMap thiếu danh sách elements.");
  }

  return data.elements;
}

// 12. Điều chỉnh timeout của truy vấn
function adjustQueryTimeout(query, timeout, type) {
  const config = getRequestConfig(type);

  const availableSeconds = Math.max(1, Math.floor(timeout / 1000) - 1);

  const queryTimeout = Math.min(config.queryTimeout, availableSeconds);

  return query.replace(/\[timeout:\d+\]/, `[timeout:${queryTimeout}]`);
}

// 13. Gửi yêu cầu đến máy chủ
async function requestServer(url, query, timeout, type) {
  const controller = new AbortController();

  const state = serverStates.get(url);

  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);

  state.activeRequests++;

  try {
    const adjustedQuery = adjustQueryTimeout(query, timeout, type);

    const response = await fetch(url, {
      method: "POST",

      headers: {
        "Content-Type": "application/x-www-form-urlencoded",

        Accept: "application/json",
      },

      body: new URLSearchParams({
        data: adjustedQuery,
      }),

      signal: controller.signal,
    });

    if (!response.ok) {
      const error = new Error(`Máy chủ trả về HTTP ${response.status}`);

      error.status = response.status;
      error.retryAfter = getRetryAfter(response);

      throw error;
    }

    const responseText = await response.text();

    return parseOverpassResponse(responseText);
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error("Máy chủ phản hồi quá lâu.");

      timeoutError.name = "AbortError";
      timeoutError.code = "REQUEST_TIMEOUT";

      throw timeoutError;
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);

    state.activeRequests = Math.max(0, state.activeRequests - 1);
  }
}

// 14. Tạo thông báo lỗi Overpass
function createOverpassError(type, errors, reason, executionTime) {
  const dataName = getDataName(type);

  const retryAfterSeconds = Math.ceil(getNextAvailableTime(type) / 1000);

  let message = `Không thể tải dữ liệu OpenStreetMap (${dataName}).`;

  switch (reason) {
    case "timeout":
      message += " Đã hết thời gian tải dữ liệu.";
      break;

    case "cooldown":
      message += " Các máy chủ đang trong thời gian tạm nghỉ.";
      break;

    case "offline":
      message += " Không có kết nối mạng.";
      break;

    default:
      message += " Máy chủ hiện không thể cung cấp dữ liệu.";
  }

  if (retryAfterSeconds > 0 && reason !== "offline") {
    message += ` Có thể thử lại sau ${retryAfterSeconds} giây.`;
  }

  const error = new Error(message);

  error.name = "OverpassError";

  error.code =
    reason === "timeout"
      ? "OVERPASS_TIMEOUT"
      : reason === "cooldown"
        ? "OVERPASS_COOLDOWN"
        : "OVERPASS_UNAVAILABLE";

  error.dataType = type;
  error.reason = reason;

  // Giữ thông tin chi tiết để kiểm tra trong Console.
  error.details = errors;

  error.executionTime = executionTime;

  error.retryAfterSeconds = reason === "offline" ? 0 : retryAfterSeconds;

  error.retryAt =
    error.retryAfterSeconds > 0
      ? Date.now() + error.retryAfterSeconds * 1000
      : null;

  return error;
}

// 15. Tính thời gian chờ cho từng máy chủ
function calculateRequestTimeout(type, remainingTime, availableServerCount) {
  const config = getRequestConfig(type);

  const serverCount = Math.max(1, availableServerCount);

  const allocatedTime = remainingTime / serverCount;

  return Math.min(
    config.requestTimeout,
    remainingTime,
    Math.max(MIN_REQUEST_TIME, allocatedTime),
  );
}

// 16. Gửi truy vấn Overpass
async function requestOverpass(query, type) {
  const dataName = getDataName(type);
  const config = getRequestConfig(type);

  const startTime = performance.now();

  const deadline = startTime + config.totalTimeout;

  const attemptedUrls = new Set();
  const errors = [];

  let reason = "unavailable";

  while (attemptedUrls.size < OVERPASS_URLS.length) {
    // Dừng gửi yêu cầu khi mất kết nối mạng.
    if (isOffline()) {
      reason = "offline";
      break;
    }

    const remainingTime = deadline - performance.now();

    if (remainingTime < MIN_REQUEST_TIME) {
      reason = "timeout";
      break;
    }

    const now = Date.now();

    const availableServers = getServerList(type).filter((url) => {
      return !attemptedUrls.has(url) && isServerAvailable(url, type, now);
    });

    if (availableServers.length === 0) {
      reason = hasAvailableServer(type) ? "unavailable" : "cooldown";

      break;
    }

    const url = availableServers[0];

    attemptedUrls.add(url);

    const requestTimeout = calculateRequestTimeout(
      type,
      remainingTime,
      availableServers.length,
    );

    const requestStart = performance.now();
    const requestStartedAt = Date.now();

    try {
      console.log(
        `[${dataName}] Đang kết nối:`,
        url,
        `(${(requestTimeout / 1000).toFixed(1)} giây)`,
      );

      const elements = await requestServer(url, query, requestTimeout, type);

      const executionTime = performance.now() - requestStart;

      markServerSuccess(url, type, executionTime, requestStartedAt);

      // Ghi nhận thông tin phục vụ đánh giá hiệu suất.
      console.table({
        "Loại dữ liệu": dataName,

        "Máy chủ": url,

        "Số phần tử OSM": elements.length,

        "Số máy chủ đã thử": attemptedUrls.size,

        "Thời gian máy chủ": `${executionTime.toFixed(2)} ms`,

        "Tổng thời gian tải": `${(performance.now() - startTime).toFixed(2)} ms`,
      });

      return elements;
    } catch (error) {
      const isTimeout =
        error.name === "AbortError" || error.code === "REQUEST_TIMEOUT";

      const message = isTimeout
        ? "Máy chủ phản hồi quá lâu."
        : error.message || "Lỗi kết nối máy chủ.";

      // Không phạt máy chủ nếu mất mạng.
      const offline = isOffline();

      // Không phạt máy chủ nếu thời gian chờ bị rút ngắn đáng kể bởi ngân sách chung.
      const limitedByDeadline =
        isTimeout && requestTimeout < config.requestTimeout * 0.8;

      if (!offline && !limitedByDeadline) {
        markServerFailure(url, type, error.status, error.retryAfter, message);
      }

      errors.push({
        url,
        message,

        status: error.status ?? null,

        timeout: isTimeout,

        executionTime: Number((performance.now() - requestStart).toFixed(2)),
      });

      console.warn(`[${dataName}] Máy chủ gặp lỗi:`, url, message);

      if (offline) {
        reason = "offline";
        break;
      }

      if (performance.now() >= deadline) {
        reason = "timeout";
        break;
      }

      // Tự động chuyển sang máy chủ tiếp theo.
    }
  }

  // 17. Xác định nguyên nhân tải dữ liệu thất bại
  if (isOffline()) {
    reason = "offline";
  } else if (deadline - performance.now() < MIN_REQUEST_TIME) {
    reason = "timeout";
  } else if (errors.length > 0 && errors.every((error) => error.timeout)) {
    reason = "timeout";
  } else if (!hasAvailableServer(type)) {
    reason = "cooldown";
  }

  const executionTime = performance.now() - startTime;

  const error = createOverpassError(type, errors, reason, executionTime);

  console.warn(
    `[${dataName}] Không thể tải dữ liệu sau ` +
      `${executionTime.toFixed(2)} ms.`,
    error.details,
  );

  throw error;
}

// 18. Các hàm hỗ trợ cache
function createCacheKey(area) {
  return [area.south, area.west, area.north, area.east].join(",");
}

function isAreaInside(newArea, oldArea) {
  return (
    newArea.south >= oldArea.south &&
    newArea.west >= oldArea.west &&
    newArea.north <= oldArea.north &&
    newArea.east <= oldArea.east
  );
}

function getAreaSize(area) {
  return (area.north - area.south) * (area.east - area.west);
}

function removeExpiredCache(cache) {
  const now = Date.now();

  for (const [key, data] of cache) {
    if (now >= data.staleUntil) {
      cache.delete(key);
    }
  }
}

// 19. Tìm dữ liệu phù hợp trong RAM
function findCachedArea(cache, area, allowStale = false) {
  removeExpiredCache(cache);

  const now = Date.now();

  let bestKey = null;
  let bestData = null;

  for (const [key, data] of cache) {
    if (!isAreaInside(area, data.area)) {
      continue;
    }

    const isStale = now >= data.expiry;

    if (isStale && !allowStale) {
      continue;
    }

    if (!bestData) {
      bestKey = key;
      bestData = data;
      continue;
    }

    const bestIsStale = now >= bestData.expiry;

    // Ưu tiên dữ liệu còn hạn.
    if (isStale !== bestIsStale) {
      if (!isStale) {
        bestKey = key;
        bestData = data;
      }

      continue;
    }

    // Nếu đều hết hạn, ưu tiên dữ liệu mới hơn.
    if (isStale && data.createdAt !== bestData.createdAt) {
      if (data.createdAt > bestData.createdAt) {
        bestKey = key;
        bestData = data;
      }

      continue;
    }

    // Ưu tiên khu vực nhỏ nhất vẫn bao phủ hành trình.
    const currentSize = getAreaSize(data.area);
    const bestSize = getAreaSize(bestData.area);

    if (
      currentSize < bestSize ||
      (currentSize === bestSize && data.createdAt > bestData.createdAt)
    ) {
      bestKey = key;
      bestData = data;
    }
  }

  if (!bestData) {
    return null;
  }

  // Đưa dữ liệu vừa sử dụng về cuối cache.
  cache.delete(bestKey);
  cache.set(bestKey, bestData);

  return {
    area: bestData.area,
    elements: bestData.elements,
    createdAt: bestData.createdAt,

    isStale: now >= bestData.expiry,

    age: now - bestData.createdAt,
  };
}

// 20. Giới hạn dung lượng cache RAM
function getCacheElementCount(cache) {
  let total = 0;

  for (const data of cache.values()) {
    total += data.elements.length;
  }

  return total;
}

function limitCacheSize(cache) {
  let totalElements = getCacheElementCount(cache);

  while (cache.size > MAX_CACHE_SIZE || totalElements > MAX_CACHE_ELEMENTS) {
    const oldestKey = cache.keys().next().value;

    const oldestData = cache.get(oldestKey);

    if (!oldestData) {
      break;
    }

    totalElements -= oldestData.elements.length;

    cache.delete(oldestKey);
  }
}

// 21. Lưu dữ liệu vào RAM
function saveCache(
  cache,
  cacheKey,
  area,
  elements,
  duration,
  createdAt = Date.now(),
) {
  if (
    !Array.isArray(elements) ||
    elements.length === 0 ||
    elements.length > MAX_CACHE_ELEMENTS ||
    !Number.isFinite(createdAt) ||
    createdAt > Date.now()
  ) {
    return;
  }

  removeExpiredCache(cache);

  // Không gia hạn dữ liệu cũ khi chuyển từ IndexedDB.
  if (Date.now() >= createdAt + STALE_CACHE_DURATION) {
    return;
  }

  const existing = cache.get(cacheKey);

  if (existing && existing.createdAt > createdAt) {
    return;
  }

  cache.delete(cacheKey);

  cache.set(cacheKey, {
    area: { ...area },
    elements,
    createdAt,

    expiry: createdAt + duration,

    staleUntil: createdAt + STALE_CACHE_DURATION,
  });

  limitCacheSize(cache);
}

// 22. Giới hạn thời gian chờ thao tác cache
async function withCacheTimeout(promise, timeout = PERSISTENT_READ_TIMEOUT) {
  let timeoutId = null;

  try {
    return await Promise.race([
      promise,

      new Promise((resolve) => {
        timeoutId = setTimeout(() => {
          resolve(null);
        }, timeout);
      }),
    ]);
  } finally {
    clearTimeout(timeoutId);
  }
}

// 23. Điều phối thao tác IndexedDB
function queuePersistentOperation(type, action) {
  const operation = persistentOperations[type].catch(() => {}).then(action);

  persistentOperations[type] = operation.catch((error) => {
    console.warn("PochiMap - Lỗi thao tác IndexedDB:", error);
  });

  return operation;
}

// 24. Đọc dữ liệu từ IndexedDB
async function readPersistentCache(
  type,
  area,
  cache,
  duration,
  version,
  allowStale = false,
) {
  try {
    const entry = await withCacheTimeout(
      (async () => {
        await persistentOperations[type];

        if (cacheVersions[type] !== version) {
          return null;
        }

        return readPersistentOSMCache(type, area, allowStale);
      })(),
    );

    if (!entry || cacheVersions[type] !== version) {
      return null;
    }

    if (
      !entry.area ||
      !Array.isArray(entry.elements) ||
      entry.elements.length === 0 ||
      !Number.isFinite(entry.createdAt)
    ) {
      return null;
    }

    validateArea(entry.area);

    if (!isAreaInside(area, entry.area)) {
      return null;
    }

    const age = Date.now() - entry.createdAt;

    if (
      age < 0 ||
      age >= STALE_CACHE_DURATION ||
      (!allowStale && age >= duration)
    ) {
      return null;
    }

    // Chuyển dữ liệu hợp lệ vào RAM.
    saveCache(
      cache,
      createCacheKey(entry.area),
      entry.area,
      entry.elements,
      duration,
      entry.createdAt,
    );

    return {
      area: entry.area,
      elements: entry.elements,
      createdAt: entry.createdAt,

      isStale: age >= duration,

      age,
    };
  } catch (error) {
    console.warn("PochiMap - Không thể đọc IndexedDB:", error);

    return null;
  }
}

// 25. Lưu dữ liệu vào IndexedDB
function savePersistentCache(type, area, elements, createdAt, version) {
  if (
    !Array.isArray(elements) ||
    elements.length === 0 ||
    elements.length > MAX_CACHE_ELEMENTS
  ) {
    return;
  }

  // Không bắt quá trình tìm đường chờ ghi cache.
  queuePersistentOperation(type, async () => {
    if (cacheVersions[type] !== version) {
      return false;
    }

    return savePersistentOSMCache(type, area, elements, createdAt);
  }).catch((error) => {
    console.warn("PochiMap - Không thể lưu IndexedDB:", error);
  });
}

// 26. Chọn dữ liệu cache phù hợp hơn
function chooseCachedData(first, second) {
  if (!first) {
    return second;
  }

  if (!second) {
    return first;
  }

  // Luôn ưu tiên dữ liệu còn hạn.
  if (first.isStale !== second.isStale) {
    return first.isStale ? second : first;
  }

  // Với dữ liệu cũ, ưu tiên bản mới hơn.
  if (first.isStale && first.createdAt !== second.createdAt) {
    return first.createdAt > second.createdAt ? first : second;
  }

  const firstSize = getAreaSize(first.area);
  const secondSize = getAreaSize(second.area);

  if (firstSize !== secondSize) {
    return firstSize < secondSize ? first : second;
  }

  return first.createdAt >= second.createdAt ? first : second;
}

// 27. Kiểm tra lại tuổi dữ liệu
function refreshCacheAge(data, duration) {
  if (!data) {
    return null;
  }

  const age = Date.now() - data.createdAt;

  if (age < 0 || age >= STALE_CACHE_DURATION) {
    return null;
  }

  return {
    ...data,
    age,
    isStale: age >= duration,
  };
}

// 28. Sử dụng dữ liệu dự phòng
function useFallbackCache(
  type,
  cache,
  area,
  duration,
  version,
  persistentData = null,
) {
  if (cacheVersions[type] !== version) {
    return null;
  }

  const memoryData = findCachedArea(cache, area, true);

  const validPersistentData = refreshCacheAge(persistentData, duration);

  const cachedData = chooseCachedData(memoryData, validPersistentData);

  if (!cachedData) {
    return null;
  }

  const dataName = getDataName(type);

  if (cachedData.isStale) {
    console.warn(
      `[${dataName}] Sử dụng dữ liệu dự phòng.`,
      `Tuổi dữ liệu: ${(cachedData.age / 60000).toFixed(2)} phút.`,
    );
  } else {
    console.log(`[${dataName}] Tái sử dụng dữ liệu còn hạn.`);
  }

  return cachedData.elements;
}

// 29. Tìm yêu cầu đang thực hiện
function findPendingRequest(type, area) {
  let bestRequest = null;

  for (const request of pendingRequests.values()) {
    if (request.type !== type || request.version !== cacheVersions[type]) {
      continue;
    }

    if (!isAreaInside(area, request.area)) {
      continue;
    }

    if (
      !bestRequest ||
      getAreaSize(request.area) < getAreaSize(bestRequest.area)
    ) {
      bestRequest = request;
    }
  }

  return bestRequest;
}

// 30. Tải dữ liệu có sử dụng cache
async function fetchCachedData(type, area, query, cache, duration) {
  validateArea(area);

  const dataName = getDataName(type);

  const cacheKey = createCacheKey(area);

  const version = cacheVersions[type];

  const requestKey = `${type}:${version}:${cacheKey}`;

  // Bước 1: Kiểm tra RAM.
  const cachedData = findCachedArea(cache, area);

  if (cachedData) {
    console.log(`[${dataName}] Tái sử dụng cache RAM.`);

    return cachedData.elements;
  }

  // Bước 2: Tái sử dụng yêu cầu đang tải.
  const pendingRequest = findPendingRequest(type, area);

  if (pendingRequest) {
    console.log(`[${dataName}] Dùng chung yêu cầu đang tải.`);

    try {
      return await pendingRequest.promise;
    } catch (error) {
      if (
        createCacheKey(pendingRequest.area) === cacheKey ||
        cacheVersions[type] !== version
      ) {
        throw error;
      }

      // Khu vực nhỏ hơn có thể thử tải riêng.
    }
  }

  // Kiểm tra lại phiên bản cache.
  if (cacheVersions[type] !== version) {
    return fetchCachedData(type, area, query, cache, duration);
  }

  // Kiểm tra RAM sau khi chờ yêu cầu khác.
  const latestCache = findCachedArea(cache, area);

  if (latestCache) {
    return latestCache.elements;
  }

  if (pendingRequests.has(requestKey)) {
    return pendingRequests.get(requestKey).promise;
  }

  // Đăng ký toàn bộ quá trình tải dữ liệu.
  const requestPromise = Promise.resolve()
    .then(async () => {
      // Bước 3: Đọc IndexedDB một lần.
      // Cho phép lấy dữ liệu cũ để dự phòng.
      const persistentData = await readPersistentCache(
        type,
        area,
        cache,
        duration,
        version,
        true,
      );

      if (persistentData && !persistentData.isStale) {
        console.log(`[${dataName}] Tái sử dụng cache IndexedDB.`);

        return persistentData.elements;
      }

      // Bước 4: Kiểm tra kết nối và máy chủ.
      const offline = isOffline();

      const serverAvailable = hasAvailableServer(type);

      if (offline || !serverAvailable) {
        const fallbackElements = useFallbackCache(
          type,
          cache,
          area,
          duration,
          version,
          persistentData,
        );

        if (fallbackElements !== null) {
          return fallbackElements;
        }

        throw createOverpassError(
          type,
          [],
          offline ? "offline" : "cooldown",
          0,
        );
      }

      // Bước 5: Tải dữ liệu mới từ Overpass.
      try {
        const elements = await requestOverpass(query, type);

        const createdAt = Date.now();

        // Không lưu lại cache đã bị xóa trong thời gian tải dữ liệu.
        if (cacheVersions[type] === version) {
          saveCache(cache, cacheKey, area, elements, duration, createdAt);

          savePersistentCache(type, area, elements, createdAt, version);
        }

        return elements;
      } catch (error) {
        if (cacheVersions[type] !== version) {
          throw error;
        }

        // Bước 6: Sử dụng dữ liệu dự phòng mà không phải đọc lại IndexedDB.
        const fallbackElements = useFallbackCache(
          type,
          cache,
          area,
          duration,
          version,
          persistentData,
        );

        if (fallbackElements !== null) {
          return fallbackElements;
        }

        throw error;
      }
    })
    .finally(() => {
      pendingRequests.delete(requestKey);
    });

  pendingRequests.set(requestKey, {
    type,
    version,
    area: { ...area },
    promise: requestPromise,
  });

  return requestPromise;
}

// 31. Tạo truy vấn mạng lưới đường phố
function createRoadQuery(area) {
  const { south, west, north, east } = area;

  return `
    [out:json][timeout:${REQUEST_CONFIG.road.queryTimeout}];

    way
      ["highway"~"^(${HIGHWAY_PATTERN})$"]
      (${south},${west},${north},${east})
      ->.roads;

    .roads out body qt;

    node(w.roads);

    out skel qt;
  `;
}

// 32. Tải dữ liệu đường phố
export async function fetchRoadNetwork(south, west, north, east) {
  const area = {
    south,
    west,
    north,
    east,
  };

  validateArea(area);

  // Ước tính kích thước khu vực tải dữ liệu.
  const middleLatitude = ((south + north) / 2) * (Math.PI / 180);

  const heightKm = (north - south) * 111.195;

  const widthKm = (east - west) * 111.195 * Math.cos(middleLatitude);

  const areaKm2 = widthKm * heightKm;

  console.log(
    `[Đường phố] Phạm vi: ${widthKm.toFixed(2)} × ${heightKm.toFixed(2)} km`,
  );

  console.log(`[Đường phố] Diện tích truy vấn: ${areaKm2.toFixed(2)} km²`);

  return fetchCachedData(
    "road",
    area,
    createRoadQuery(area),
    roadNetworkCache,
    CACHE_DURATION,
  );
}

// 33. Tải đường phố theo hành trình
export async function fetchRouteRoadNetwork(
  start,
  end,
  intermediateStops = [],
  options = {},
) {
  // Sử dụng phạm vi được cung cấp hoặc tự tính phạm vi.
  const area =
    options.area ?? calculateRouteArea(start, end, intermediateStops);

  return fetchRoadNetwork(area.south, area.west, area.north, area.east);
}

// 34. Tạo truy vấn mạng lưới xe buýt
function createBusQuery(area) {
  const { south, west, north, east } = area;

  return `
    [out:json][timeout:${REQUEST_CONFIG.bus.queryTimeout}];

    relation
      ["type"="route"]
      ["route"="bus"]
      (${south},${west},${north},${east})
      ->.busRoutes;

    .busRoutes out body qt;

    way(r.busRoutes)->.busWays;

    node(r.busRoutes)->.busNodes;

    .busWays out body qt;

    .busNodes out body qt;

    node(w.busWays)->.geometryNodes;

    (
      .geometryNodes;
      - .busNodes;
    );

    out skel qt;
  `;
}

// 35. Tải dữ liệu xe buýt
export async function fetchBusNetwork(south, west, north, east) {
  const area = {
    south,
    west,
    north,
    east,
  };

  validateArea(area);

  return fetchCachedData(
    "bus",
    area,
    createBusQuery(area),
    busNetworkCache,
    BUS_CACHE_DURATION,
  );
}

// 36. Tải xe buýt theo hành trình
export async function fetchRouteBusNetwork(start, end, intermediateStops = []) {
  const area = calculateRouteArea(start, end, intermediateStops);

  return fetchBusNetwork(area.south, area.west, area.north, area.east);
}

// 37. Thống kê bộ nhớ đệm RAM
function getCacheDetails(cache) {
  removeExpiredCache(cache);

  const now = Date.now();

  let freshAreas = 0;
  let staleAreas = 0;
  let elements = 0;

  for (const data of cache.values()) {
    elements += data.elements.length;

    if (now < data.expiry) {
      freshAreas++;
    } else {
      staleAreas++;
    }
  }

  return {
    areas: cache.size,
    elements,
    freshAreas,
    staleAreas,
  };
}

export function getOSMCacheStats() {
  return {
    road: getCacheDetails(roadNetworkCache),

    bus: getCacheDetails(busNetworkCache),

    pendingRequests: pendingRequests.size,
  };
}

// 38. Thống kê toàn bộ bộ nhớ đệm
export async function getAllOSMCacheStats() {
  let persistent = null;

  try {
    persistent = await withCacheTimeout(
      (async () => {
        await Promise.all([
          persistentOperations.road,
          persistentOperations.bus,
        ]);

        return getPersistentOSMCacheStats();
      })(),
    );
  } catch (error) {
    console.warn("PochiMap - Không thể thống kê IndexedDB:", error);
  }

  return {
    memory: getOSMCacheStats(),
    persistent,
  };
}

// 39. Thống kê máy chủ Overpass
function formatResponseTime(value) {
  return Number.isFinite(value) ? Number(value.toFixed(2)) : null;
}

export function getOverpassServerStats() {
  const now = Date.now();

  return OVERPASS_URLS.map((url) => {
    const state = serverStates.get(url);

    const roadCooldown = Math.max(0, getCooldownUntil(state, "road") - now);

    const busCooldown = Math.max(0, getCooldownUntil(state, "bus") - now);

    const globalCooldown = Math.max(0, state.globalCooldownUntil - now);

    let status = "available";

    if (roadCooldown > 0 && busCooldown > 0) {
      status = "cooldown";
    } else if (roadCooldown > 0 || busCooldown > 0) {
      status = "partial";
    }

    return {
      url,

      failures: state.failures.road + state.failures.bus,

      roadFailures: state.failures.road,

      busFailures: state.failures.bus,

      activeRequests: state.activeRequests,

      status,

      cooldownSeconds: Math.ceil(Math.min(roadCooldown, busCooldown) / 1000),

      roadStatus: roadCooldown > 0 ? "cooldown" : "available",

      busStatus: busCooldown > 0 ? "cooldown" : "available",

      roadCooldownSeconds: Math.ceil(roadCooldown / 1000),

      busCooldownSeconds: Math.ceil(busCooldown / 1000),

      globalCooldownSeconds: Math.ceil(globalCooldown / 1000),

      successfulRequests: state.successfulRequests,

      failedRequests: state.failedRequests,

      averageRoadResponseTime: formatResponseTime(state.responseTimes.road),

      averageBusResponseTime: formatResponseTime(state.responseTimes.bus),

      lastSuccessAt: state.lastSuccessAt,

      lastFailureAt: state.lastFailureAt,

      lastError: state.lastError,
    };
  });
}

// 40. Xóa bộ nhớ đệm đường phố
export function clearRoadNetworkCache() {
  roadNetworkCache.clear();

  cacheVersions.road++;

  return queuePersistentOperation("road", () =>
    clearPersistentOSMCache("road"),
  );
}

// 41. Xóa bộ nhớ đệm xe buýt
export function clearBusNetworkCache() {
  busNetworkCache.clear();

  cacheVersions.bus++;

  return queuePersistentOperation("bus", () => clearPersistentOSMCache("bus"));
}

// 42. Xóa toàn bộ bộ nhớ đệm OSM

export async function clearOSMCache() {
  const results = await Promise.all([
    clearRoadNetworkCache(),
    clearBusNetworkCache(),
  ]);

  return results.every((result) => result === true);
}

// TÌM KIẾM DỮ LIỆU ĐỊA CHỈ
export async function fetchAddressData(south, west, north, east) {
  const area = {
    south,
    west,
    north,
    east,
  };

  validateArea(area);

  // Giới hạn phạm vi tìm kiếm địa chỉ.
  const heightKm = (north - south) * 111.195;

  const middleLatitude = ((south + north) / 2) * (Math.PI / 180);

  const widthKm = (east - west) * 111.195 * Math.cos(middleLatitude);

  if (heightKm > 2 || widthKm > 2) {
    throw new Error("Phạm vi tìm kiếm địa chỉ quá lớn.");
  }

  // Truy vấn các đối tượng có số nhà.
  const query = `
    [out:json][timeout:15];

    (
      node["addr:housenumber"]["addr:street"]
        (${south},${west},${north},${east});

      way["addr:housenumber"]["addr:street"]
        (${south},${west},${north},${east});

      relation["addr:housenumber"]["addr:street"]
        (${south},${west},${north},${east});
    );

    out center qt;
  `;

  return requestOverpass(query, "road");
}
