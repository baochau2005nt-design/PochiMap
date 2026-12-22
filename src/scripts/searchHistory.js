// POCHIMAP - LỊCH SỬ TÌM KIẾM
// 1. CẤU HÌNH
const STORAGE_KEY = "pochiSearchHistory";

const MAX_HISTORY = 5;

const MAX_ADDRESS_LENGTH = 500;

const HISTORY_CHANGE_EVENT = "pochimap:historychange";

// Các nguồn địa chỉ được phép lưu.
const allowedSources = new Set([
  "manual",
  "suggestion",
  "history",
  "legacy",
  "account",
]);

// Các nguồn vị trí không được lưu tự động vào lịch sử.
const privateSources = new Set([
  "gps",
  "geolocation",
  "current-location",
  "navigation",
  "reroute",
  "home",
  "school",
  "saved-home",
  "saved-school",
]);

// 2. NỘI DUNG NGÔN NGỮ
const historyTexts = {
  vi: {
    title: "Lịch sử tìm kiếm",

    empty: "Chưa có lịch sử tìm kiếm.",

    clear: "Xóa tất cả",

    removed: "Đã xóa địa điểm khỏi lịch sử.",

    removeFailed: "Không thể xóa địa điểm.",

    cleared: "Đã xóa lịch sử tìm kiếm.",

    clearFailed: "Không thể xóa lịch sử.",

    saveFailed: "Không thể lưu lịch sử.",

    clearConfirm: "Bạn có muốn xóa toàn bộ lịch sử tìm kiếm không?",

    remove: "Xóa khỏi lịch sử",

    select: "Chọn địa chỉ",

    storageError: "Không thể truy cập bộ nhớ trình duyệt.",
  },

  en: {
    title: "Search history",

    empty: "No search history yet.",

    clear: "Clear all",

    removed: "Place removed from history.",

    removeFailed: "Unable to remove the place.",

    cleared: "Search history cleared.",

    clearFailed: "Unable to clear search history.",

    saveFailed: "Unable to save search history.",

    clearConfirm: "Do you want to clear all search history?",

    remove: "Remove from history",

    select: "Select address",

    storageError: "Unable to access browser storage.",
  },
};

// 3. LẤY NGÔN NGỮ HIỆN TẠI
function getCurrentLanguage() {
  return document.documentElement.lang === "en" ? "en" : "vi";
}

function getTexts(language = getCurrentLanguage()) {
  return historyTexts[language] || historyTexts.vi;
}

// 4. CHUẨN HÓA VĂN BẢN
function cleanAddress(address) {
  if (typeof address !== "string") {
    return "";
  }

  return address
    .normalize("NFC")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, MAX_ADDRESS_LENGTH);
}

// 5. CHUẨN HÓA ĐỊA CHỈ
function normalizeAddress(address) {
  return cleanAddress(address).toLowerCase();
}

// 6. CHUẨN HÓA TỪ KHÓA
function normalizeKeyword(text) {
  return normalizeAddress(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[.,;:()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// 7. KIỂM TRA TỌA ĐỘ
function isValidCoordinates(point) {
  return Boolean(
    point &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180,
  );
}

// 8. CHUẨN HÓA TỌA ĐỘ
function normalizeCoordinates(point) {
  if (!isValidCoordinates(point)) {
    return {
      latitude: null,

      longitude: null,
    };
  }

  return {
    latitude: point.latitude,

    longitude: point.longitude,
  };
}

// 9. CHUẨN HÓA NGUỒN ĐỊA CHỈ
function normalizeSource(source, fallback = "manual") {
  if (typeof source !== "string") {
    return fallback;
  }

  return source.trim().toLowerCase();
}

// 10. KIỂM TRA ĐỊA CHỈ VỊ TRÍ GPS
function isCurrentLocationAddress(address) {
  const keyword = normalizeKeyword(address);

  const locationNames = [
    "vi tri hien tai",
    "vi tri cua toi",
    "vi tri gps",
    "vi tri cua ban",
    "current location",
    "my current location",
    "my location",
    "your location",
    "gps location",
  ];

  return locationNames.some(
    (name) => keyword === name || keyword.startsWith(`${name} `),
  );
}

// 11. KIỂM TRA NGUỒN DỮ LIỆU RIÊNG TƯ
function isPrivateLocation(data) {
  if (!data) {
    return false;
  }

  const source = normalizeSource(data.source, "");

  return (
    privateSources.has(source) ||
    data.isGPS === true ||
    data.isCurrentLocation === true ||
    data.usesCurrentLocation === true ||
    data.isGPSDerived === true ||
    data.isSavedLocation === true
  );
}

// 12. KIỂM TRA ĐỊA CHỈ ĐƯỢC PHÉP LƯU
export function canSaveSearchHistory(
  address,
  coordinates = null,
  options = {},
) {
  const value = cleanAddress(address);

  if (!value) {
    return false;
  }

  if (options.saveHistory === false || options.private === true) {
    return false;
  }

  if (
    isCurrentLocationAddress(value) ||
    isPrivateLocation(coordinates) ||
    isPrivateLocation(options)
  ) {
    return false;
  }

  const source = normalizeSource(
    options.source ?? coordinates?.source,

    "manual",
  );

  return allowedSources.has(source);
}

// 13. CHUẨN HÓA THỜI GIAN
function normalizeSearchedAt(value) {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }

  return Math.min(
    Math.floor(value),

    Date.now(),
  );
}

// 14. CHUẨN HÓA MỘT MỤC LỊCH SỬ
function normalizeHistoryItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return null;
  }

  const address = cleanAddress(item.address);

  if (
    !address ||
    isCurrentLocationAddress(address) ||
    isPrivateLocation(item)
  ) {
    return null;
  }

  const source = normalizeSource(
    item.source,

    "legacy",
  );

  if (!allowedSources.has(source)) {
    return null;
  }

  const coordinates = normalizeCoordinates(item);

  return {
    address,

    latitude: coordinates.latitude,

    longitude: coordinates.longitude,

    searchedAt: normalizeSearchedAt(item.searchedAt),

    source,
  };
}

// 15. CHUẨN HÓA DANH SÁCH LỊCH SỬ
function normalizeHistoryList(data) {
  if (!Array.isArray(data)) {
    return [];
  }

  const validItems = data
    .map(normalizeHistoryItem)
    .filter(Boolean)
    .sort((first, second) => second.searchedAt - first.searchedAt);

  const history = [];

  const usedAddresses = new Set();

  for (const item of validItems) {
    const key = normalizeAddress(item.address);

    if (usedAddresses.has(key)) {
      continue;
    }

    usedAddresses.add(key);

    history.push(item);

    if (history.length >= MAX_HISTORY) {
      break;
    }
  }

  return history;
}

// 16. SAO CHÉP DỮ LIỆU LỊCH SỬ
function cloneHistory(history) {
  return history.map((item) => ({ ...item }));
}

// 17. ĐỌC LỊCH SỬ TỪ LOCALSTORAGE
function readStoredHistory() {
  try {
    const savedHistory = localStorage.getItem(STORAGE_KEY);

    if (!savedHistory) {
      return {
        success: true,

        history: [],
      };
    }

    const data = JSON.parse(savedHistory);

    if (!Array.isArray(data)) {
      return {
        success: false,

        history: [],
      };
    }

    return {
      success: true,

      history: normalizeHistoryList(data),
    };
  } catch {
    console.warn("PochiMap - Không thể đọc lịch sử tìm kiếm.");

    return {
      success: false,

      history: [],
    };
  }
}

// 18. LẤY LỊCH SỬ TÌM KIẾM
export function getSearchHistory() {
  return cloneHistory(readStoredHistory().history);
}

// 19. PHÁT SỰ KIỆN THAY ĐỔI
function dispatchHistoryChange(
  source = "local",
  action = "update",
  history = getSearchHistory(),
) {
  document.dispatchEvent(
    new CustomEvent(
      HISTORY_CHANGE_EVENT,

      {
        detail: {
          source,

          action,

          history: cloneHistory(history),

          count: history.length,
        },
      },
    ),
  );
}

// 20. ĐĂNG KÝ THEO DÕI LỊCH SỬ
export function subscribeSearchHistoryChange(handler) {
  if (typeof handler !== "function") {
    return () => {};
  }

  const listener = (event) => {
    handler(event.detail);
  };

  document.addEventListener(
    HISTORY_CHANGE_EVENT,

    listener,
  );

  return () => {
    document.removeEventListener(
      HISTORY_CHANGE_EVENT,

      listener,
    );
  };
}

// 21. SO SÁNH HAI DANH SÁCH
function areHistoryListsEqual(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

// 22. LƯU DANH SÁCH LỊCH SỬ
function saveHistory(history, options = {}) {
  if (!Array.isArray(history)) {
    return false;
  }

  const normalized = normalizeHistoryList(history);

  const previous = readStoredHistory();

  const changed =
    !previous.success ||
    !areHistoryListsEqual(
      previous.history,

      normalized,
    );

  if (!changed) {
    return true;
  }

  try {
    localStorage.setItem(
      STORAGE_KEY,

      JSON.stringify(normalized),
    );
  } catch {
    console.warn("PochiMap - Không thể lưu lịch sử tìm kiếm.");

    return false;
  }

  if (options.notify !== false) {
    dispatchHistoryChange(
      options.source || "local",

      options.action || "update",

      normalized,
    );
  }

  return true;
}

// 23. THÊM ĐỊA CHỈ VÀO LỊCH SỬ
export function saveSearchHistory(address, coordinates = null, options = {}) {
  if (
    !canSaveSearchHistory(
      address,

      coordinates,

      options,
    )
  ) {
    return false;
  }

  const stored = readStoredHistory();

  // Không ghi đè nếu không thể đọc dữ liệu đang được lưu.
  if (!stored.success) {
    return false;
  }

  const value = cleanAddress(address);

  const key = normalizeAddress(value);

  const history = stored.history;

  const existingPlace = history.find(
    (item) => normalizeAddress(item.address) === key,
  );

  const updatedHistory = history.filter(
    (item) => normalizeAddress(item.address) !== key,
  );

  // Giữ tọa độ cũ nếu địa chỉ chưa có tọa độ mới hợp lệ.
  const savedCoordinates = isValidCoordinates(coordinates)
    ? coordinates
    : isValidCoordinates(existingPlace)
      ? existingPlace
      : null;

  const source = normalizeSource(
    options.source ?? coordinates?.source,

    "manual",
  );

  updatedHistory.unshift({
    address: value,

    ...normalizeCoordinates(savedCoordinates),

    searchedAt: Date.now(),

    source,
  });

  return saveHistory(
    updatedHistory,

    {
      source: "local",

      action: "save",

      notify: options.notify !== false,
    },
  );
}

// 24. XÓA MỘT ĐỊA CHỈ
export function removeSearchHistory(address) {
  const key = normalizeAddress(address);

  if (!key) {
    return false;
  }

  const stored = readStoredHistory();

  if (!stored.success) {
    return false;
  }

  const history = stored.history.filter(
    (item) => normalizeAddress(item.address) !== key,
  );

  return saveHistory(
    history,

    {
      source: "local",

      action: "remove",
    },
  );
}

// 25. XÓA TOÀN BỘ LỊCH SỬ
export function clearSearchHistory(options = {}) {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    console.warn("PochiMap - Không thể xóa lịch sử tìm kiếm.");

    return false;
  }

  if (options.notify !== false) {
    dispatchHistoryChange(
      options.source || "local",

      "clear",

      [],
    );
  }

  return true;
}

// 26. TÌM ĐỊA CHỈ ĐÃ LƯU
export function findSearchHistory(address) {
  const key = normalizeAddress(address);

  if (!key) {
    return null;
  }

  return (
    getSearchHistory().find((item) => normalizeAddress(item.address) === key) ||
    null
  );
}

// 27. KIỂM TRA ĐỊA CHỈ ĐÃ TỒN TẠI
export function hasSearchHistory(address) {
  return Boolean(findSearchHistory(address));
}

// 28. KIỂM TRA LỊCH SỬ CÓ TỌA ĐỘ
export function getHistoryCoordinates(address) {
  const place = findSearchHistory(address);

  if (!isValidCoordinates(place)) {
    return null;
  }

  return {
    latitude: place.latitude,

    longitude: place.longitude,
  };
}

// 29. TÍNH ĐIỂM PHÙ HỢP TỪ KHÓA
function calculateHistoryScore(address, keyword) {
  const normalized = normalizeKeyword(address);

  if (!normalized || !keyword) {
    return 0;
  }

  let score = 0;

  if (normalized === keyword) {
    score += 1000;
  } else if (normalized.startsWith(keyword)) {
    score += 500;
  } else if (normalized.includes(keyword)) {
    score += 300;
  }

  const tokens = keyword.split(/\s+/).filter(Boolean);

  const addressWords = normalized.split(/\s+/);

  let matchedTokens = 0;

  for (const token of tokens) {
    const matched = addressWords.some((word) => word.startsWith(token));

    if (matched) {
      matchedTokens++;
    }
  }

  if (tokens.length > 0 && matchedTokens === tokens.length) {
    score += matchedTokens * 50;
  }

  return score;
}

// 30. TÌM KIẾM LỊCH SỬ THEO TỪ KHÓA
export function searchHistoryByKeyword(query) {
  const keyword = normalizeKeyword(query);

  const history = getSearchHistory();

  if (!keyword) {
    return history;
  }

  return history
    .map((place) => ({
      place,

      score: calculateHistoryScore(
        place.address,

        keyword,
      ),
    }))

    .filter((item) => item.score > 0)

    .sort(
      (first, second) =>
        second.score - first.score ||
        second.place.searchedAt - first.place.searchedAt,
    )

    .map((item) => item.place)

    .slice(0, MAX_HISTORY);
}

// 31. LẤY SỐ LƯỢNG LỊCH SỬ
export function getSearchHistoryCount() {
  return getSearchHistory().length;
}

// 32. KIỂM TRA LỊCH SỬ TRỐNG
export function isSearchHistoryEmpty() {
  return getSearchHistoryCount() === 0;
}

// 33. LẤY GIỚI HẠN LỊCH SỬ
export function getSearchHistoryLimit() {
  return MAX_HISTORY;
}

// 34. LẤY DỮ LIỆU ĐỒNG BỘ TÀI KHOẢN
export function getSearchHistorySyncData() {
  const stored = readStoredHistory();

  if (!stored.success) {
    return null;
  }

  // Không đưa dữ liệu cũ chưa xác định được nguồn vị trí lên Firebase.
  return stored.history

    .filter(
      (item) =>
        item.source !== "legacy" &&
        !isPrivateLocation(item) &&
        !isCurrentLocationAddress(item.address),
    )

    .map((item) => ({
      address: item.address,

      // Không đồng bộ tọa độ chính xác. Chỉ đồng bộ địa chỉ đã tìm kiếm.
      latitude: null,

      longitude: null,

      searchedAt: item.searchedAt,

      source: item.source,
    }));
}

// 35. ÁP DỤNG LỊCH SỬ TỪ TÀI KHOẢN
export function applyAccountSearchHistory(data, options = {}) {
  // Chỉ áp dụng khi người dùng đã xác nhận tải dữ liệu.
  if (
    options.confirmed !== true ||
    !Array.isArray(data) ||
    data.length > MAX_HISTORY
  ) {
    return false;
  }

  const history = [];

  for (const item of data) {
    const normalized = normalizeHistoryItem(item);

    if (!normalized || normalized.source === "legacy") {
      return false;
    }

    history.push({
      address: normalized.address,

      latitude: null,

      longitude: null,

      searchedAt: normalized.searchedAt,

      source: "account",
    });
  }

  return saveHistory(
    history,

    {
      source: "account",

      action: "download",

      notify: options.notify !== false,
    },
  );
}

// 36. THỐNG KÊ DỮ LIỆU LỊCH SỬ
export function getSearchHistoryStats() {
  const stored = readStoredHistory();

  const history = stored.history;

  const withCoordinates = history.filter(isValidCoordinates).length;

  const legacyCount = history.filter((item) => item.source === "legacy").length;

  const syncData = getSearchHistorySyncData();

  return {
    storageAvailable: stored.success,

    count: history.length,

    maxHistory: MAX_HISTORY,

    withCoordinates,

    withoutCoordinates: history.length - withCoordinates,

    legacyCount,

    syncEligibleCount: syncData?.length ?? 0,

    syncDataAvailable: syncData !== null,

    newestSearchAt: history[0]?.searchedAt || null,
  };
}

// 37. TRẠNG THÁI GIAO DIỆN
let historyElements = {};

let historyOptions = {};

let historyEventController = null;

let historyUnsubscribe = null;

let historyInitialized = false;

let activeHistoryEndpoint = "start";

let activeHistoryIndex = -1;

let displayedHistory = [];

let historyMessage = "";

let historyMessageType = "";

let historyMessageTimer = null;

let historyMessageKey = "";

let isHistorySelecting = false;

// 38. ĐƯỜNG DẪN BIỂU TƯỢNG
const HISTORY_ASSET_URL = import.meta.env.BASE_URL;

// 39. NỘI DUNG BỔ SUNG
Object.assign(historyTexts.vi, {
  useAsStart: "Dùng làm điểm xuất phát",

  useAsEnd: "Dùng làm điểm đến",

  selected: "Đã chọn địa chỉ từ lịch sử.",

  noMatchingHistory: "Không có địa chỉ phù hợp trong lịch sử.",

  recentSearch: "Địa chỉ đã tìm kiếm",

  selectionFailed: "Không thể chọn địa chỉ này.",

  historySuggestion: "Lịch sử",

  start: "Điểm xuất phát",

  end: "Điểm đến",
});

Object.assign(historyTexts.en, {
  useAsStart: "Use as starting point",

  useAsEnd: "Use as destination",

  selected: "Address selected from history.",

  noMatchingHistory: "No matching addresses in history.",

  recentSearch: "Recently searched address",

  selectionFailed: "Unable to select this address.",

  historySuggestion: "History",

  start: "Starting point",

  end: "Destination",
});

// 40. TẠO PHẦN TỬ HTML
function createHistoryElement(tagName, className = "", text = "") {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }

  if (text) {
    element.textContent = text;
  }

  return element;
}

// 41. TẠO BIỂU TƯỢNG SVG
function createHistoryIcon(type = "history") {
  const namespace = "http://www.w3.org/2000/svg";

  const svg = document.createElementNS(namespace, "svg");

  svg.setAttribute("viewBox", "0 0 24 24");

  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  const paths = {
    history: ["M3 12a9 9 0 1 1 3 6.7", "M3 4v8h8", "M12 7v5l3 2"],

    remove: ["M6 6l12 12", "M18 6L6 18"],

    trash: [
      "M3 6h18",
      "M8 6V3h8v3",
      "M5 6l1 15h12l1-15",
      "M10 10v7",
      "M14 10v7",
    ],

    arrow: ["M7 17L17 7", "M7 7h10v10"],
  };

  const selectedPaths = paths[type] || paths.history;

  for (const value of selectedPaths) {
    const path = document.createElementNS(namespace, "path");

    path.setAttribute("d", value);

    svg.appendChild(path);
  }

  return svg;
}

// 42. TẠO ICON ĐIỂM HÀNH TRÌNH
function createHistoryEndpointIcon(endpoint) {
  const image = document.createElement("img");

  const fileName = endpoint === "end" ? "destination.webp" : "start.webp";

  image.src = `${HISTORY_ASSET_URL}assets/icons/markers/${fileName}`;

  image.className = "history-endpoint-icon";

  image.alt = "";

  image.width = 20;

  image.height = 24;

  image.decoding = "async";

  image.setAttribute("aria-hidden", "true");

  image.addEventListener(
    "error",
    () => {
      image.replaceWith(createHistoryIcon("arrow"));
    },
    { once: true },
  );

  return image;
}

// 43. CẬP NHẬT VĂN BẢN
function setHistoryText(element, value) {
  if (!element) {
    return;
  }

  const text = String(value ?? "");

  if (element.textContent !== text) {
    element.textContent = text;
  }
}

// 44. HIỂN THỊ HOẶC ẨN PHẦN TỬ
function setHistoryVisible(element, visible) {
  if (!element) {
    return;
  }

  element.hidden = !visible;

  element.classList.toggle("is-hidden", !visible);
}

// 45. BẬT HOẶC TẮT NÚT
function setHistoryButtonEnabled(button, enabled) {
  if (!button) {
    return;
  }

  button.disabled = !enabled;

  button.setAttribute("aria-disabled", String(!enabled));
}

// 46. XÓA BỘ ĐẾM THÔNG BÁO
function clearHistoryMessageTimer() {
  if (historyMessageTimer !== null) {
    window.clearTimeout(historyMessageTimer);

    historyMessageTimer = null;
  }
}

// 47. HIỂN THỊ THÔNG BÁO
export function showSearchHistoryMessage(
  message,
  type = "success",
  options = {},
) {
  clearHistoryMessageTimer();

  historyMessage = String(message || "");

  historyMessageType = type;

  historyMessageKey = options.key || "";

  const element = historyElements.status;

  if (!element) {
    return;
  }

  setHistoryText(element, historyMessage);

  element.dataset.status = historyMessageType;

  element.setAttribute("role", type === "error" ? "alert" : "status");

  setHistoryVisible(element, Boolean(historyMessage));

  if (historyMessage && options.persistent !== true) {
    historyMessageTimer = window.setTimeout(clearSearchHistoryMessage, 3500);
  }
}

// 48. THÔNG BÁO THEO NGÔN NGỮ
function showHistoryMessageByKey(key, type = "success", options = {}) {
  const texts = getTexts();

  showSearchHistoryMessage(texts[key] || "", type, {
    ...options,
    key,
  });
}

// 49. XÓA THÔNG BÁO
export function clearSearchHistoryMessage() {
  clearHistoryMessageTimer();

  historyMessage = "";

  historyMessageType = "";

  historyMessageKey = "";

  setHistoryText(historyElements.status, "");

  setHistoryVisible(historyElements.status, false);
}

// 50. KIỂM TRA ĐIỂM HÀNH TRÌNH
function isValidHistoryEndpoint(endpoint) {
  return endpoint === "start" || endpoint === "end";
}

// 51. LẤY Ô NHẬP ĐỊA CHỈ
function getHistoryEndpointInput(endpoint) {
  if (endpoint === "start") {
    return historyElements.startInput;
  }

  if (endpoint === "end") {
    return historyElements.endInput;
  }

  return null;
}

// 52. XÁC ĐỊNH Ô ĐANG NHẬP
export function setActiveHistoryEndpoint(endpoint) {
  if (!isValidHistoryEndpoint(endpoint)) {
    return false;
  }

  activeHistoryEndpoint = endpoint;

  if (historyElements.panel) {
    historyElements.panel.dataset.activeEndpoint = endpoint;
  }

  return true;
}

// 53. LẤY Ô ĐANG NHẬP
export function getActiveHistoryEndpoint() {
  return activeHistoryEndpoint;
}

// 54. TẠO NÚT CHỌN ĐỊA CHỈ
function createHistorySelectButton(item) {
  const texts = getTexts();

  const button = createHistoryElement("button", "history-item-select");

  button.type = "button";

  button.dataset.historyAction = "select";

  button.dataset.historyAddress = item.address;

  button.setAttribute("aria-label", `${texts.select}: ${item.address}`);

  button.title = item.address;

  const icon = createHistoryElement("span", "history-item-icon");

  icon.appendChild(createHistoryIcon("history"));

  const content = createHistoryElement("span", "history-item-content");

  const address = createHistoryElement(
    "span",
    "history-item-address",
    item.address,
  );

  content.appendChild(address);

  button.append(icon, content);

  return button;
}

// 55. TẠO NÚT XÓA ĐỊA CHỈ
function createHistoryRemoveButton(item) {
  const texts = getTexts();

  const button = createHistoryElement("button", "history-item-remove");

  button.type = "button";

  button.dataset.historyAction = "remove";

  button.dataset.historyAddress = item.address;

  button.title = texts.remove;

  button.setAttribute("aria-label", `${texts.remove}: ${item.address}`);

  button.appendChild(createHistoryIcon("remove"));

  return button;
}

// 56. TẠO NÚT CHỌN ĐIỂM ĐẦU / CUỐI
function createHistoryEndpointButton(item, endpoint) {
  const texts = getTexts();

  const button = createHistoryElement(
    "button",
    `history-endpoint-button history-endpoint-${endpoint}`,
  );

  const label = endpoint === "start" ? texts.useAsStart : texts.useAsEnd;

  button.type = "button";

  button.dataset.historyAction = "select-endpoint";

  button.dataset.historyAddress = item.address;

  button.dataset.historyEndpoint = endpoint;

  button.title = label;

  button.setAttribute("aria-label", `${label}: ${item.address}`);

  button.appendChild(createHistoryEndpointIcon(endpoint));

  return button;
}

// 57. TẠO MỘT MỤC LỊCH SỬ
function createHistoryListItem(item, index) {
  const row = createHistoryElement("div", "history-item");

  row.dataset.historyIndex = String(index);

  row.setAttribute("role", "listitem");

  const actions = createHistoryElement("div", "history-item-actions");

  // Chỉ hiển thị hai nút chọn điểm đầu và điểm cuối khi giao diện được cấu hình.
  if (historyOptions.showEndpointButtons === true) {
    actions.append(
      createHistoryEndpointButton(item, "start"),

      createHistoryEndpointButton(item, "end"),
    );
  }

  actions.appendChild(createHistoryRemoveButton(item));

  row.append(createHistorySelectButton(item), actions);

  return row;
}

// 58. ĐẶT LẠI CHỈ SỐ BÀN PHÍM
function resetHistoryActiveIndex() {
  activeHistoryIndex = -1;

  historyElements.list?.querySelectorAll(".history-item").forEach((item) => {
    item.classList.remove("is-active");
  });
}

// 59. HIỂN THỊ DANH SÁCH LỊCH SỬ
export function renderSearchHistory(options = {}) {
  const list = historyElements.list;

  if (!list) {
    return false;
  }

  const texts = getTexts();

  const stored = readStoredHistory();

  const query = typeof options.query === "string" ? options.query : "";

  const history = query.trim() ? searchHistoryByKeyword(query) : stored.history;

  // Giữ lại phần tử đang được focus nếu danh sách thay đổi.
  const focusedButton = document.activeElement;

  const focusedAddress = list.contains(focusedButton)
    ? focusedButton.dataset.historyAddress
    : null;

  const focusedAction = focusedAddress
    ? focusedButton.dataset.historyAction
    : null;

  const focusedEndpoint = focusedAddress
    ? focusedButton.dataset.historyEndpoint
    : null;

  displayedHistory = cloneHistory(history);

  activeHistoryIndex = -1;

  const fragment = document.createDocumentFragment();

  history.forEach((item, index) => {
    fragment.appendChild(createHistoryListItem(item, index));
  });

  list.replaceChildren(fragment);

  list.setAttribute("role", "list");

  setHistoryVisible(list, history.length > 0);

  setHistoryVisible(historyElements.empty, history.length === 0);

  setHistoryText(
    historyElements.empty,

    !stored.success
      ? texts.storageError
      : query.trim()
        ? texts.noMatchingHistory
        : texts.empty,
  );

  setHistoryButtonEnabled(
    historyElements.clearButton,

    stored.success && stored.history.length > 0,
  );

  if (focusedAddress) {
    const replacement = Array.from(
      list.querySelectorAll("[data-history-action]"),
    ).find(
      (button) =>
        button.dataset.historyAddress === focusedAddress &&
        button.dataset.historyAction === focusedAction &&
        button.dataset.historyEndpoint === focusedEndpoint,
    );

    if (replacement) {
      replacement.focus({
        preventScroll: true,
      });
    } else {
      const fallback =
        list.querySelector(".history-item-select") ||
        getHistoryEndpointInput(activeHistoryEndpoint);

      fallback?.focus({
        preventScroll: true,
      });
    }
  }

  return true;
}

// 60. TẠO DỮ LIỆU CHỌN LỊCH SỬ
function createHistorySelection(item, endpoint) {
  const coordinates = isValidCoordinates(item)
    ? {
        latitude: item.latitude,
        longitude: item.longitude,
      }
    : null;

  return {
    endpoint,

    address: item.address,

    value: item.address,

    label: item.address,

    coordinates,

    latitude: coordinates?.latitude ?? null,

    longitude: coordinates?.longitude ?? null,

    source: "history",

    originalSource: item.source,

    searchedAt: item.searchedAt,

    // Không tự động xác nhận dữ liệu cũ là an toàn để đồng bộ tài khoản.
    syncEligible: item.source !== "legacy",

    requiresGeocoding: coordinates === null,
  };
}

// 61. CHỌN ĐỊA CHỈ TỪ LỊCH SỬ
export async function selectSearchHistory(
  address,
  endpoint = activeHistoryEndpoint,
) {
  if (!isValidHistoryEndpoint(endpoint) || isHistorySelecting) {
    return false;
  }

  const item = findSearchHistory(address);

  if (!item) {
    showHistoryMessageByKey("selectionFailed", "error");

    return false;
  }

  const selection = createHistorySelection(item, endpoint);

  const handler = historyOptions.onSelect;

  // main.js chịu trách nhiệm cập nhật tọa độ, nguồn địa chỉ và trạng thái tuyến đường.
  if (typeof handler !== "function") {
    showHistoryMessageByKey("selectionFailed", "error");

    return false;
  }

  isHistorySelecting = true;

  try {
    const result = await handler(selection);

    if (result === false) {
      showHistoryMessageByKey("selectionFailed", "error");

      return false;
    }

    setActiveHistoryEndpoint(endpoint);

    resetHistoryActiveIndex();

    showHistoryMessageByKey("selected");

    // Không lưu lại địa chỉ ngay khi người dùng nhấn chọn.
    // Chỉ cập nhật lịch sử sau khi main.js xác nhận tìm đường.
    return true;
  } catch {
    showHistoryMessageByKey("selectionFailed", "error");

    return false;
  } finally {
    isHistorySelecting = false;
  }
}

// 62. XỬ LÝ XÓA MỘT ĐỊA CHỈ
function handleHistoryRemove(address) {
  const success = removeSearchHistory(address);

  if (!success) {
    showHistoryMessageByKey("removeFailed", "error");

    return false;
  }

  showHistoryMessageByKey("removed");

  return true;
}

// 63. XỬ LÝ XÓA TOÀN BỘ
function handleHistoryClear() {
  if (isSearchHistoryEmpty()) {
    return false;
  }

  const confirmed = window.confirm(getTexts().clearConfirm);

  if (!confirmed) {
    return false;
  }

  const success = clearSearchHistory();

  if (!success) {
    showHistoryMessageByKey("clearFailed", "error");

    return false;
  }

  showHistoryMessageByKey("cleared");

  return true;
}

// 64. XỬ LÝ CLICK TRONG DANH SÁCH
function handleHistoryListClick(event) {
  const button = event.target.closest("[data-history-action]");

  if (!button || !historyElements.list?.contains(button) || button.disabled) {
    return;
  }

  event.preventDefault();

  const action = button.dataset.historyAction;

  const address = button.dataset.historyAddress;

  if (!address) {
    return;
  }

  switch (action) {
    case "select":
      void selectSearchHistory(address, activeHistoryEndpoint);
      break;

    case "select-endpoint":
      void selectSearchHistory(address, button.dataset.historyEndpoint);
      break;

    case "remove":
      handleHistoryRemove(address);
      break;

    default:
      break;
  }
}

// 65. LẤY DANH SÁCH NÚT CHỌN
function getHistorySelectButtons() {
  if (!historyElements.list) {
    return [];
  }

  return Array.from(
    historyElements.list.querySelectorAll(".history-item-select"),
  );
}

// 66. ĐÁNH DẤU MỤC ĐANG CHỌN
function setHistoryActiveIndex(index, options = {}) {
  const buttons = getHistorySelectButtons();

  if (buttons.length === 0) {
    activeHistoryIndex = -1;

    return false;
  }

  activeHistoryIndex = Math.max(0, Math.min(index, buttons.length - 1));

  buttons.forEach((button, buttonIndex) => {
    const active = buttonIndex === activeHistoryIndex;

    button.closest(".history-item")?.classList.toggle("is-active", active);
  });

  const activeButton = buttons[activeHistoryIndex];

  if (options.focus !== false) {
    activeButton.focus({
      preventScroll: true,
    });
  }

  activeButton.scrollIntoView({
    block: "nearest",
    inline: "nearest",
  });

  return true;
}

// 67. ĐIỀU KHIỂN BẰNG BÀN PHÍM
function handleHistoryListKeydown(event) {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }

  const button = event.target.closest(".history-item-select");

  if (!button) {
    return;
  }

  const buttons = getHistorySelectButtons();

  const currentIndex = buttons.indexOf(button);

  if (currentIndex < 0) {
    return;
  }

  switch (event.key) {
    case "ArrowDown":
      event.preventDefault();

      setHistoryActiveIndex(currentIndex + 1);
      break;

    case "ArrowUp":
      event.preventDefault();

      setHistoryActiveIndex(currentIndex - 1);
      break;

    case "Home":
      event.preventDefault();

      setHistoryActiveIndex(0);
      break;

    case "End":
      event.preventDefault();

      setHistoryActiveIndex(buttons.length - 1);
      break;

    case "Escape":
      event.preventDefault();

      resetHistoryActiveIndex();

      getHistoryEndpointInput(activeHistoryEndpoint)?.focus();
      break;

    default:
      // Enter và Space sử dụng hành vi mặc định của button.
      break;
  }
}

// 68. CẬP NHẬT KHI FOCUS
function handleHistoryListFocus(event) {
  const button = event.target.closest(".history-item-select");

  if (!button) {
    return;
  }

  const buttons = getHistorySelectButtons();

  const index = buttons.indexOf(button);

  if (index < 0) {
    return;
  }

  activeHistoryIndex = index;

  buttons.forEach((item, itemIndex) => {
    item
      .closest(".history-item")
      ?.classList.toggle("is-active", itemIndex === index);
  });
}

// 69. CHUYỂN LỊCH SỬ THÀNH GỢI Ý
function createHistorySuggestion(item) {
  const coordinates = normalizeCoordinates(item);

  return {
    name: item.address,

    address: item.address,

    label: item.address,

    latitude: coordinates.latitude,

    longitude: coordinates.longitude,

    osmId: null,

    osmType: null,

    source: "history",

    originalSource: item.source,

    isHistory: true,

    syncEligible: item.source !== "legacy",

    requiresGeocoding: !isValidCoordinates(item),

    searchedAt: item.searchedAt,
  };
}

// 70. LẤY GỢI Ý TỪ LỊCH SỬ
export function getHistorySuggestions(query = "", limit = MAX_HISTORY) {
  const safeLimit = Number.isFinite(limit)
    ? Math.max(0, Math.min(MAX_HISTORY, Math.floor(limit)))
    : MAX_HISTORY;

  return searchHistoryByKeyword(query)
    .slice(0, safeLimit)

    .map(createHistorySuggestion);
}

// 71. LẤY NHÃN GỢI Ý
function getSuggestionLabel(suggestion) {
  return cleanAddress(
    suggestion?.label || suggestion?.address || suggestion?.name || "",
  );
}

// 72. KIỂM TRA GỢI Ý TRÙNG NHAU
function areSuggestionsEqual(first, second) {
  const firstLabel = normalizeAddress(getSuggestionLabel(first));

  const secondLabel = normalizeAddress(getSuggestionLabel(second));

  if (firstLabel && firstLabel === secondLabel) {
    return true;
  }

  if (
    first?.osmId &&
    second?.osmId &&
    first?.osmType &&
    second?.osmType &&
    String(first.osmId) === String(second.osmId) &&
    first.osmType === second.osmType
  ) {
    return true;
  }

  return false;
}

// 73. HỢP NHẤT LỊCH SỬ VÀ PHOTON
export function mergeHistorySuggestions(
  query,
  remoteSuggestions = [],
  options = {},
) {
  const limit = Number.isFinite(options.limit)
    ? Math.max(0, Math.min(20, Math.floor(options.limit)))
    : 8;

  const historyLimit = Number.isFinite(options.historyLimit)
    ? options.historyLimit
    : 3;

  const history = getHistorySuggestions(query, historyLimit);

  const remote = Array.isArray(remoteSuggestions)
    ? remoteSuggestions.filter((item) => item && getSuggestionLabel(item))
    : [];

  const combined = [];

  // Ưu tiên địa chỉ đã tìm kiếm, nhưng không để lịch sử chiếm toàn bộ danh sách gợi ý.
  for (const item of history) {
    const matchingRemote = remote.find((candidate) =>
      areSuggestionsEqual(item, candidate),
    );

    // Bổ sung tọa độ từ Photon nếu lịch sử chưa có tọa độ.
    // Giữ nguyên nguồn lịch sử.
    if (
      matchingRemote &&
      !isValidCoordinates(item) &&
      isValidCoordinates(matchingRemote)
    ) {
      combined.push({
        ...item,

        latitude: matchingRemote.latitude,

        longitude: matchingRemote.longitude,

        osmId: matchingRemote.osmId ?? null,

        osmType: matchingRemote.osmType ?? null,

        requiresGeocoding: false,
      });
    } else {
      combined.push({
        ...item,
      });
    }
  }

  for (const item of remote) {
    const duplicate = combined.some((candidate) =>
      areSuggestionsEqual(candidate, item),
    );

    if (duplicate) {
      continue;
    }

    combined.push({
      ...item,

      source: "suggestion",

      isHistory: false,
    });
  }

  return combined.slice(0, limit);
}

// 74. LẤY DANH SÁCH ĐANG HIỂN THỊ
export function getDisplayedSearchHistory() {
  return cloneHistory(displayedHistory);
}

// 75. LẤY MỤC ĐANG ĐƯỢC CHỌN
export function getActiveSearchHistoryItem() {
  const item = displayedHistory[activeHistoryIndex];

  return item ? { ...item } : null;
}

// 76. KIỂM TRA ĐANG CHỌN LỊCH SỬ
export function isSelectingSearchHistory() {
  return isHistorySelecting;
}

// 77. ĐĂNG KÝ SỰ KIỆN GIAO DIỆN
function bindHistoryListEvents(signal) {
  const list = historyElements.list;

  if (list) {
    list.addEventListener("click", handleHistoryListClick, { signal });

    list.addEventListener("keydown", handleHistoryListKeydown, { signal });

    list.addEventListener("focusin", handleHistoryListFocus, { signal });

    list.addEventListener(
      "focusout",
      (event) => {
        if (!list.contains(event.relatedTarget)) {
          resetHistoryActiveIndex();
        }
      },
      { signal },
    );
  }

  historyElements.clearButton?.addEventListener(
    "click",
    (event) => {
      event.preventDefault();

      handleHistoryClear();
    },
    { signal },
  );
}

// 78. THEO DÕI Ô NHẬP ĐỊA CHỈ
function bindHistoryEndpointEvents(signal) {
  const endpoints = ["start", "end"];

  for (const endpoint of endpoints) {
    const input = getHistoryEndpointInput(endpoint);

    if (!input) {
      continue;
    }

    input.addEventListener(
      "focus",
      () => {
        setActiveHistoryEndpoint(endpoint);
      },
      { signal },
    );

    input.addEventListener(
      "input",
      () => {
        setActiveHistoryEndpoint(endpoint);
      },
      { signal },
    );
  }
}

// 79. TÌM PHẦN TỬ HTML
function findHistoryElement(providedElement, selectors) {
  if (providedElement instanceof Element) {
    return providedElement;
  }

  if (typeof providedElement === "string") {
    try {
      return document.querySelector(providedElement);
    } catch {
      return null;
    }
  }

  for (const selector of selectors) {
    const element = document.querySelector(selector);

    if (element) {
      return element;
    }
  }

  return null;
}

// 80. THU THẬP PHẦN TỬ HTML
function collectHistoryElements(provided = {}) {
  const selectors = {
    panel: ["#search-history-panel", "[data-search-history-panel]"],

    title: ["#search-history-title", "[data-history-title]"],

    list: ["#search-history-list", "[data-history-list]"],

    empty: ["#search-history-empty", "[data-history-empty]"],

    status: ["#search-history-status", "[data-history-status]"],

    clearButton: ["#clear-search-history", "[data-history-clear]"],

    startInput: ["#start"],

    endInput: ["#end"],

    count: ["#search-history-count", "[data-history-count]"],
  };

  const elements = {};

  for (const [key, candidates] of Object.entries(selectors)) {
    elements[key] = findHistoryElement(provided[key], candidates);
  }

  return elements;
}

// 81. CẬP NHẬT NỘI DUNG NÚT
function setHistoryButtonText(button, value) {
  if (!button) {
    return;
  }

  const label = button.querySelector(
    "[data-button-label], .button-text, .button-label",
  );

  if (label) {
    setHistoryText(label, value);
  } else {
    const textNode = Array.from(button.childNodes).find(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
    );

    if (textNode) {
      textNode.textContent = ` ${value} `;
    } else {
      const newLabel = document.createElement("span");

      newLabel.dataset.buttonLabel = "";

      newLabel.textContent = value;

      button.appendChild(newLabel);
    }
  }

  button.title = value;

  button.setAttribute("aria-label", value);
}

// 82. CẬP NHẬT SỐ LƯỢNG LỊCH SỬ
function refreshHistoryCount() {
  const count = getSearchHistoryCount();

  setHistoryText(historyElements.count, count);

  if (historyElements.panel) {
    historyElements.panel.dataset.historyCount = String(count);

    historyElements.panel.classList.toggle("is-empty", count === 0);
  }
}

// 83. CẬP NHẬT NGÔN NGỮ
export function refreshSearchHistoryLanguage() {
  const texts = getTexts();

  setHistoryText(historyElements.title, texts.title);

  setHistoryButtonText(historyElements.clearButton, texts.clear);

  document.querySelectorAll("[data-history-text]").forEach((element) => {
    const key = element.dataset.historyText;

    if (texts[key]) {
      setHistoryText(element, texts[key]);
    }
  });

  if (historyMessageKey && texts[historyMessageKey]) {
    historyMessage = texts[historyMessageKey];

    setHistoryText(historyElements.status, historyMessage);
  }

  renderSearchHistory();

  refreshHistoryCount();

  return true;
}

// 84. HIỂN THỊ KHUNG LỊCH SỬ
export function showSearchHistory() {
  if (!historyElements.panel) {
    return false;
  }

  setHistoryVisible(historyElements.panel, true);

  renderSearchHistory();

  refreshHistoryCount();

  return true;
}

// 85. ẨN KHUNG LỊCH SỬ
export function hideSearchHistory() {
  if (!historyElements.panel) {
    return false;
  }

  resetHistoryActiveIndex();

  setHistoryVisible(historyElements.panel, false);

  return true;
}

// 86. KIỂM TRA TRẠNG THÁI HIỂN THỊ
export function isSearchHistoryVisible() {
  const panel = historyElements.panel;

  return Boolean(
    panel && !panel.hidden && !panel.classList.contains("is-hidden"),
  );
}

// 87. CHUYỂN ĐỔI HIỂN THỊ
export function toggleSearchHistory(visible) {
  const shouldShow =
    typeof visible === "boolean" ? visible : !isSearchHistoryVisible();

  return shouldShow ? showSearchHistory() : hideSearchHistory();
}

// 88. LÀM MỚI GIAO DIỆN
export function refreshSearchHistory(options = {}) {
  if (!historyInitialized) {
    return false;
  }

  const rendered = renderSearchHistory(options);

  refreshHistoryCount();

  return rendered;
}

// 89. THÔNG BÁO THAY ĐỔI CHO MAIN.JS
function notifyHistoryChange(detail) {
  const handler = historyOptions.onChange;

  if (typeof handler !== "function") {
    return;
  }

  try {
    handler({
      source: detail.source || "local",

      action: detail.action || "update",

      history: cloneHistory(detail.history || []),

      count: detail.count ?? 0,
    });
  } catch {
    console.warn("PochiMap - Không thể xử lý thay đổi lịch sử.");
  }
}

// 90. XỬ LÝ KHI LỊCH SỬ THAY ĐỔI
function handleHistoryChange(detail) {
  refreshSearchHistory();

  notifyHistoryChange(detail || {});
}

// 91. ĐĂNG KÝ THEO DÕI DỮ LIỆU
function bindHistoryChangeListener() {
  historyUnsubscribe?.();

  historyUnsubscribe = subscribeSearchHistoryChange(handleHistoryChange);
}

// 92. ĐỒNG BỘ GIỮA CÁC TAB
function handleHistoryStorageChange(event) {
  // Chỉ xử lý dữ liệu localStorage.
  if (event.storageArea !== localStorage) {
    return;
  }

  // key === null khi localStorage bị xóa toàn bộ.
  if (event.key !== STORAGE_KEY && event.key !== null) {
    return;
  }

  const stored = readStoredHistory();

  if (!stored.success) {
    refreshSearchHistory();

    showHistoryMessageByKey("storageError", "error");

    return;
  }

  // Không ghi ngược vào localStorage, tránh vòng lặp giữa các tab.
  dispatchHistoryChange("storage", "external-update", stored.history);
}

// 93. ĐĂNG KÝ SỰ KIỆN STORAGE
function bindHistoryStorageEvents(signal) {
  window.addEventListener(
    "storage",

    handleHistoryStorageChange,

    { signal },
  );
}

// 94. XỬ LÝ KHI QUAY LẠI TRANG
function handleHistoryVisibility() {
  if (document.hidden) {
    return;
  }

  refreshSearchHistory();
}

// 95. ĐĂNG KÝ VÒNG ĐỜI TRANG
function bindHistoryPageEvents(signal) {
  document.addEventListener(
    "visibilitychange",

    handleHistoryVisibility,

    { signal },
  );

  window.addEventListener(
    "pageshow",

    handleHistoryVisibility,

    { signal },
  );
}

// 96. LẤY NGUỒN LƯU LỊCH SỬ
export function getHistorySaveSource(selection) {
  if (
    !selection ||
    isPrivateLocation(selection) ||
    isPrivateLocation(selection.coordinates) ||
    selection.private === true ||
    selection.saveHistory === false
  ) {
    return null;
  }

  const source = normalizeSource(selection.source, "manual");

  const originalSource = normalizeSource(selection.originalSource, "");

  if (privateSources.has(source) || privateSources.has(originalSource)) {
    return null;
  }

  // Không chuyển lịch sử cũ thành dữ liệu được phép đồng bộ.
  if (
    originalSource === "legacy" ||
    source === "legacy" ||
    selection.syncEligible === false
  ) {
    return "legacy";
  }

  return allowedSources.has(source) ? source : null;
}

// 97. LƯU ĐỊA CHỈ ĐÃ XÁC NHẬN
export function saveHistorySelection(selection, options = {}) {
  if (!selection) {
    return false;
  }

  const source = getHistorySaveSource(selection);

  if (!source) {
    return false;
  }

  const address =
    selection.address ||
    selection.label ||
    selection.value ||
    selection.text ||
    "";

  const coordinates = selection.coordinates || selection;

  return saveSearchHistory(
    address,

    coordinates,

    {
      ...options,

      source,
    },
  );
}

// 98. LƯU HAI ĐIỂM HÀNH TRÌNH
export function saveJourneySearchHistory(start, end, options = {}) {
  const result = {
    startSaved: false,

    endSaved: false,

    savedCount: 0,
  };

  // Không lưu hành trình phát sinh do tự động tìm lại đường.
  if (
    options.saveHistory === false ||
    options.private === true ||
    options.isReroute === true ||
    options.source === "reroute" ||
    options.source === "navigation"
  ) {
    return result;
  }

  if (start) {
    result.startSaved = saveHistorySelection(
      start,

      {
        notify: false,
      },
    );
  }

  if (end) {
    result.endSaved = saveHistorySelection(
      end,

      {
        notify: false,
      },
    );
  }

  result.savedCount = Number(result.startSaved) + Number(result.endSaved);

  if (result.savedCount > 0 && options.notify !== false) {
    dispatchHistoryChange(
      "local",

      "save-journey",

      getSearchHistory(),
    );
  }

  return result;
}

// 99. KIỂM TRA DỮ LIỆU ĐỒNG BỘ
export function validateHistorySyncData(data) {
  if (!Array.isArray(data) || data.length > MAX_HISTORY) {
    return false;
  }

  const addresses = new Set();

  for (const item of data) {
    const normalized = normalizeHistoryItem(item);

    if (
      !normalized ||
      normalized.source === "legacy" ||
      isPrivateLocation(item)
    ) {
      return false;
    }

    // Lịch sử tài khoản không chứa tọa độ chính xác.
    if (item.latitude != null || item.longitude != null) {
      return false;
    }

    const key = normalizeAddress(normalized.address);

    if (addresses.has(key)) {
      return false;
    }

    addresses.add(key);
  }

  return true;
}

// 100. KIỂM TRA CÓ THỂ ĐỒNG BỘ
export function canSyncSearchHistory() {
  const data = getSearchHistorySyncData();

  return data !== null && validateHistorySyncData(data);
}

// 101. SO SÁNH LỊCH SỬ TÀI KHOẢN
export function compareAccountSearchHistory(accountHistory) {
  const localHistory = getSearchHistorySyncData();

  if (localHistory === null || !validateHistorySyncData(accountHistory)) {
    return {
      success: false,

      equal: false,

      localCount: localHistory?.length ?? 0,

      accountCount: Array.isArray(accountHistory) ? accountHistory.length : 0,
    };
  }

  // Không so sánh source vì dữ liệu tải về có thể mang nguồn account.
  function createComparableHistory(history) {
    return normalizeHistoryList(history).map((item) => ({
      address: normalizeAddress(item.address),

      searchedAt: item.searchedAt,
    }));
  }

  const local = createComparableHistory(localHistory);

  const account = createComparableHistory(accountHistory);

  return {
    success: true,

    equal: areHistoryListsEqual(local, account),

    localCount: local.length,

    accountCount: account.length,

    localNewestAt: local[0]?.searchedAt || null,

    accountNewestAt: account[0]?.searchedAt || null,
  };
}

// 102. NHẬN DỮ LIỆU TỪ FIREBASE
export function restoreAccountSearchHistory(data, options = {}) {
  if (options.confirmed !== true || !validateHistorySyncData(data)) {
    return false;
  }

  // Kiểm tra phiên tài khoản trước khi thay đổi dữ liệu thiết bị.
  if (
    typeof options.isCurrentSession === "function" &&
    !options.isCurrentSession()
  ) {
    return false;
  }

  return applyAccountSearchHistory(
    data,

    {
      confirmed: true,

      notify: options.notify !== false,
    },
  );
}

// 103. LẤY THÔNG TIN ĐỒNG BỘ
export function getHistorySyncStats() {
  const stored = readStoredHistory();

  const data = getSearchHistorySyncData();

  return {
    storageAvailable: stored.success,

    localCount: stored.history.length,

    syncCount: data?.length ?? 0,

    excludedCount: stored.history.length - (data?.length ?? 0),

    syncAvailable: data !== null && validateHistorySyncData(data),

    includesCoordinates: false,

    automaticUpload: false,
  };
}

// 104. THIẾT LẬP HÀM CHỌN ĐỊA CHỈ
export function configureHistorySelection(handler) {
  if (handler !== null && typeof handler !== "function") {
    return false;
  }

  historyOptions.onSelect = handler;

  return true;
}

// 105. THIẾT LẬP HÀM THAY ĐỔI
export function configureHistoryChange(handler) {
  if (handler !== null && typeof handler !== "function") {
    return false;
  }

  historyOptions.onChange = handler;

  return true;
}

// 106. KHỞI TẠO GIAO DIỆN
export function initSearchHistory(options = {}) {
  // Hủy sự kiện cũ nếu module được khởi tạo lại.
  historyEventController?.abort();

  historyUnsubscribe?.();

  historyUnsubscribe = null;

  clearSearchHistoryMessage();

  historyInitialized = false;

  historyOptions = {
    ...options,
  };

  historyElements = collectHistoryElements(options.elements || {});

  displayedHistory = [];

  activeHistoryIndex = -1;

  activeHistoryEndpoint = isValidHistoryEndpoint(options.activeEndpoint)
    ? options.activeEndpoint
    : "start";

  const requiredElements = ["panel", "list", "startInput", "endInput"];

  const missingElements = requiredElements.filter(
    (key) => !historyElements[key],
  );

  if (missingElements.length > 0) {
    historyEventController = null;

    return {
      success: false,

      missingElements,
    };
  }

  historyEventController = new AbortController();

  const signal = historyEventController.signal;

  if (options.bindListEvents !== false) {
    bindHistoryListEvents(signal);
  }

  if (options.bindEndpointEvents !== false) {
    bindHistoryEndpointEvents(signal);
  }

  bindHistoryChangeListener();

  bindHistoryStorageEvents(signal);

  bindHistoryPageEvents(signal);

  historyInitialized = true;

  setActiveHistoryEndpoint(activeHistoryEndpoint);

  if (historyElements.status) {
    historyElements.status.setAttribute("aria-live", "polite");
  }

  refreshSearchHistoryLanguage();

  if (options.visible === false) {
    hideSearchHistory();
  } else {
    showSearchHistory();
  }

  return {
    success: true,

    count: getSearchHistoryCount(),

    activeEndpoint: activeHistoryEndpoint,

    missingOptionalElements: Object.entries(historyElements)

      .filter(([key, element]) => !element)

      .map(([key]) => key),
  };
}

// 107. KIỂM TRA KHỞI TẠO
export function isSearchHistoryInitialized() {
  return historyInitialized;
}

// 108. THỐNG KÊ GIAO DIỆN
export function getSearchHistoryUIStats() {
  const elements = Object.entries(historyElements);

  return {
    initialized: historyInitialized,

    visible: isSearchHistoryVisible(),

    activeEndpoint: activeHistoryEndpoint,

    activeIndex: activeHistoryIndex,

    displayedCount: displayedHistory.length,

    selecting: isHistorySelecting,

    totalElements: elements.length,

    connectedElements: elements.filter(([key, element]) => Boolean(element))
      .length,

    missingElements: elements

      .filter(([key, element]) => !element)

      .map(([key]) => key),

    selectionHandlerRegistered: typeof historyOptions.onSelect === "function",

    changeHandlerRegistered: typeof historyOptions.onChange === "function",

    messageVisible: Boolean(historyMessage),
  };
}

// 109. THỐNG KÊ TOÀN BỘ MODULE
export function getSearchHistoryModuleStats() {
  return {
    data: getSearchHistoryStats(),

    ui: getSearchHistoryUIStats(),

    sync: getHistorySyncStats(),
  };
}

// 110. GIẢI PHÓNG TÀI NGUYÊN
export function destroySearchHistory() {
  historyEventController?.abort();

  historyEventController = null;

  historyUnsubscribe?.();

  historyUnsubscribe = null;

  clearSearchHistoryMessage();

  resetHistoryActiveIndex();

  historyElements.list?.replaceChildren();

  hideSearchHistory();

  historyElements = {};

  historyOptions = {};

  displayedHistory = [];

  activeHistoryEndpoint = "start";

  activeHistoryIndex = -1;

  historyInitialized = false;

  // Không xóa dữ liệu localStorage. Chỉ giải phóng tài nguyên giao diện.
}
