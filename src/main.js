// POCHIMAP - MAIN.JS
// Điều phối toàn bộ ứng dụng
// 1. IMPORT CSS VÀ LEAFLET
import "./styles/main.css";
import L from "leaflet";

// 2. IMPORT BẢN ĐỒ
import map, {
  displaySelectedPlaces,
  clearSelectedPlaces,
  updateMapSize,
  updateUserLocation,
  refreshMapLanguage,
} from "./scripts/map.js";

// 3. IMPORT DỮ LIỆU ĐỊA ĐIỂM
import {
  fetchLocationSuggestions,
  findStreetArea,
} from "./data/locationSuggestions.js";

import {
  placeCategories,
  getPlaceCategory,
  getCategoryName,
  normalizeSelectedCategories,
} from "./data/placeCategories.js";

import { fetchPlacesByCategories } from "./data/placeSearch.js";

// 4. IMPORT DỮ LIỆU OPENSTREETMAP
import {
  fetchRouteRoadNetwork,
  getAllOSMCacheStats,
  getOverpassServerStats,
} from "./data/osm.js";

import { calculateRouteArea, expandRouteArea } from "./data/routeArea.js";

// 5. IMPORT XỬ LÝ ĐỒ THỊ
import {
  calculateDistance,
  convertOSMToGraph,
  findNearestVertex,
  updateGraphTraffic,
} from "./data/osmGraph.js";

// 6. IMPORT THUẬT TOÁN
import { dijkstra } from "./scripts/algorithms/dijkstra.js";

import { findBusRoute } from "./scripts/routing/busRouting.js";

// 7. IMPORT HIỂN THỊ TUYẾN ĐƯỜNG
import {
  displayRoute,
  displayBusRoute,
  clearRoute,
  getDisplayedRouteSegments,
  hasDisplayedRoute,
  refreshRouteTheme,
  refreshRouteLanguage,
} from "./scripts/routeDisplay.js";

// 8. IMPORT CHI TIẾT HÀNH TRÌNH
import {
  displayJourneyDetails,
  clearJourneyDetails,
  refreshJourneyLanguage,
  startJourneyNavigation,
  updateJourneyNavigation,
  completeJourneyNavigation,
  stopJourneyNavigation,
  getJourneyDisplaySteps,
} from "./scripts/journeyDisplay.js";

// 9. IMPORT LINH VẬT
import {
  initMascotAnimation,
  destroyMascotAnimation,
} from "./scripts/mascotAnimation.js";

// 10. IMPORT CHỦ ĐỀ GIAO DIỆN
import {
  initTheme,
  getCurrentTheme,
  registerThemeMascot,
  subscribeThemeChange,
  refreshThemeLanguage,
  applyAccountTheme,
} from "./scripts/theme.js";

// 11. IMPORT TRANG HOME
import {
  initHome,
  useSavedSchool,
  getHomeProfile,
  getEndpointSavedLocation,
  clearEndpointSavedLocation,
  handleJourneyEndpointChange,
  swapJourneyEndpoints,
  subscribeHomeChange,
  subscribeHomeViewChange,
  subscribeJourneyModeChange,
  isHomePageVisible,
  refreshHomeLanguage,
  applyAccountHomeProfile,
  hasUnsavedHomeChanges,
} from "./scripts/home.js";

// 12. IMPORT LỊCH SỬ TÌM KIẾM
import {
  initSearchHistory,
  findSearchHistory,
  saveJourneySearchHistory,
  getHistorySuggestions,
  mergeHistorySuggestions,
  showSearchHistory,
  hideSearchHistory,
  setActiveHistoryEndpoint,
  refreshSearchHistoryLanguage,
  getSearchHistorySyncData,
  validateHistorySyncData,
  restoreAccountSearchHistory,
  getSearchHistoryModuleStats,
} from "./scripts/searchHistory.js";

// 13. IMPORT DẪN ĐƯỜNG GPS
import {
  initNavigationUI,
  setNavigationRoute,
  startNavigation,
  stopNavigation,
  pauseNavigation,
  clearNavigationRoute,
  configureNavigationReroute,
  getNavigationState,
  getNavigationSummary,
  refreshNavigationUI,
  getNavigationModuleStats,
} from "./scripts/navigation.js";

// 14. IMPORT FIREBASE
import {
  initAccount,
  isSignedIn,
  getCurrentUser,
  getSyncPreferences,
  scheduleAccountSync,
  refreshAccountLanguage,
  getFirebaseStats,
} from "./scripts/firebase.js";

// 15. CẤU HÌNH ỨNG DỤNG
const ASSET_URL = import.meta.env.BASE_URL;

const LANGUAGE_STORAGE_KEY = "pochiLanguage";

const DEFAULT_LANGUAGE = "vi";

const DEFAULT_VEHICLE = "motorcycle";

const DEFAULT_WEIGHT = "distance";

const LOADING_DURATION = 3500;

// Thời gian chờ trước khi tìm gợi ý địa chỉ.
const SUGGESTION_DELAY = 250;

const DIRECT_SEARCH_DELAY = 300;

// Số ký tự tối thiểu để tìm kiếm.
const MIN_SEARCH_LENGTH = 2;

// Giới hạn số gợi ý địa chỉ.
const MAX_SUGGESTIONS = 8;

const MAX_HISTORY_SUGGESTIONS = 3;

// Thời gian lưu đồ thị trong RAM.
const GRAPH_CACHE_DURATION = 10 * 60 * 1000;

// Khoảng cách tối đa từ địa điểm đến đỉnh gần nhất của đồ thị.
const MAX_WAYPOINT_DISTANCE = 300;

// Khoảng cách tìm địa điểm xung quanh tuyến đường.
const MAX_PLACE_ROUTE_DISTANCE = 300;

// Cấu hình tìm tọa độ địa chỉ.
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const GEOCODING_TIMEOUT = 8000;

const GEOCODING_DELAY = 1100;

const GEOCODING_CACHE_DURATION = 10 * 60 * 1000;

const MAX_GEOCODING_CACHE = 50;

// 16. HÀM LẤY PHẦN TỬ HTML
function getElement(id) {
  return document.getElementById(id);
}

function getElements(selector) {
  return Array.from(document.querySelectorAll(selector));
}

// 17. MÀN HÌNH CHỜ
const loadingScreen = getElement("loading-screen");

const loadingMascot =
  getElement("loading-mascot") ||
  loadingScreen?.querySelector(".loading-mascot");

// 18. THANH TIÊU ĐỀ
const languageButton = getElement("language-button");

const homeButton = getElement("home-button");

const headerMascot = getElement("header-mascot");

const headerMascotButton = getElement("header-mascot-button");

const mainContent = getElement("main-content");

// 19. BẢNG TÌM ĐƯỜNG
const searchPanel = getElement("search-panel");

const searchPanelContent = getElement("search-panel-content");

const toggleSearchPanelButton = getElement("toggle-search-panel");

const startInput = getElement("start");

const endInput = getElement("end");

const journeyModeSelect =
  getElement("journey-mode") || getElement("journey-mode-select");

const swapRouteButton = getElement("swap-route-button");

const currentLocationButton = getElement("current-location-button");

const clearStartButton = getElement("clear-start");

const clearEndButton = getElement("clear-end");

// 20. DANH SÁCH GỢI Ý ĐỊA CHỈ
const startSuggestions = getElement("start-address-suggestions");

const endSuggestions = getElement("end-address-suggestions");

const searchHistoryPanel = getElement("search-history-panel");

// 21. PHƯƠNG TIỆN VÀ TRỌNG SỐ
const vehicleMode = getElement("vehicle-mode");

const vehicleSelector = getElement("vehicle-selector");

const vehicleSelectWrapper = getElement("vehicle-select-wrapper");

const vehicleButtons = getElements(".vehicle-button");

const routeMode = getElement("route-mode");

const findRouteButton = getElement("find-route");

// 22. KẾT QUẢ TÌM ĐƯỜNG
const routeResult = getElement("route-result");

const explorePrompt = getElement("explore-prompt");

const explorePlacesButton = getElement("explore-places-button");

const startNavigationButton =
  getElement("start-navigation-button") || getElement("start-navigation");

// 23. CHI TIẾT HÀNH TRÌNH
let journeyDetailsContainer = getElement("journey-details-container");

if (!journeyDetailsContainer) {
  journeyDetailsContainer = document.createElement("div");

  journeyDetailsContainer.id = "journey-details-container";

  journeyDetailsContainer.hidden = true;

  routeResult?.insertAdjacentElement("afterend", journeyDetailsContainer);
}

if (routeResult) {
  routeResult.hidden = true;

  routeResult.setAttribute("role", "status");

  routeResult.setAttribute("aria-live", "polite");
}

// 24. BẢNG KHÁM PHÁ ĐỊA ĐIỂM
const placeModal = getElement("place-modal");

const placeModalOverlay = getElement("place-modal-overlay");

const closePlaceModalButton = getElement("close-place-modal");

const confirmPlaceSelectionButton = getElement("confirm-place-selection");

const exploreTabs = getElement("explore-tabs");

const exploreTabButton = getElement("explore-tab-button");

const stopsTabButton = getElement("stops-tab-button");

const exploreTabPanel = getElement("explore-tab-panel");

const stopsTabPanel = getElement("stops-tab-panel");

// 25. TÌM KIẾM ĐỊA ĐIỂM TRỰC TIẾP
const directPlaceSearchInput = getElement("direct-place-search");

const directPlaceSearchResults = getElement("direct-place-search-results");

const clearDirectSearchButton = getElement("clear-direct-search");

const toggleDirectSearchButton = getElement("toggle-direct-search");

const directSearchContent = getElement("direct-search-content");

// 26. DANH MỤC ĐỊA ĐIỂM
const categorySection = getElement("category-section");

const categoryContent = getElement("category-content");

const toggleCategoryButton = getElement("toggle-category-section");

const placeCategoriesContainer = getElement("place-categories");

const selectedCategoryCount = getElement("selected-category-count");

const clearCategoriesButton = getElement("clear-categories");

const resetCategoryFiltersButton = getElement("reset-category-filters");

// 27. KẾT QUẢ ĐỊA ĐIỂM
const placeResultsSection = getElement("place-results-section");

const placeResultsCount = getElement("place-results-count");

const placeResultsContainer = getElement("place-results");

// 28. DANH SÁCH ĐIỂM DỪNG
const selectedStopsCount = getElement("selected-stops-count");

const selectedStopsList = getElement("selected-stops-list");

const selectedStopsEmpty = getElement("selected-stops-empty");

const stopsStartName = getElement("stops-start-name");

const stopsEndName = getElement("stops-end-name");

const addMoreStopsButton = getElement("add-more-stops");

const selectedStopsSummary = getElement("selected-stops-summary");

const selectedStopsSummaryCount = getElement("selected-stops-summary-count");

// 29. KIỂM TRA HTML BẮT BUỘC
function getMissingMainElements() {
  const requiredElements = {
    startInput,
    endInput,
    vehicleMode,
    routeMode,
    findRouteButton,
    routeResult,
    mainContent,
  };

  return Object.entries(requiredElements)

    .filter(([name, element]) => !element)

    .map(([name]) => name);
}

// 30. NGÔN NGỮ ỨNG DỤNG
function getSavedLanguage() {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY) === "en"
      ? "en"
      : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

let currentLanguage = getSavedLanguage();

// 31. TRẠNG THÁI KHỞI TẠO
let appInitialized = false;

let appEventController = null;

let appInitializationPromise = null;

let loadingTimer = null;

let isApplyingAccountPreferences = false;

let isUpdatingJourneyInputs = false;

let isChangingLanguage = false;

// Lưu các hàm hủy đăng ký sự kiện.
const appSubscriptions = [];

// 32. TRẠNG THÁI ĐIỂM ĐẦU VÀ CUỐI
function createEndpointState(endpoint) {
  return {
    endpoint,

    value: "",

    name: "",

    address: "",

    coordinates: null,

    source: "manual",

    originalSource: null,

    syncEligible: true,

    osmId: null,

    osmType: null,

    revision: 0,
  };
}

const endpointStates = {
  start: createEndpointState("start"),

  end: createEndpointState("end"),
};

// 33. TRẠNG THÁI GỢI Ý ĐỊA CHỈ
function createSuggestionState(endpoint, input, container) {
  return {
    endpoint,

    input,

    container,

    timer: null,

    controller: null,

    requestId: 0,

    suggestions: [],

    activeIndex: -1,

    query: "",

    loading: false,

    composing: false,

    selecting: false,
  };
}

const suggestionStates = {
  start: createSuggestionState("start", startInput, startSuggestions),

  end: createSuggestionState("end", endInput, endSuggestions),
};

// 34. BỘ NHỚ TẠM TỌA ĐỘ
const geocodingCache = new Map();

let lastGeocodingRequestAt = 0;

// 35. TRẠNG THÁI ĐỒ THỊ
let currentGraph = null;

let currentGraphArea = null;

let currentGraphVehicle = null;

let currentGraphCreatedAt = 0;

// 36. TRẠNG THÁI HÀNH TRÌNH
let currentRouteResult = null;

let currentRouteCoordinates = [];

let currentRouteSegments = [];

let currentRouteMessage = null;

let currentRouteOptions = null;

let currentRouteRevision = 0;

let hasFoundRoute = false;

let isSearchingEndpoints = false;

let isCalculatingRoute = false;

let routeRequestId = 0;

let routeRequestController = null;

let routeRecalculateTimer = null;

// 37. TRẠNG THÁI MARKER
let startMarker = null;

let endMarker = null;

// 38. TRẠNG THÁI ĐỊNH VỊ
let isRequestingLocation = false;

let locationRequestId = 0;

let currentLocationCoordinates = null;

let currentLocationValue = "";

// 39. TRẠNG THÁI ĐỊA ĐIỂM
let foundPlaces = [];

let directSearchPlaces = [];

const selectedCategories = new Set();

// Map giữ thứ tự thêm điểm dừng.
const selectedPlaces = new Map();

let placeRequestId = 0;

let placeRequestController = null;

let isSearchingPlaces = false;

// 40. TRẠNG THÁI TÌM KIẾM TRỰC TIẾP
let directSearchTimer = null;

let directSearchController = null;

let directSearchRequestId = 0;

let isDirectSearching = false;

// 41. TRẠNG THÁI BẢNG KHÁM PHÁ
let currentExploreTab = "explore";

let previousExploreFocus = null;

let isDirectSearchExpanded = true;

let isCategoryExpanded = true;

let isSearchPanelExpanded = true;

// 42. TRẠNG THÁI DẪN ĐƯỜNG
let isStartingNavigation = false;

// 43. THÔNG TIN PHƯƠNG TIỆN
const vehicleNames = {
  motorcycle: {
    vi: "Xe máy",
    en: "Motorcycle",
  },

  car: {
    vi: "Ô tô",
    en: "Car",
  },

  bicycle: {
    vi: "Xe đạp",
    en: "Bicycle",
  },

  walking: {
    vi: "Đi bộ",
    en: "Walking",
  },

  bus: {
    vi: "Xe buýt",
    en: "Bus",
  },
};

// 44. THÔNG TIN TRỌNG SỐ
const weightNames = {
  distance: {
    vi: "Quãng đường ngắn nhất",
    en: "Shortest distance",
  },

  time: {
    vi: "Thời gian ngắn nhất",
    en: "Shortest travel time",
  },

  trafficTime: {
    vi: "Thời gian có xét giao thông",
    en: "Estimated traffic-aware time",
  },
};

// 45. HÀM DỊCH NGÔN NGỮ
function translate(vi, en) {
  return currentLanguage === "en" ? en : vi;
}

// 46. LẤY PHƯƠNG TIỆN ĐANG CHỌN
function getSelectedVehicle() {
  const vehicle = vehicleMode?.value || DEFAULT_VEHICLE;

  return Object.hasOwn(vehicleNames, vehicle) ? vehicle : DEFAULT_VEHICLE;
}

// 47. LẤY TRỌNG SỐ ĐANG CHỌN
function getSelectedWeight() {
  const weight = routeMode?.value || DEFAULT_WEIGHT;

  return Object.hasOwn(weightNames, weight) ? weight : DEFAULT_WEIGHT;
}

// 48. LẤY TÊN PHƯƠNG TIỆN
function getVehicleName(vehicle = getSelectedVehicle()) {
  const names = vehicleNames[vehicle] || vehicleNames[DEFAULT_VEHICLE];

  return names[currentLanguage];
}

// 49. LẤY TÊN TRỌNG SỐ
function getWeightName(weight = getSelectedWeight()) {
  const names = weightNames[weight] || weightNames[DEFAULT_WEIGHT];

  return names[currentLanguage];
}

// 50. LẤY ICON PHƯƠNG TIỆN
function getVehicleIcon(vehicle = getSelectedVehicle()) {
  const validVehicle = Object.hasOwn(vehicleNames, vehicle)
    ? vehicle
    : DEFAULT_VEHICLE;

  return `${ASSET_URL}assets/icons/vehicles/` + `${validVehicle}.webp`;
}

// 51. KIỂM TRA TỌA ĐỘ
function isValidPoint(point) {
  return Boolean(
    point &&
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.latitude) <= 90 &&
    Math.abs(point.longitude) <= 180,
  );
}

// 52. SAO CHÉP TỌA ĐỘ
function cloneCoordinates(point) {
  if (!isValidPoint(point)) {
    return null;
  }

  return {
    latitude: point.latitude,

    longitude: point.longitude,
  };
}

// 53. CHUẨN HÓA ĐỊA CHỈ
function normalizeAddress(value) {
  return String(value ?? "")
    .normalize("NFC")

    .trim()

    .replace(/\s+/g, " ")

    .toLowerCase();
}

// 54. SO SÁNH ĐỊA CHỈ
function areAddressesEqual(first, second) {
  const firstAddress = normalizeAddress(first);

  const secondAddress = normalizeAddress(second);

  return Boolean(firstAddress && firstAddress === secondAddress);
}

// 55. SO SÁNH TỌA ĐỘ
function areCoordinatesEqual(first, second, tolerance = 1) {
  if (!isValidPoint(first) || !isValidPoint(second)) {
    return false;
  }

  return (
    calculateDistance(
      first.latitude,
      first.longitude,
      second.latitude,
      second.longitude,
    ) <= tolerance
  );
}

// 56. KIỂM TRA PHẠM VI ĐỒ THỊ
function isAreaInside(newArea, oldArea) {
  if (!newArea || !oldArea) {
    return false;
  }

  return (
    newArea.south >= oldArea.south &&
    newArea.west >= oldArea.west &&
    newArea.north <= oldArea.north &&
    newArea.east <= oldArea.east
  );
}

// 57. TẠO PHẦN TỬ VĂN BẢN
function createTextElement(tag, className = "", content = "") {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  element.textContent = String(content ?? "");

  return element;
}

// 58. CẬP NHẬT VĂN BẢN
function setText(element, content) {
  if (!element) {
    return;
  }

  const value = String(content ?? "");

  if (element.textContent !== value) {
    element.textContent = value;
  }
}

// 59. HIỂN THỊ HOẶC ẨN
function setVisible(element, visible) {
  if (!element) {
    return;
  }

  element.hidden = !visible;

  element.classList.toggle("is-hidden", !visible);
}

// 60. BẬT HOẶC TẮT NÚT
function setButtonEnabled(button, enabled) {
  if (!button) {
    return;
  }

  button.disabled = !enabled;

  button.setAttribute("aria-disabled", String(!enabled));
}

// 61. TẠO HÌNH ẢNH ICON
function createIconImage(source, className = "", alt = "") {
  const image = document.createElement("img");

  image.src = source;

  image.alt = alt;

  image.className = className;

  image.decoding = "async";

  image.draggable = false;

  return image;
}

// 62. CHỜ TRÌNH DUYỆT HIỂN THỊ
function waitForBrowser() {
  return new Promise((resolve) => {
    if (document.hidden) {
      setTimeout(resolve, 0);
    } else {
      requestAnimationFrame(() => resolve());
    }
  });
}

// 63. HÀM CHỜ
function delay(milliseconds) {
  return new Promise((resolve) => {
    setTimeout(
      resolve,

      Math.max(0, milliseconds),
    );
  });
}

// 64. KIỂM TRA YÊU CẦU ĐÃ HỦY
function isAbortError(error) {
  return error?.name === "AbortError";
}

// 65. KIỂM TRA YÊU CẦU TÌM ĐƯỜNG
function isCurrentRouteRequest(requestId, signal) {
  return requestId === routeRequestId && signal?.aborted !== true;
}

// 66. HỦY YÊU CẦU TÌM ĐƯỜNG
function cancelRouteRequest() {
  routeRequestId++;

  routeRequestController?.abort();

  routeRequestController = null;

  isSearchingEndpoints = false;

  isCalculatingRoute = false;

  if (routeRecalculateTimer !== null) {
    clearTimeout(routeRecalculateTimer);

    routeRecalculateTimer = null;
  }
}

// 67. TẠO YÊU CẦU TÌM ĐƯỜNG MỚI
function createRouteRequest() {
  cancelRouteRequest();

  routeRequestController = new AbortController();

  return {
    id: routeRequestId,

    signal: routeRequestController.signal,
  };
}

// 68. HỦY YÊU CẦU TÌM ĐỊA ĐIỂM
function cancelPlaceRequest() {
  placeRequestId++;

  placeRequestController?.abort();

  placeRequestController = null;

  isSearchingPlaces = false;
}

// 69. HỦY TÌM KIẾM TRỰC TIẾP
function cancelDirectSearch() {
  directSearchRequestId++;

  directSearchController?.abort();

  directSearchController = null;

  if (directSearchTimer !== null) {
    clearTimeout(directSearchTimer);

    directSearchTimer = null;
  }

  isDirectSearching = false;
}

// 70. HỦY GỢI Ý ĐỊA CHỈ
function cancelEndpointSuggestions(endpoint) {
  const state = suggestionStates[endpoint];

  if (!state) {
    return;
  }

  state.requestId++;

  state.controller?.abort();

  state.controller = null;

  if (state.timer !== null) {
    clearTimeout(state.timer);

    state.timer = null;
  }

  state.loading = false;
}

// 71. HỦY TOÀN BỘ GỢI Ý
function cancelAllSuggestions() {
  cancelEndpointSuggestions("start");

  cancelEndpointSuggestions("end");
}

// 72. HỦY CÁC TÁC VỤ TÌM KIẾM
function cancelSearchOperations() {
  cancelRouteRequest();

  cancelPlaceRequest();

  cancelDirectSearch();

  cancelAllSuggestions();

  locationRequestId++;

  isRequestingLocation = false;
}

// 73. LƯU HÀM HỦY ĐĂNG KÝ
function registerAppSubscription(unsubscribe) {
  if (typeof unsubscribe === "function") {
    appSubscriptions.push(unsubscribe);
  }
}

// 74. GIẢI PHÓNG ĐĂNG KÝ
function clearAppSubscriptions() {
  for (const unsubscribe of appSubscriptions.splice(0)) {
    try {
      unsubscribe();
    } catch (error) {
      console.warn("PochiMap - Lỗi giải phóng sự kiện:", error);
    }
  }
}

// 75. CẬP NHẬT NHÃN NÚT
// Giữ nguyên SVG và hình ảnh
function setButtonLabel(button, value) {
  if (!button) return;

  const label = button.querySelector(
    "[data-button-label], .button-label, .button-text",
  );

  if (label) {
    setText(label, value);
    return;
  }

  const textNode = Array.from(button.childNodes).find(
    (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
  );

  if (textNode) {
    textNode.textContent = ` ${value} `;
  } else {
    const span = document.createElement("span");

    span.dataset.buttonLabel = "";

    span.textContent = value;

    button.appendChild(span);
  }
}

// 76. CẬP NHẬT THUỘC TÍNH NGÔN NGỮ
function translateElementAttribute(element, attribute) {
  const value = element.getAttribute(`data-${attribute}-${currentLanguage}`);

  if (value !== null) {
    element.setAttribute(attribute, value);
  }
}

// 77. DỊCH NỘI DUNG HTML
function translateStaticElements() {
  document.querySelectorAll("[data-vi][data-en]").forEach((element) => {
    // Nội dung động được cập nhật bởi các hàm riêng.
    if (
      element === routeResult ||
      element === journeyDetailsContainer ||
      journeyDetailsContainer?.contains(element)
    ) {
      return;
    }

    const value = element.getAttribute(`data-${currentLanguage}`);

    if (value === null) return;

    // Không xóa hình ảnh hoặc SVG khi chuyển đổi ngôn ngữ.
    if (element.childElementCount === 0) {
      setText(element, value);
    } else if (element.matches("button, a")) {
      setButtonLabel(element, value);
    } else {
      const label = element.querySelector(
        "[data-translation-label], [data-button-label]",
      );

      if (label) {
        setText(label, value);
      } else {
        const textNode = Array.from(element.childNodes).find(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
        );

        if (textNode) {
          textNode.textContent = ` ${value} `;
        }
      }
    }
  });

  const attributes = ["placeholder", "title", "aria-label", "alt"];

  for (const attribute of attributes) {
    document
      .querySelectorAll(`[data-${attribute}-vi][data-${attribute}-en]`)
      .forEach((element) => {
        translateElementAttribute(element, attribute);
      });
  }
}

// 78. LƯU NGÔN NGỮ
function saveLanguage(language) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);

    return true;
  } catch {
    console.warn("PochiMap - Không thể lưu ngôn ngữ.");

    return false;
  }
}

// 79. CẬP NHẬT NÚT NGÔN NGỮ
function updateLanguageButton() {
  if (!languageButton) return;

  setButtonLabel(
    languageButton,

    translate("VI | EN", "EN | VI"),
  );

  const label = translate("Chuyển sang tiếng Anh", "Switch to Vietnamese");

  languageButton.title = label;

  languageButton.setAttribute("aria-label", label);

  languageButton.dataset.language = currentLanguage;
}

// 80. CẬP NHẬT NGÔN NGỮ CÁC MODULE
function refreshModuleLanguages() {
  refreshThemeLanguage(currentLanguage);

  refreshHomeLanguage(currentLanguage);

  refreshMapLanguage(currentLanguage);

  refreshSearchHistoryLanguage();

  refreshNavigationUI(currentLanguage);

  refreshAccountLanguage(currentLanguage);
}

// 81. CẬP NHẬT NGÔN NGỮ DỮ LIỆU ĐỘNG
function refreshDynamicLanguage() {
  updateVehicleButtons();

  updateSelectedCategoryCount();

  renderPlaceCategories();

  renderPlaceResults(foundPlaces);

  renderDirectSearchResults();

  renderSelectedStops();

  renderEndpointSuggestions("start");

  renderEndpointSuggestions("end");

  updateClearButtons();

  updateExploreTabs();

  if (currentRouteResult && hasFoundRoute) {
    refreshRouteLanguage(map, currentLanguage);

    refreshJourneyLanguage(journeyDetailsContainer, currentLanguage);

    updateEndpointMarkers();
  }

  if (currentRouteResult && hasFoundRoute) {
    showRouteResult(currentRouteResult);
  }
}

// 82. CHUYỂN ĐỔI NGÔN NGỮ
function changeLanguage(language, options = {}) {
  if (isChangingLanguage) {
    return false;
  }

  const nextLanguage = language === "en" ? "en" : "vi";

  const previousLanguage = currentLanguage;

  const changed = nextLanguage !== previousLanguage;

  if (!changed && !options.force) {
    return true;
  }

  isChangingLanguage = true;

  try {
    currentLanguage = nextLanguage;

    document.documentElement.lang = currentLanguage;

    translateStaticElements();

    updateLanguageButton();

    refreshModuleLanguages();

    if (appInitialized) {
      refreshDynamicLanguage();
    }

    if (options.save !== false) {
      saveLanguage(currentLanguage);
    }

    if (
      changed &&
      options.source !== "account" &&
      options.source !== "storage" &&
      options.source !== "initialization" &&
      !isApplyingAccountPreferences
    ) {
      markAccountPreferencesChanged("appearance");
    }

    return true;
  } finally {
    isChangingLanguage = false;
  }
}

// 83. ĐĂNG KÝ NÚT NGÔN NGỮ
function setupLanguageEvents(signal) {
  languageButton?.addEventListener(
    "click",
    () => {
      changeLanguage(
        currentLanguage === "vi" ? "en" : "vi",

        {
          source: "user",
        },
      );
    },
    { signal },
  );

  // Cập nhật ngôn ngữ khi người dùng thay đổi tại một tab khác.
  window.addEventListener(
    "storage",
    (event) => {
      if (event.key !== LANGUAGE_STORAGE_KEY) {
        return;
      }

      changeLanguage(
        event.newValue,

        {
          save: false,

          source: "storage",
        },
      );
    },
    { signal },
  );
}

// 84. ẨN MÀN HÌNH CHỜ
function hideLoadingScreen() {
  if (loadingTimer !== null) {
    clearTimeout(loadingTimer);

    loadingTimer = null;
  }

  if (!loadingScreen) return;

  setVisible(loadingScreen, false);

  loadingScreen.setAttribute("aria-busy", "false");
}

// 85. KHỞI TẠO MÀN HÌNH CHỜ
function setupLoadingScreen() {
  if (!loadingScreen) return;

  if (loadingTimer !== null) {
    clearTimeout(loadingTimer);
  }

  loadingScreen.setAttribute("aria-busy", "true");

  setVisible(loadingScreen, true);

  loadingTimer = setTimeout(hideLoadingScreen, LOADING_DURATION);
}

// 86. KHỞI TẠO LINH VẬT
function setupMascots() {
  if (loadingMascot) {
    registerThemeMascot(loadingMascot);
  }

  if (headerMascot) {
    registerThemeMascot(headerMascot);

    const initialized = initMascotAnimation(
      headerMascot,
      headerMascotButton || headerMascot,
      getCurrentTheme(),
    );

    // Mở khóa nút sau khi khởi tạo thành công.
    if (headerMascotButton && initialized) {
      headerMascotButton.disabled = false;
    }
  }

  // Linh vật trang Home do home.js quản lý, không khởi tạo lại.
}

// 87. GIẢI PHÓNG LINH VẬT
function destroyAppMascots() {
  if (headerMascot) {
    destroyMascotAnimation(headerMascot);
  }
}

// 88. XỬ LÝ THAY ĐỔI CHỦ ĐỀ
function handleAppThemeChange(detail) {
  if (!detail) return;

  // Đổi màu tuyến đường hiện có.
  // Không chạy lại Dijkstra.

  if (currentRouteResult && hasDisplayedRoute(map)) {
    refreshRouteTheme(map, getCurrentTheme());
  }

  // Đánh dấu thay đổi giao diện để người dùng có thể đồng bộ.
  if (
    detail.changed !== false &&
    detail.source !== "account" &&
    detail.source !== "storage" &&
    detail.source !== "initialization" &&
    !isApplyingAccountPreferences
  ) {
    markAccountPreferencesChanged("appearance");
  }
}

// 89. KHỞI TẠO CHỦ ĐỀ
function setupTheme() {
  initTheme({
    notify: false,
  });

  setupMascots();

  registerAppSubscription(subscribeThemeChange(handleAppThemeChange));
}

// 90. CẬP NHẬT KÍCH THƯỚC BẢN ĐỒ
function refreshMapLayout() {
  if (isHomePageVisible()) {
    return;
  }

  requestAnimationFrame(() => {
    if (isHomePageVisible()) {
      return;
    }

    map.invalidateSize({
      pan: false,

      animate: false,
    });

    updateMapSize();
  });
}

// 91. CẬP NHẬT NÚT HOME
function updateHomeButton() {
  if (!homeButton) return;

  const visible = isHomePageVisible();

  homeButton.classList.toggle("active", visible);

  if (visible) {
    homeButton.setAttribute("aria-current", "page");
  } else {
    homeButton.removeAttribute("aria-current");
  }
}

// 92. XỬ LÝ CHUYỂN TRANG HOME
function handleHomeViewChange(detail) {
  updateHomeButton();

  if (detail?.isHomeVisible) {
    cancelAllSuggestions();

    hideEndpointSuggestions("start");
    hideEndpointSuggestions("end");
    hideSearchHistory();

    closePlaceModal({
      restoreFocus: false,
    });

    const navigation = getNavigationState();

    if (navigation?.active && !navigation.paused) {
      pauseNavigation();
    }

    updateRouteButtonState();

    return;
  }

  synchronizeSavedEndpoints();

  refreshMapLayout();

  updateClearButtons();
  updateVehicleButtons();
  updateEndpointMarkers();
  updateRouteButtonState();

  refreshNavigationUI(currentLanguage);
}
// 93. TẠO DỮ LIỆU ĐỊA CHỈ HOME
function createSavedEndpointState(endpoint, location, value) {
  const previous = endpointStates[endpoint];

  const state = createEndpointState(endpoint);

  const type = location?.type;

  state.value = String(value || "");

  state.name = location?.name || state.value;

  state.address = location?.address || state.value;

  state.coordinates = cloneCoordinates(location);

  state.source =
    type === "school"
      ? "saved-school"
      : type === "home"
        ? "saved-home"
        : "manual";

  state.originalSource = state.source;

  state.syncEligible = false;

  state.osmId = location?.osmId ?? null;

  state.osmType = location?.osmType ?? null;

  state.revision = previous.revision + 1;

  return state;
}

// 94. ĐỒNG BỘ ĐỊA CHỈ TỪ HOME
function synchronizeSavedEndpoints() {
  let changed = false;

  for (const endpoint of ["start", "end"]) {
    const input = endpoint === "start" ? startInput : endInput;

    if (!input) continue;

    const previous = endpointStates[endpoint];

    const value = input.value.trim();

    const location = getEndpointSavedLocation(endpoint);

    if (location) {
      const next = createSavedEndpointState(endpoint, location, value);

      const same =
        previous.value === next.value &&
        previous.source === next.source &&
        areCoordinatesEqual(previous.coordinates, next.coordinates);

      if (!same) {
        endpointStates[endpoint] = next;

        changed = true;
      }

      continue;
    }

    const wasSaved =
      previous.source === "saved-home" || previous.source === "saved-school";

    // Giữ tọa độ thủ công hoặc GPS nếu nội dung ô nhập không đổi.
    if (previous.value === value && !wasSaved) {
      continue;
    }

    endpointStates[endpoint] = {
      ...createEndpointState(endpoint),

      value,

      name: value,

      address: value,

      revision: previous.revision + 1,
    };

    changed = true;
  }

  return changed;
}

// 95. ĐẢO THỨ TỰ ĐIỂM DỪNG
function reverseSelectedStops() {
  const entries = Array.from(selectedPlaces.entries()).reverse();

  selectedPlaces.clear();

  for (const [id, place] of entries) {
    selectedPlaces.set(id, place);
  }
}

// 96. ĐẢO TRẠNG THÁI ĐIỂM ĐẦU/CUỐI
function swapEndpointStates() {
  const previousStart = endpointStates.start;

  const previousEnd = endpointStates.end;

  endpointStates.start = {
    ...previousEnd,

    endpoint: "start",

    coordinates: cloneCoordinates(previousEnd.coordinates),

    revision: previousStart.revision + 1,
  };

  endpointStates.end = {
    ...previousStart,

    endpoint: "end",

    coordinates: cloneCoordinates(previousStart.coordinates),

    revision: previousEnd.revision + 1,
  };
}

// 97. KIỂM TRA ĐỦ ĐỊA CHỈ
function hasBothEndpoints() {
  return Boolean(startInput?.value.trim() && endInput?.value.trim());
}

// 98. XỬ LÝ THAY ĐỔI HÀNH TRÌNH
function handleAppJourneyModeChange(detail) {
  if (!detail || isUpdatingJourneyInputs) {
    return;
  }

  isUpdatingJourneyInputs = true;

  try {
    const hadRoute = hasFoundRoute || Boolean(currentRouteResult);

    if (detail.swapped === true) {
      swapEndpointStates();
    }

    if (detail.reverseStops === true) {
      reverseSelectedStops();
    }

    const changed = synchronizeSavedEndpoints();

    if (changed || detail.swapped === true || detail.inputsChanged === true) {
      cancelSearchOperations();

      hideEndpointSuggestions("start");

      hideEndpointSuggestions("end");

      hideSearchHistory();

      // Tuyến đường cũ không còn phù hợp với địa chỉ mới.
      invalidateCurrentRoute({
        keepStops: true,

        keepCategories: true,
      });

      if (hadRoute && hasBothEndpoints() && !isHomePageVisible()) {
        scheduleRouteRecalculation("journey-mode");
      }
    }

    updateClearButtons();

    renderSelectedStops();

    updateEndpointMarkers();
  } finally {
    isUpdatingJourneyInputs = false;
  }
}

// 99. XỬ LÝ THAY ĐỔI HỒ SƠ HOME
function handleAppHomeChange(detail) {
  if (!detail) return;

  const hadRoute = hasFoundRoute || Boolean(currentRouteResult);

  const changed = synchronizeSavedEndpoints();

  if (changed) {
    cancelSearchOperations();

    invalidateCurrentRoute({
      keepStops: true,

      keepCategories: true,
    });

    updateClearButtons();

    renderSelectedStops();

    updateEndpointMarkers();

    if (hadRoute && hasBothEndpoints() && !isHomePageVisible()) {
      scheduleRouteRecalculation("home-profile");
    }
  }

  if (
    detail.source !== "account" &&
    detail.source !== "storage" &&
    detail.source !== "initialization" &&
    !isApplyingAccountPreferences
  ) {
    markAccountPreferencesChanged("locations");
  }
}

// LƯU VÀ KHÔI PHỤC ĐIỂM ĐẾN
const DESTINATION_STORAGE_KEY = "pochiDestination";

function saveDestination() {
  try {
    const value = endInput?.value.trim() || "";

    if (value) {
      localStorage.setItem(DESTINATION_STORAGE_KEY, value);
    } else {
      localStorage.removeItem(DESTINATION_STORAGE_KEY);
    }
  } catch (error) {
    console.warn("Không thể lưu điểm đến:", error);
  }
}

function restoreDestination() {
  if (!endInput || isHomePageVisible()) return;

  try {
    const value = localStorage.getItem(DESTINATION_STORAGE_KEY)?.trim();

    if (value) {
      if (endInput.value.trim() !== value) {
        endInput.value = value;
        clearEndpointSavedLocation("end");
        resetEndpointState("end", value);
        handleJourneyEndpointChange("end");
      }
    } else {
      useSavedSchool("end", { notify: false });
    }

    synchronizeSavedEndpoints();
    updateClearButtons();
    updateEndpointMarkers();
  } catch (error) {
    console.warn("Không thể khôi phục điểm đến:", error);
  }
}

// 100. KHỞI TẠO TRANG HOME
function setupHome() {
  // Home quản lý việc lưu nhà/trường và chuyển chế độ hành trình.
  // main.js quản lý sự kiện nhập địa chỉ và đổi chiều.
  const result = initHome({
    bindSwap: false,
    bindJourneyInputs: false,
  });

  if (!result?.success) {
    console.warn(
      "PochiMap - Không thể khởi tạo Home:",
      result?.missingElements || [],
    );

    return false;
  }

  registerAppSubscription(subscribeHomeChange(handleAppHomeChange));

  registerAppSubscription(subscribeHomeViewChange(handleHomeViewChange));

  registerAppSubscription(
    subscribeJourneyModeChange(handleAppJourneyModeChange),
  );

  synchronizeSavedEndpoints();

  restoreDestination();

  updateHomeButton();

  return true;
}

// 101. KIỂM TRA ĐANG DẪN ĐƯỜNG
function isNavigationActive() {
  const state = getNavigationState();

  return Boolean(state?.active);
}

// 102. CẬP NHẬT NÚT PHƯƠNG TIỆN
function updateVehicleButtons() {
  const selectedVehicle = getSelectedVehicle();

  for (const button of vehicleButtons) {
    const vehicle = button.dataset.vehicle;

    const selected = vehicle === selectedVehicle;

    button.classList.toggle("active", selected);

    button.classList.toggle("is-selected", selected);

    button.setAttribute("aria-pressed", String(selected));

    if (vehicleNames[vehicle]) {
      const name = getVehicleName(vehicle);

      button.title = name;

      button.setAttribute("aria-label", name);
    }
  }
}

// 103. CHỌN PHƯƠNG TIỆN
function selectVehicle(vehicle) {
  if (!vehicleMode || !Object.hasOwn(vehicleNames, vehicle)) {
    return false;
  }

  if (isNavigationActive()) {
    return false;
  }

  if (vehicleMode.value === vehicle) {
    return true;
  }

  vehicleMode.value = vehicle;

  // Kiểm tra option thực sự tồn tại.
  if (vehicleMode.value !== vehicle) {
    return false;
  }

  vehicleMode.dispatchEvent(
    new Event("change", {
      bubbles: true,
    }),
  );

  return true;
}

// 104. XỬ LÝ ĐỔI PHƯƠNG TIỆN
function handleVehicleChange() {
  const vehicle = getSelectedVehicle();

  if (isNavigationActive()) {
    if (currentRouteResult?.vehicle) {
      vehicleMode.value = currentRouteResult.vehicle;
    }

    updateVehicleButtons();

    return;
  }

  const hadRoute =
    hasFoundRoute ||
    Boolean(currentRouteResult) ||
    isCalculatingRoute ||
    isSearchingEndpoints;

  cancelRouteRequest();

  cancelPlaceRequest();

  if (currentGraphVehicle !== vehicle) {
    currentGraph = null;

    currentGraphArea = null;

    currentGraphVehicle = null;

    currentGraphCreatedAt = 0;
  }

  updateVehicleButtons();

  invalidateCurrentRoute({
    keepStops: true,

    keepCategories: true,
  });

  if (hadRoute && hasBothEndpoints()) {
    scheduleRouteRecalculation("vehicle");
  }
}

// 105. KHỞI TẠO THANH PHƯƠNG TIỆN
function setupVehicleSelector(signal) {
  if (!vehicleMode) return;

  if (!Object.hasOwn(vehicleNames, vehicleMode.value)) {
    vehicleMode.value = DEFAULT_VEHICLE;
  }

  for (const button of vehicleButtons) {
    button.addEventListener(
      "click",
      () => {
        selectVehicle(button.dataset.vehicle);
      },
      { signal },
    );
  }

  vehicleMode.addEventListener("change", handleVehicleChange, { signal });

  if (vehicleSelector && vehicleButtons.length > 0) {
    setVisible(vehicleSelector, true);

    setVisible(vehicleSelectWrapper, false);
  }

  updateVehicleButtons();
}

// 106. XỬ LÝ ĐỔI TRỌNG SỐ
function handleRouteModeChange() {
  if (isNavigationActive()) {
    if (currentRouteResult?.weight) {
      routeMode.value = currentRouteResult.weight;
    }

    return;
  }

  const hadRoute =
    hasFoundRoute ||
    Boolean(currentRouteResult) ||
    isCalculatingRoute ||
    isSearchingEndpoints;

  cancelRouteRequest();

  cancelPlaceRequest();

  // Giữ lại đồ thị vì chỉ thay đổi trọng số sử dụng trong Dijkstra.
  invalidateCurrentRoute({
    keepStops: true,

    keepCategories: true,
  });

  if (hadRoute && hasBothEndpoints()) {
    scheduleRouteRecalculation("weight");
  }
}

// 107. KHỞI TẠO CHẾ ĐỘ TÌM ĐƯỜNG
function setupRouteMode(signal) {
  if (!routeMode) return;

  if (!Object.hasOwn(weightNames, routeMode.value)) {
    routeMode.value = DEFAULT_WEIGHT;
  }

  routeMode.addEventListener("change", handleRouteModeChange, { signal });
}

// 108. BẬT/TẮT BẢNG TÌM ĐƯỜNG
function setSearchPanelExpanded(expanded) {
  isSearchPanelExpanded = Boolean(expanded);

  setVisible(searchPanelContent, isSearchPanelExpanded);

  searchPanel?.classList.toggle(
    "is-collapsed",

    !isSearchPanelExpanded,
  );

  if (toggleSearchPanelButton) {
    toggleSearchPanelButton.setAttribute(
      "aria-expanded",

      String(isSearchPanelExpanded),
    );

    const label = isSearchPanelExpanded
      ? translate("Thu gọn bảng tìm đường", "Collapse search panel")
      : translate("Mở rộng bảng tìm đường", "Expand search panel");

    toggleSearchPanelButton.title = label;

    toggleSearchPanelButton.setAttribute("aria-label", label);
  }

  if (!isSearchPanelExpanded) {
    cancelAllSuggestions();

    hideEndpointSuggestions("start");

    hideEndpointSuggestions("end");

    hideSearchHistory();
  }

  refreshMapLayout();
}

// 109. KHỞI TẠO BẢNG TÌM ĐƯỜNG
function setupSearchPanel(signal) {
  if (!searchPanel || !searchPanelContent) {
    return;
  }

  toggleSearchPanelButton?.addEventListener(
    "click",
    () => {
      setSearchPanelExpanded(!isSearchPanelExpanded);
    },
    { signal },
  );

  setSearchPanelExpanded(!searchPanelContent.hidden);
}

// 110. XỬ LÝ THAY ĐỔI KÍCH THƯỚC
let layoutResizeTimer = null;

function setupLayoutEvents(signal) {
  window.addEventListener(
    "resize",
    () => {
      if (layoutResizeTimer !== null) {
        clearTimeout(layoutResizeTimer);
      }

      layoutResizeTimer = setTimeout(() => {
        layoutResizeTimer = null;

        refreshMapLayout();
      }, 150);
    },
    { signal },
  );

  document.addEventListener("fullscreenchange", refreshMapLayout, { signal });

  window.addEventListener("pageshow", refreshMapLayout, { signal });

  signal.addEventListener(
    "abort",
    () => {
      if (layoutResizeTimer !== null) {
        clearTimeout(layoutResizeTimer);

        layoutResizeTimer = null;
      }
    },
    { once: true },
  );
}

// 111. CẬP NHẬT ĐIỀU KHIỂN
function updateNavigationControlLock() {
  const locked = isNavigationActive() || isStartingNavigation;

  for (const button of vehicleButtons) {
    setButtonEnabled(button, !locked);
  }

  setButtonEnabled(vehicleMode, !locked);

  setButtonEnabled(routeMode, !locked);

  setButtonEnabled(swapRouteButton, !locked);

  setButtonEnabled(journeyModeSelect, !locked);

  setButtonEnabled(currentLocationButton, !locked && !isRequestingLocation);

  setButtonEnabled(clearStartButton, !locked);

  setButtonEnabled(clearEndButton, !locked);

  if (startInput) {
    startInput.readOnly = locked;
  }

  if (endInput) {
    endInput.readOnly = locked;
  }

  updateRouteButtonState();
}

// 112. KHỞI TẠO GIAO DIỆN CHUNG
function setupApplicationInterface(signal) {
  document.documentElement.lang = currentLanguage;

  setupTheme();

  setupLoadingScreen();

  setupHome();

  window.addEventListener("pagehide", saveDestination, {
    signal,
  });
  setupLanguageEvents(signal);

  setupVehicleSelector(signal);

  setupRouteMode(signal);

  setupSearchPanel(signal);

  setupLayoutEvents(signal);

  changeLanguage(
    currentLanguage,

    {
      force: true,

      save: false,

      source: "initialization",
    },
  );

  updateNavigationControlLock();

  updateHomeButton();

  refreshMapLayout();
}

// 113. LẤY Ô NHẬP ĐỊA CHỈ
function getEndpointInput(endpoint) {
  if (endpoint === "start") {
    return startInput;
  }

  if (endpoint === "end") {
    return endInput;
  }

  return null;
}

// 114. LẤY ĐIỂM CÒN LẠI
function getOtherEndpoint(endpoint) {
  return endpoint === "start" ? "end" : "start";
}

// 115. CẬP NHẬT NÚT XÓA
function updateClearButtons() {
  setVisible(clearStartButton, Boolean(startInput?.value.trim()));

  setVisible(clearEndButton, Boolean(endInput?.value.trim()));

  setVisible(
    clearDirectSearchButton,
    Boolean(directPlaceSearchInput?.value.trim()),
  );
}

// 116. KIỂM TRA NGUỒN GPS
function isGPSEndpoint(state) {
  return Boolean(
    state && (state.source === "gps" || state.originalSource === "gps"),
  );
}

// 117. CẬP NHẬT TRẠNG THÁI GPS
function synchronizeGPSState() {
  const state = endpointStates.start;

  if (isGPSEndpoint(state) && isValidPoint(state.coordinates)) {
    currentLocationCoordinates = cloneCoordinates(state.coordinates);

    currentLocationValue = state.value;
  } else {
    currentLocationCoordinates = null;

    currentLocationValue = "";
  }
}

// 118. HỦY YÊU CẦU ĐỊNH VỊ
function cancelLocationRequest() {
  locationRequestId++;

  isRequestingLocation = false;

  currentLocationButton?.classList.remove("is-loading");

  currentLocationButton?.setAttribute("aria-busy", "false");

  updateNavigationControlLock();
}

// 119. CẬP NHẬT ĐỊA CHỈ ĐÃ CHỌN
function setEndpointSelection(endpoint, selection, options = {}) {
  const input = getEndpointInput(endpoint);

  const previous = endpointStates[endpoint];

  if (!input || !previous || !selection || isNavigationActive()) {
    return false;
  }

  const value = String(
    selection.value ||
      selection.label ||
      selection.address ||
      selection.name ||
      "",
  ).trim();

  if (!value) {
    return false;
  }

  const coordinates = cloneCoordinates(selection.coordinates || selection);

  const source = selection.source || "manual";

  const originalSource = selection.originalSource || source;

  const privateSources = [
    "gps",
    "navigation",
    "reroute",
    "saved-home",
    "saved-school",
    "home",
    "school",
    "legacy",
  ];

  const syncEligible =
    selection.syncEligible !== false &&
    !privateSources.includes(source) &&
    !privateSources.includes(originalSource);

  cancelEndpointSuggestions(endpoint);

  if (endpoint === "start") {
    cancelLocationRequest();
  }

  clearEndpointSavedLocation(endpoint);

  endpointStates[endpoint] = {
    endpoint,

    value,

    name: selection.name || value,

    address: selection.address || value,

    coordinates,

    source,

    originalSource,

    syncEligible,

    osmId: selection.osmId ?? null,

    osmType: selection.osmType ?? null,

    revision: previous.revision + 1,
  };

  input.value = value;

  // Không phát sự kiện input giả. Tránh làm mất tọa độ vừa chọn.
  const previousUpdating = isUpdatingJourneyInputs;

  isUpdatingJourneyInputs = true;

  try {
    handleJourneyEndpointChange(endpoint);
  } finally {
    isUpdatingJourneyInputs = previousUpdating;
  }

  synchronizeGPSState();

  hideEndpointSuggestions(endpoint);

  hideSearchHistory();

  if (options.invalidate !== false) {
    cancelRouteRequest();

    cancelPlaceRequest();

    invalidateCurrentRoute({
      keepStops: true,

      keepCategories: true,
    });
  }

  updateClearButtons();

  updateEndpointMarkers();

  renderSelectedStops();

  updateNavigationControlLock();

  if (options.focus !== false) {
    input.focus({
      preventScroll: true,
    });

    input.setSelectionRange(
      input.value.length,

      input.value.length,
    );
  }

  return true;
}

// 120. XÓA TRẠNG THÁI ĐỊA CHỈ
function resetEndpointState(endpoint, value = "") {
  const previous = endpointStates[endpoint];

  if (!previous) {
    return;
  }

  endpointStates[endpoint] = {
    ...createEndpointState(endpoint),

    value,

    name: value,

    address: value,

    revision: previous.revision + 1,
  };
}

// 121. XÓA ĐỊA CHỈ
function clearEndpoint(endpoint) {
  const input = getEndpointInput(endpoint);

  if (!input || isNavigationActive()) {
    return false;
  }

  cancelEndpointSuggestions(endpoint);

  if (endpoint === "start") {
    cancelLocationRequest();
  }

  input.value = "";

  handleEndpointInput(endpoint);

  input.focus({
    preventScroll: true,
  });

  return true;
}

// 122. XỬ LÝ NHẬP ĐỊA CHỈ
function handleEndpointInput(endpoint, options = {}) {
  const input = getEndpointInput(endpoint);

  if (!input || isUpdatingJourneyInputs || isNavigationActive()) {
    return;
  }

  const previous = endpointStates[endpoint];

  const value = input.value.trim();

  if (previous.value !== value) {
    if (endpoint === "start") {
      cancelLocationRequest();
    }

    clearEndpointSavedLocation(endpoint);

    resetEndpointState(endpoint, value);

    // Không vô tình biến địa chỉ GPS hoặc lịch sử cũ thành dữ liệu được phép đồng bộ khi chỉnh sửa.
    if (value && (isGPSEndpoint(previous) || previous.syncEligible === false)) {
      endpointStates[endpoint].originalSource =
        previous.originalSource || previous.source;

      endpointStates[endpoint].syncEligible = false;
    }

    const previousUpdating = isUpdatingJourneyInputs;

    isUpdatingJourneyInputs = true;

    try {
      handleJourneyEndpointChange(endpoint);
    } finally {
      isUpdatingJourneyInputs = previousUpdating;
    }

    synchronizeGPSState();

    cancelRouteRequest();

    cancelPlaceRequest();

    invalidateCurrentRoute({
      keepStops: true,

      keepCategories: true,
    });

    updateEndpointMarkers();

    renderSelectedStops();
  }

  updateClearButtons();

  updateNavigationControlLock();

  if (options.search !== false) {
    scheduleEndpointSuggestions(endpoint);
  }
}

// 123. ẨN DANH SÁCH GỢI Ý
function hideEndpointSuggestions(endpoint) {
  const state = suggestionStates[endpoint];

  if (!state) return;

  state.activeIndex = -1;

  setVisible(state.container, false);

  state.input?.setAttribute("aria-expanded", "false");

  state.input?.removeAttribute("aria-activedescendant");
}

// 124. ẨN TOÀN BỘ GỢI Ý
function hideAllEndpointSuggestions() {
  hideEndpointSuggestions("start");

  hideEndpointSuggestions("end");

  hideSearchHistory();
}

// 125. HIỂN THỊ DANH SÁCH GỢI Ý
function showEndpointSuggestions(endpoint) {
  const state = suggestionStates[endpoint];

  if (
    !state?.container ||
    !state.input ||
    isHomePageVisible() ||
    isNavigationActive()
  ) {
    return false;
  }

  hideEndpointSuggestions(getOtherEndpoint(endpoint));

  hideSearchHistory();

  setVisible(state.container, true);

  state.input.setAttribute("aria-expanded", "true");

  return true;
}

// 126. KIỂM TRA GỢI Ý ĐANG MỞ
function isEndpointSuggestionsVisible(endpoint) {
  const container = suggestionStates[endpoint]?.container;

  return Boolean(
    container &&
    !container.hidden &&
    !container.classList.contains("is-hidden"),
  );
}

// 127. TẠO ICON GỢI Ý
function createSuggestionIcon(isHistory = false) {
  const namespace = "http://www.w3.org/2000/svg";

  const svg = document.createElementNS(namespace, "svg");

  svg.setAttribute("viewBox", "0 0 24 24");

  svg.setAttribute("width", "20");

  svg.setAttribute("height", "20");

  svg.setAttribute("fill", "none");

  svg.setAttribute("stroke", "currentColor");

  svg.setAttribute("stroke-width", "1.8");

  svg.setAttribute("stroke-linecap", "round");

  svg.setAttribute("stroke-linejoin", "round");

  svg.setAttribute("aria-hidden", "true");

  const paths = isHistory
    ? ["M3 12a9 9 0 1 1 3 6.7", "M3 4v8h8", "M12 7v5l3 2"]
    : [
        "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z",
        "M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
      ];

  for (const value of paths) {
    const path = document.createElementNS(namespace, "path");

    path.setAttribute("d", value);

    svg.appendChild(path);
  }

  return svg;
}

// 128. TẠO MỘT GỢI Ý ĐỊA CHỈ
function createSuggestionItem(endpoint, suggestion, index) {
  const item = document.createElement("div");

  item.className = "suggestion-item location-suggestion-item";

  item.id = `${endpoint}-suggestion-${index}`;

  item.dataset.suggestionIndex = String(index);

  item.setAttribute("role", "option");

  item.setAttribute("aria-selected", "false");

  const icon = createTextElement("span", "suggestion-icon");

  icon.appendChild(createSuggestionIcon(suggestion.isHistory === true));

  const content = createTextElement("span", "suggestion-content");

  const name = createTextElement(
    "span",
    "suggestion-name",

    suggestion.name || suggestion.label || suggestion.address,
  );

  content.appendChild(name);

  const address = suggestion.address || suggestion.label || "";

  if (address && !areAddressesEqual(address, name.textContent)) {
    content.appendChild(
      createTextElement("span", "suggestion-address", address),
    );
  }

  if (suggestion.isHistory) {
    content.appendChild(
      createTextElement(
        "span",
        "suggestion-source",

        translate("Lịch sử tìm kiếm", "Search history"),
      ),
    );
  }

  item.append(icon, content);

  return item;
}

// 129. HIỂN THỊ TRẠNG THÁI GỢI Ý
function createSuggestionStatus(message, loading = false) {
  const element = createTextElement("div", "suggestion-status", message);

  element.setAttribute("role", "status");

  element.classList.toggle("is-loading", loading);

  return element;
}

// 130. HIỂN THỊ GỢI Ý ĐỊA CHỈ
function renderEndpointSuggestions(endpoint) {
  const state = suggestionStates[endpoint];

  if (!state?.container) {
    return;
  }

  const wasVisible = isEndpointSuggestionsVisible(endpoint);

  const fragment = document.createDocumentFragment();

  state.suggestions.forEach((suggestion, index) => {
    fragment.appendChild(createSuggestionItem(endpoint, suggestion, index));
  });

  if (state.loading) {
    fragment.appendChild(
      createSuggestionStatus(
        translate(
          "Pochi đang tìm địa chỉ...",

          "Pochi is searching for addresses...",
        ),

        true,
      ),
    );
  } else if (
    state.suggestions.length === 0 &&
    state.query.length >= MIN_SEARCH_LENGTH
  ) {
    fragment.appendChild(
      createSuggestionStatus(
        translate(
          "Chưa tìm thấy địa chỉ phù hợp.",

          "No matching addresses found.",
        ),
      ),
    );
  }

  state.container.replaceChildren(fragment);

  state.container.setAttribute("role", "listbox");

  state.container.setAttribute("aria-busy", String(state.loading));

  if (state.activeIndex >= 0) {
    setActiveSuggestionIndex(endpoint, state.activeIndex, false);
  }

  // Đổi ngôn ngữ không tự mở lại danh sách đã đóng.
  if (!wasVisible) {
    hideEndpointSuggestions(endpoint);
  }
}

// 131. ĐÁNH DẤU GỢI Ý ĐANG CHỌN
function setActiveSuggestionIndex(endpoint, index, scroll = true) {
  const state = suggestionStates[endpoint];

  if (!state || state.suggestions.length === 0) {
    return false;
  }

  const length = state.suggestions.length;

  state.activeIndex = Math.max(0, Math.min(index, length - 1));

  const items = state.container.querySelectorAll("[data-suggestion-index]");

  items.forEach((item, itemIndex) => {
    const active = itemIndex === state.activeIndex;

    item.classList.toggle("is-active", active);

    item.setAttribute("aria-selected", String(active));
  });

  const activeItem = items[state.activeIndex];

  if (activeItem) {
    state.input.setAttribute("aria-activedescendant", activeItem.id);

    if (scroll) {
      activeItem.scrollIntoView({
        block: "nearest",
        inline: "nearest",
      });
    }
  }

  return true;
}

// 132. CHỌN GỢI Ý ĐỊA CHỈ
function selectEndpointSuggestion(endpoint, index) {
  const state = suggestionStates[endpoint];

  const suggestion = state?.suggestions[index];

  if (!suggestion || state.selecting) {
    return false;
  }

  state.selecting = true;

  try {
    return setEndpointSelection(
      endpoint,

      {
        ...suggestion,

        source: suggestion.isHistory ? "history" : "suggestion",
      },
    );
  } finally {
    state.selecting = false;
  }
}

// 133. KIỂM TRA YÊU CẦU GỢI Ý
function isCurrentSuggestionRequest(endpoint, requestId, query, signal) {
  const state = suggestionStates[endpoint];

  return Boolean(
    state &&
    state.requestId === requestId &&
    state.input?.value.trim() === query &&
    signal?.aborted !== true &&
    !isHomePageVisible() &&
    !isNavigationActive(),
  );
}

// 134. TẢI GỢI Ý TỪ PHOTON
async function loadEndpointSuggestions(endpoint, query, requestId) {
  const state = suggestionStates[endpoint];

  if (!isCurrentSuggestionRequest(endpoint, requestId, query)) {
    return;
  }

  const controller = new AbortController();

  state.controller = controller;

  state.loading = true;

  renderEndpointSuggestions(endpoint);

  try {
    const remoteSuggestions = await fetchLocationSuggestions(
      query,
      controller.signal,
    );

    console.log("Gợi ý trang tìm đường:", remoteSuggestions);

    if (
      !isCurrentSuggestionRequest(endpoint, requestId, query, controller.signal)
    ) {
      return;
    }

    const mergedSuggestions = mergeHistorySuggestions(
      query,
      remoteSuggestions,
      {
        limit: MAX_SUGGESTIONS,
        historyLimit: MAX_HISTORY_SUGGESTIONS,
      },
    );

    state.suggestions =
      mergedSuggestions.length > 0
        ? mergedSuggestions
        : remoteSuggestions.slice(0, MAX_SUGGESTIONS);

    state.activeIndex = -1;
    state.loading = false;

    renderEndpointSuggestions(endpoint);
    showEndpointSuggestions(endpoint);
  } catch (error) {
    console.error("Lỗi tải gợi ý:", error);
    if (
      !isAbortError(error) &&
      isCurrentSuggestionRequest(endpoint, requestId, query, controller.signal)
    ) {
      // Nếu Photon không hoạt động, vẫn giữ gợi ý lịch sử.
      state.suggestions = getHistorySuggestions(query, MAX_HISTORY_SUGGESTIONS);
    }
  } finally {
    if (state.requestId === requestId) {
      state.loading = false;

      state.controller = null;

      renderEndpointSuggestions(endpoint);
    }
  }
}

// 135. HIỂN THỊ LỊCH SỬ KHI Ô TRỐNG
function showEndpointHistory(endpoint) {
  const input = getEndpointInput(endpoint);

  if (
    !input ||
    input.value.trim() ||
    isNavigationActive() ||
    isHomePageVisible()
  ) {
    hideSearchHistory();

    return false;
  }

  hideEndpointSuggestions("start");
  hideEndpointSuggestions("end");

  setActiveHistoryEndpoint(endpoint);

  if (searchHistoryPanel) {
    searchHistoryPanel.dataset.activeInput = input.id;
  }

  return showSearchHistory();
}

// 136. LÊN LỊCH TÌM GỢI Ý
function scheduleEndpointSuggestions(endpoint) {
  const state = suggestionStates[endpoint];

  if (
    !state?.input ||
    state.composing ||
    state.selecting ||
    isNavigationActive()
  ) {
    return;
  }

  cancelEndpointSuggestions(endpoint);

  const otherEndpoint = getOtherEndpoint(endpoint);

  cancelEndpointSuggestions(otherEndpoint);

  hideEndpointSuggestions(otherEndpoint);

  const query = state.input.value.trim();

  state.query = query;

  state.activeIndex = -1;

  state.suggestions = [];

  if (!query) {
    hideEndpointSuggestions(endpoint);

    showEndpointHistory(endpoint);

    return;
  }

  hideSearchHistory();

  if (query.length < MIN_SEARCH_LENGTH) {
    hideEndpointSuggestions(endpoint);

    return;
  }

  const selected = endpointStates[endpoint];

  // Không tìm lại địa chỉ vừa được chọn nếu tọa độ đã có sẵn.
  if (selected.value === query && isValidPoint(selected.coordinates)) {
    hideEndpointSuggestions(endpoint);

    return;
  }

  state.suggestions = getHistorySuggestions(query, MAX_HISTORY_SUGGESTIONS);

  state.loading = true;

  renderEndpointSuggestions(endpoint);

  showEndpointSuggestions(endpoint);

  const requestId = state.requestId;

  state.timer = setTimeout(() => {
    state.timer = null;

    void loadEndpointSuggestions(endpoint, query, requestId);
  }, SUGGESTION_DELAY);
}

// 137. ĐÓNG GỢI Ý KHI NHẤN RA NGOÀI
function handleAddressOutsideClick(event) {
  const target = event.target;

  if (!(target instanceof Node)) {
    return;
  }

  const insideAddress =
    startInput?.contains(target) ||
    endInput?.contains(target) ||
    startSuggestions?.contains(target) ||
    endSuggestions?.contains(target) ||
    searchHistoryPanel?.contains(target) ||
    clearStartButton?.contains(target) ||
    clearEndButton?.contains(target) ||
    currentLocationButton?.contains(target);

  if (insideAddress) {
    return;
  }

  cancelAllSuggestions();

  hideAllEndpointSuggestions();
}

// 138. CHUYỂN Ô NHẬP BẰNG ENTER
function moveToNextEndpoint(endpoint) {
  hideAllEndpointSuggestions();

  if (endpoint === "start") {
    endInput?.focus();

    return;
  }

  if (
    hasBothEndpoints() &&
    !isNavigationActive() &&
    !isCalculatingRoute &&
    !isSearchingEndpoints
  ) {
    findRouteButton?.click();
  }
}

// 139. ĐIỀU KHIỂN GỢI Ý BẰNG PHÍM
function handleEndpointKeydown(endpoint, event) {
  if (event.isComposing || event.keyCode === 229 || isNavigationActive()) {
    return;
  }

  const state = suggestionStates[endpoint];

  const visible = isEndpointSuggestionsVisible(endpoint);

  switch (event.key) {
    case "ArrowDown":
      if (visible && state.suggestions.length > 0) {
        event.preventDefault();

        setActiveSuggestionIndex(endpoint, state.activeIndex + 1);
      } else if (!state.input.value.trim() && showEndpointHistory(endpoint)) {
        event.preventDefault();

        searchHistoryPanel
          ?.querySelector('[data-history-action="select"]')
          ?.focus();
      }

      break;

    case "ArrowUp":
      if (visible && state.suggestions.length > 0) {
        event.preventDefault();

        setActiveSuggestionIndex(endpoint, state.activeIndex - 1);
      }

      break;

    case "Enter":
      event.preventDefault();

      if (visible && state.activeIndex >= 0) {
        selectEndpointSuggestion(endpoint, state.activeIndex);
      } else {
        moveToNextEndpoint(endpoint);
      }

      break;

    case "Escape":
      cancelEndpointSuggestions(endpoint);

      hideAllEndpointSuggestions();

      break;

    case "Tab":
      cancelEndpointSuggestions(endpoint);

      hideEndpointSuggestions(endpoint);

      break;

    default:
      break;
  }
}

// 140. ĐĂNG KÝ SỰ KIỆN GỢI Ý
function setupEndpointSuggestions(endpoint, signal) {
  const state = suggestionStates[endpoint];

  if (!state?.input || !state.container) {
    return;
  }

  const { input, container } = state;

  // Sử dụng danh sách tùy chỉnh, không sử dụng datalist mặc định.
  input.removeAttribute("list");

  input.setAttribute("autocomplete", "off");

  input.setAttribute("role", "combobox");

  input.setAttribute("aria-autocomplete", "list");

  input.setAttribute("aria-controls", container.id);

  input.setAttribute("aria-expanded", "false");

  input.addEventListener(
    "focus",
    () => {
      setActiveHistoryEndpoint(endpoint);

      if (!input.value.trim()) {
        showEndpointHistory(endpoint);
      }
    },
    { signal },
  );

  input.addEventListener(
    "click",
    () => {
      if (!input.value.trim()) {
        showEndpointHistory(endpoint);
      }
    },
    { signal },
  );

  input.addEventListener(
    "input",
    (event) => {
      handleEndpointInput(
        endpoint,

        {
          search: !event.isComposing && !state.composing,
        },
      );
    },
    { signal },
  );

  input.addEventListener(
    "compositionstart",
    () => {
      state.composing = true;

      cancelEndpointSuggestions(endpoint);

      hideEndpointSuggestions(endpoint);
    },
    { signal },
  );

  input.addEventListener(
    "compositionend",
    () => {
      state.composing = false;

      handleEndpointInput(endpoint);
    },
    { signal },
  );

  input.addEventListener(
    "keydown",
    (event) => {
      handleEndpointKeydown(endpoint, event);
    },
    { signal },
  );

  container.addEventListener(
    "mousedown",
    (event) => {
      if (event.target.closest("[data-suggestion-index]")) {
        // Giữ focus ở ô nhập.
        event.preventDefault();
      }
    },
    { signal },
  );

  container.addEventListener(
    "click",
    (event) => {
      const item = event.target.closest("[data-suggestion-index]");

      if (!item) return;

      const index = Number(item.dataset.suggestionIndex);

      if (Number.isInteger(index)) {
        selectEndpointSuggestion(endpoint, index);
      }
    },
    { signal },
  );

  hideEndpointSuggestions(endpoint);
}

// 141. CHỌN ĐỊA CHỈ TỪ LỊCH SỬ
function handleHistorySelection(selection) {
  if (!selection || isNavigationActive()) {
    return false;
  }

  return setEndpointSelection(
    selection.endpoint,

    {
      ...selection,

      source: "history",
    },
  );
}

// 142. KHỞI TẠO LỊCH SỬ
function setupSearchHistoryInterface() {
  return initSearchHistory({
    elements: {
      startInput,
      endInput,
      panel: searchHistoryPanel,
    },

    visible: false,

    showEndpointButtons: false,

    bindEndpointEvents: false,

    onSelect: handleHistorySelection,

    onChange: (detail) => {
      if (detail.count === 0) {
        hideSearchHistory();
      }

      if (detail.source !== "account" && !isApplyingAccountPreferences) {
        markAccountPreferencesChanged("history");
      }
    },
  });
}

// 143. LẤY TỌA ĐỘ TỪ CACHE
function getCachedCoordinates(address) {
  const key = normalizeAddress(address);

  const entry = geocodingCache.get(key);

  if (!entry) {
    return null;
  }

  if (Date.now() - entry.createdAt > GEOCODING_CACHE_DURATION) {
    geocodingCache.delete(key);

    return null;
  }

  // Đưa dữ liệu vừa dùng xuống cuối Map.
  geocodingCache.delete(key);

  geocodingCache.set(key, entry);

  return cloneCoordinates(entry.coordinates);
}

// 144. LƯU TỌA ĐỘ VÀO CACHE
function cacheCoordinates(address, coordinates) {
  if (!isValidPoint(coordinates)) {
    return false;
  }

  const key = normalizeAddress(address);

  if (!key) {
    return false;
  }

  geocodingCache.delete(key);

  geocodingCache.set(
    key,

    {
      coordinates: cloneCoordinates(coordinates),

      createdAt: Date.now(),
    },
  );

  while (geocodingCache.size > MAX_GEOCODING_CACHE) {
    const oldestKey = geocodingCache.keys().next().value;

    geocodingCache.delete(oldestKey);
  }

  return true;
}

// 145. CHỜ CÓ HỖ TRỢ HỦY
function waitWithSignal(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));

      return;
    }

    const onAbort = () => {
      clearTimeout(timer);

      reject(new DOMException("Aborted", "AbortError"));
    };

    const timer = setTimeout(
      () => {
        signal?.removeEventListener("abort", onAbort);

        resolve();
      },
      Math.max(0, milliseconds),
    );

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

// 146. FETCH JSON CÓ TIMEOUT
async function fetchJSONWithTimeout(url, options = {}) {
  const controller = new AbortController();

  const externalSignal = options.signal;

  let timedOut = false;

  const onAbort = () => {
    controller.abort();
  };

  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener("abort", onAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;

    controller.abort();
  }, options.timeout || GEOCODING_TIMEOUT);

  try {
    const response = await fetch(url, {
      signal: controller.signal,

      headers: {
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      const error = new Error(`HTTP ${response.status}`);

      error.status = response.status;

      throw error;
    }

    return await response.json();
  } catch (error) {
    if (timedOut && !externalSignal?.aborted) {
      const timeoutError = new Error("Request timed out");

      timeoutError.code = "REQUEST_TIMEOUT";

      throw timeoutError;
    }

    throw error;
  } finally {
    clearTimeout(timer);

    externalSignal?.removeEventListener("abort", onAbort);
  }
}

// 147. GIỚI HẠN YÊU CẦU NOMINATIM
let geocodingQueue = Promise.resolve();

function queueGeocodingRequest(task, signal) {
  const request = geocodingQueue.then(async () => {
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const elapsed = Date.now() - lastGeocodingRequestAt;

    const remaining = Math.max(0, GEOCODING_DELAY - elapsed);

    if (remaining > 0) {
      await waitWithSignal(remaining, signal);
    }

    lastGeocodingRequestAt = Date.now();

    return task();
  });

  // Một yêu cầu lỗi không làm hỏng toàn bộ hàng đợi.
  geocodingQueue = request.catch(() => {});

  return request;
}

// 148. TÌM TỌA ĐỘ ĐỊA CHỈ
// Kiểm tra tọa độ trong phạm vi phục vụ
function isWithinServiceArea(point) {
  return (
    isValidPoint(point) &&
    point.latitude >= 10.3 &&
    point.latitude <= 11.3 &&
    point.longitude >= 106.3 &&
    point.longitude <= 107.1
  );
}

async function getCoordinates(address, options = {}) {
  const value = String(address || "").trim();

  if (!value) {
    return null;
  }

  const signal = options.signal;

  if (signal?.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  // Ưu tiên tọa độ người dùng đã chọn
  if (isWithinServiceArea(options.coordinates)) {
    return cloneCoordinates(options.coordinates);
  }

  // Kiểm tra lịch sử tìm kiếm
  const history = findSearchHistory(value);

  if (isWithinServiceArea(history)) {
    return cloneCoordinates(history);
  }

  // Kiểm tra bộ nhớ đệm
  const cached = getCachedCoordinates(value);

  if (isWithinServiceArea(cached)) {
    return cached;
  }

  try {
    // Tìm kiếm bằng hệ thống địa chỉ hiện có
    // Bao gồm dữ liệu cục bộ và API dự phòng
    let location = null;

    // Địa chỉ có số nhà: ưu tiên dữ liệu cục bộ
    if (/^\d/.test(value)) {
      location = await findStreetArea(value, signal);
    }

    // Tìm tên trường học hoặc địa điểm khác
    if (
      !isWithinServiceArea(location) ||
      location.matchType === "nearby" ||
      location.matchType === "street"
    ) {
      const suggestions = await fetchLocationSuggestions(value, signal);

      location =
        suggestions.find(
          (place) =>
            isWithinServiceArea(place) &&
            place.matchType !== "nearby" &&
            place.matchType !== "street",
        ) || null;
    }
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    // Nominatim dự phòng khi không tìm được địa điểm
    if (!isWithinServiceArea(location)) {
      const parameters = new URLSearchParams({
        q: value,
        format: "jsonv2",
        limit: "5",
        countrycodes: "vn",
        viewbox: "106.3,11.3,107.1,10.3",
        bounded: "1",
        "accept-language": currentLanguage,
      });

      const url = `${NOMINATIM_URL}?${parameters}`;

      const data = await queueGeocodingRequest(
        () =>
          fetchJSONWithTimeout(url, {
            signal,
            timeout: GEOCODING_TIMEOUT,
          }),
        signal,
      );

      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      if (Array.isArray(data)) {
        location =
          data
            .map((item) => ({
              latitude: Number(item.lat),
              longitude: Number(item.lon),
              source: "nominatim",
            }))
            .find(isWithinServiceArea) || null;
      }
    }

    // Kiểm tra lại tọa độ
    if (!isWithinServiceArea(location)) {
      return null;
    }

    // Không tự động chọn địa chỉ lân cận hoặc vị trí chung của một con đường
    if (location.matchType === "nearby" || location.matchType === "street") {
      return null;
    }

    const point = {
      latitude: location.latitude,
      longitude: location.longitude,
    };

    cacheCoordinates(value, point);

    console.log("PochiMap - Tọa độ địa chỉ:", {
      address: value,
      latitude: point.latitude,
      longitude: point.longitude,
      source: location.source,
      matchType: location.matchType,
    });

    return point;
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }

    const searchError = new Error("Geocoding unavailable");

    searchError.code = "GEOCODING_UNAVAILABLE";
    searchError.cause = error;

    throw searchError;
  }
}

// 149. XÁC ĐỊNH TỌA ĐỘ MỘT ĐIỂM
async function resolveEndpoint(endpoint, signal) {
  const input = getEndpointInput(endpoint);

  const state = endpointStates[endpoint];

  if (!input || !state) {
    return null;
  }

  const value = input.value.trim();

  if (!value) {
    return null;
  }

  const revision = state.revision;

  const selectedCoordinates = state.value === value ? state.coordinates : null;

  const coordinates = await getCoordinates(
    value,

    {
      coordinates: selectedCoordinates,

      signal,
    },
  );

  if (
    signal?.aborted ||
    endpointStates[endpoint].revision !== revision ||
    input.value.trim() !== value
  ) {
    throw new DOMException("Endpoint changed", "AbortError");
  }

  if (!isValidPoint(coordinates)) {
    return null;
  }

  const nextState = {
    ...state,

    value,

    name: state.name || value,

    address: state.address || value,

    coordinates: cloneCoordinates(coordinates),
  };

  // Nếu dùng lại tọa độ lịch sử cũ, giữ nguồn legacy để không tự động cho phép đồng bộ.

  const history = findSearchHistory(value);

  if (history?.source === "legacy" && state.source === "manual") {
    nextState.originalSource = "legacy";

    nextState.syncEligible = false;
  }

  endpointStates[endpoint] = nextState;

  return {
    ...nextState,

    ...coordinates,
  };
}

// 150. XÁC ĐỊNH HAI ĐIỂM HÀNH TRÌNH
async function resolveJourneyEndpoints(signal) {
  const start = await resolveEndpoint("start", signal);

  if (!start) {
    const error = new Error("Starting point not found");

    error.code = "START_NOT_FOUND";

    throw error;
  }

  const end = await resolveEndpoint("end", signal);

  if (!end) {
    const error = new Error("Destination not found");

    error.code = "END_NOT_FOUND";

    throw error;
  }

  return {
    start,
    end,
  };
}

// 151. LẤY ĐỊA CHỈ TỪ TỌA ĐỘ GPS
async function reverseGeocode(coordinates, signal) {
  if (!isValidPoint(coordinates)) {
    return null;
  }

  const fallback =
    `${coordinates.latitude.toFixed(6)}, ` +
    `${coordinates.longitude.toFixed(6)}`;

  const parameters = new URLSearchParams({
    format: "jsonv2",

    lat: String(coordinates.latitude),

    lon: String(coordinates.longitude),

    "accept-language": currentLanguage,
  });

  const url =
    "https://nominatim.openstreetmap.org/reverse?" + parameters.toString();

  try {
    const data = await queueGeocodingRequest(
      () =>
        fetchJSONWithTimeout(url, {
          signal,

          timeout: 5000,
        }),

      signal,
    );

    return data?.display_name || fallback;
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }

    // GPS vẫn có thể sử dụng khi không lấy được tên đường.

    return fallback;
  }
}

// 152. YÊU CẦU VỊ TRÍ HIỆN TẠI
let gpsAddressController = null;

function getBrowserGPSPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      const error = new Error("Geolocation unavailable");

      error.code = "GPS_UNSUPPORTED";

      reject(error);

      return;
    }

    navigator.geolocation.getCurrentPosition(
      resolve,

      reject,

      {
        enableHighAccuracy: true,

        timeout: 15000,

        maximumAge: 0,
      },
    );
  });
}

// 153. THÔNG BÁO LỖI GPS
function showGPSRequestError(error) {
  let message;

  switch (error?.code) {
    case 1:
      message = translate(
        "Bạn chưa cấp quyền truy cập vị trí.",

        "Location permission was denied.",
      );

      break;

    case 2:
      message = translate(
        "Chưa thể xác định vị trí hiện tại.",

        "Your current location is unavailable.",
      );

      break;

    case 3:
      message = translate(
        "Định vị quá thời gian chờ. Bạn hãy thử lại nhé!",

        "Location request timed out. Please try again.",
      );

      break;

    case "GPS_UNSUPPORTED":
      message = translate(
        "Trình duyệt không hỗ trợ định vị GPS.",

        "Your browser does not support geolocation.",
      );

      break;

    default:
      message = translate(
        "Không thể lấy vị trí hiện tại.",

        "Unable to get your current location.",
      );

      break;
  }

  window.alert(message);
}

// 154. SỬ DỤNG GPS LÀM ĐIỂM ĐẦU
async function useCurrentLocation() {
  if (isRequestingLocation || isNavigationActive()) {
    return false;
  }

  cancelAllSuggestions();

  hideAllEndpointSuggestions();

  cancelRouteRequest();

  gpsAddressController?.abort();

  const controller = new AbortController();

  gpsAddressController = controller;

  const requestId = ++locationRequestId;

  isRequestingLocation = true;

  currentLocationButton?.classList.add("is-loading");

  currentLocationButton?.setAttribute("aria-busy", "true");

  updateNavigationControlLock();

  try {
    const position = await getBrowserGPSPosition();

    if (requestId !== locationRequestId || controller.signal.aborted) {
      return false;
    }

    const coordinates = {
      latitude: position.coords.latitude,

      longitude: position.coords.longitude,
    };

    if (!isValidPoint(coordinates)) {
      throw new Error("Invalid GPS coordinates");
    }

    const address = await reverseGeocode(coordinates, controller.signal);

    if (
      requestId !== locationRequestId ||
      controller.signal.aborted ||
      isHomePageVisible() ||
      isNavigationActive()
    ) {
      return false;
    }

    const selected = setEndpointSelection(
      "start",

      {
        value: address,

        address,

        name: translate(
          "Vị trí hiện tại",

          "Current location",
        ),

        coordinates,

        source: "gps",

        originalSource: "gps",

        syncEligible: false,
      },

      {
        focus: false,
      },
    );

    if (!selected) {
      return false;
    }

    updateUserLocation(
      coordinates.latitude,

      coordinates.longitude,

      {
        follow: true,

        zoom: 18,

        accuracy: position.coords.accuracy,

        heading: position.coords.heading,

        speed: position.coords.speed,
      },
    );

    synchronizeGPSState();

    return true;
  } catch (error) {
    if (!isAbortError(error) && requestId === locationRequestId) {
      showGPSRequestError(error);
    }

    return false;
  } finally {
    if (gpsAddressController === controller) {
      gpsAddressController = null;

      isRequestingLocation = false;

      currentLocationButton?.classList.remove("is-loading");

      currentLocationButton?.setAttribute("aria-busy", "false");

      updateNavigationControlLock();
    }
  }
}

// 156. ĐỔI CHIỀU HÀNH TRÌNH
function handleSwapRoute() {
  if (isNavigationActive() || isStartingNavigation) {
    return false;
  }

  if (!startInput?.value.trim() && !endInput?.value.trim()) {
    return false;
  }

  cancelLocationRequest();

  gpsAddressController?.abort();

  cancelAllSuggestions();

  hideAllEndpointSuggestions();

  // home.js đổi nội dung hai ô.
  // Sự kiện journey mode sẽ gọi handleAppJourneyModeChange() để đảo tọa độ và điểm dừng.
  // Không đảo lần thứ hai tại đây.

  const result = swapJourneyEndpoints({
    source: "user",

    notify: true,
  });

  synchronizeGPSState();

  updateClearButtons();

  updateNavigationControlLock();

  return result !== false;
}

// 157. ĐĂNG KÝ NÚT XÓA ĐỊA CHỈ
function setupEndpointClearButtons(signal) {
  clearStartButton?.addEventListener(
    "click",
    () => {
      clearEndpoint("start");
    },
    { signal },
  );

  clearEndButton?.addEventListener(
    "click",
    () => {
      clearEndpoint("end");
    },
    { signal },
  );
}

// 158. KHỞI TẠO NHẬP ĐỊA CHỈ
function setupAddressInterface(signal) {
  setupSearchHistoryInterface();

  setupEndpointSuggestions("start", signal);

  setupEndpointSuggestions("end", signal);

  setupEndpointClearButtons(signal);

  currentLocationButton?.addEventListener(
    "click",
    () => {
      void useCurrentLocation();
    },
    { signal },
  );

  swapRouteButton?.addEventListener("click", handleSwapRoute, { signal });

  document.addEventListener("pointerdown", handleAddressOutsideClick, {
    signal,
  });

  document.addEventListener("focusin", handleAddressOutsideClick, { signal });

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") {
        cancelAllSuggestions();

        hideAllEndpointSuggestions();
      }
    },
    { signal },
  );

  signal.addEventListener(
    "abort",
    () => {
      cancelAllSuggestions();

      gpsAddressController?.abort();

      cancelLocationRequest();

      hideAllEndpointSuggestions();
    },
    { once: true },
  );

  synchronizeSavedEndpoints();

  synchronizeGPSState();

  updateClearButtons();
}

// 159. KIỂM TRA PHƯƠNG TIỆN
function isValidVehicle(vehicle) {
  return Object.hasOwn(vehicleNames, vehicle);
}

// 160. KIỂM TRA TRỌNG SỐ
function isValidWeight(weight) {
  return Object.hasOwn(weightNames, weight);
}

// 161. TẠO LỖI TÌM ĐƯỜNG
function createRouteError(code, details = {}) {
  const error = new Error(code);

  error.code = code;

  Object.assign(error, details);

  return error;
}

// 162. KIỂM TRA YÊU CẦU CÒN HIỆU LỰC
function ensureRouteRequest(requestId, signal) {
  if (signal?.aborted || (requestId != null && requestId !== routeRequestId)) {
    throw new DOMException("Route request cancelled", "AbortError");
  }
}

// 163. LẤY DANH SÁCH ĐIỂM DỪNG
function getIntermediateStops() {
  return Array.from(selectedPlaces.values()).map((place) => ({
    ...place,
  }));
}

// 164. CHUẨN HÓA ĐIỂM HÀNH TRÌNH
function normalizeJourneyPoint(point, type, order) {
  if (!isValidPoint(point)) {
    throw createRouteError(
      "INVALID_WAYPOINT",

      {
        pointName: point?.name || point?.address || "",
      },
    );
  }

  const name =
    point.name ||
    point.address ||
    point.value ||
    (type === "start"
      ? translate("Điểm xuất phát", "Starting point")
      : type === "end"
        ? translate("Điểm đến", "Destination")
        : translate(`Điểm dừng ${order}`, `Stop ${order}`));

  return {
    ...point,

    id: point.id ?? `journey:${type}:${order}`,

    type,

    order,

    name,

    address: point.address || name,

    latitude: point.latitude,

    longitude: point.longitude,
  };
}

// 165. TẠO DANH SÁCH ĐIỂM HÀNH TRÌNH
function createJourneyPoints(start, end, intermediateStops = []) {
  const points = [normalizeJourneyPoint(start, "start", 0)];

  intermediateStops.forEach((stop, index) => {
    points.push(normalizeJourneyPoint(stop, "intermediate", index + 1));
  });

  points.push(normalizeJourneyPoint(end, "end", points.length));

  return points;
}

// 166. KIỂM TRA CACHE ĐỒ THỊ
function canReuseCurrentGraph(area, vehicle) {
  if (!currentGraph || !currentGraphArea || currentGraphVehicle !== vehicle) {
    return false;
  }

  const age = Date.now() - currentGraphCreatedAt;

  if (age < 0 || age > GRAPH_CACHE_DURATION) {
    return false;
  }

  return isAreaInside(area, currentGraphArea);
}

// 167. XÓA CACHE ĐỒ THỊ
function clearCurrentGraphCache() {
  currentGraph = null;

  currentGraphArea = null;

  currentGraphVehicle = null;

  currentGraphCreatedAt = 0;
}

// 168. KIỂM TRA ĐỒ THỊ HỢP LỆ
function isValidRoadGraph(graph) {
  return Boolean(
    graph &&
    Array.isArray(graph.vertices) &&
    Array.isArray(graph.edges) &&
    graph.vertices.length > 0 &&
    graph.edges.length > 0,
  );
}

// 169. TẢI DỮ LIỆU VÀ TẠO ĐỒ THỊ
async function loadRoadGraph(
  start,
  end,
  intermediateStops,
  vehicle,
  options = {},
) {
  const requestId = options.requestId;

  const signal = options.signal;

  ensureRouteRequest(requestId, signal);

  const area =
    options.area ?? calculateRouteArea(start, end, intermediateStops);
  if (!area) {
    throw createRouteError("INVALID_ROUTE_AREA");
  }

  // Tái sử dụng đồ thị nếu phạm vi mới nằm trong phạm vi đã tải.
  if (options.forceReload !== true && canReuseCurrentGraph(area, vehicle)) {
    updateGraphTraffic(currentGraph);

    return {
      graph: currentGraph,

      area: currentGraphArea,

      fromCache: true,

      loadTime: 0,

      graphTime: 0,
    };
  }

  await waitForBrowser();

  ensureRouteRequest(requestId, signal);

  const loadStartedAt = performance.now();

  let elements;

  try {
    elements = await fetchRouteRoadNetwork(start, end, intermediateStops, {
      area,
    });
  } catch (error) {
    ensureRouteRequest(requestId, signal);

    throw createRouteError(
      "ROAD_NETWORK_UNAVAILABLE",

      {
        cause: error,
      },
    );
  }

  ensureRouteRequest(requestId, signal);

  const loadTime = performance.now() - loadStartedAt;

  if (!Array.isArray(elements) || elements.length === 0) {
    throw createRouteError("EMPTY_ROAD_NETWORK");
  }

  await waitForBrowser();

  ensureRouteRequest(requestId, signal);

  const graphStartedAt = performance.now();

  const graph = convertOSMToGraph(elements, vehicle);

  const graphTime = performance.now() - graphStartedAt;

  if (!isValidRoadGraph(graph)) {
    throw createRouteError("EMPTY_ROAD_GRAPH");
  }

  updateGraphTraffic(graph);

  ensureRouteRequest(requestId, signal);

  // Không thay thế cache chính khi đang tính tuyến dẫn đường thử nghiệm hoặc tìm lại đường.

  if (options.cache !== false) {
    currentGraph = graph;

    currentGraphArea = area;

    currentGraphVehicle = vehicle;

    currentGraphCreatedAt = Date.now();
  }

  return {
    graph,

    area,

    fromCache: false,

    loadTime,

    graphTime,
  };
}

// 170. TÌM ĐỈNH GẦN ĐỊA ĐIỂM
function findJourneyVertices(graph, journeyPoints) {
  return journeyPoints.map((point, index) => {
    const nearest = findNearestVertex(
      graph,

      point.latitude,

      point.longitude,
    );

    if (
      !nearest?.vertex ||
      !Number.isFinite(nearest.distance) ||
      nearest.distance > MAX_WAYPOINT_DISTANCE
    ) {
      throw createRouteError(
        "WAYPOINT_NOT_FOUND",

        {
          pointName: point.name,

          pointIndex: index,

          pointType: point.type,

          distance: nearest?.distance ?? null,
        },
      );
    }

    return {
      point,

      vertex: nearest.vertex,

      vertexId: nearest.vertex.id,

      snapDistance: nearest.distance,
    };
  });
}

// 171. KIỂM TRA GIÁ TRỊ KHÔNG ÂM
function isNonNegativeNumber(value) {
  return Number.isFinite(value) && value >= 0;
}

// 172. KIỂM TRA KẾT QUẢ DIJKSTRA
function isValidDijkstraResult(result, fromId, toId) {
  if (
    !result ||
    !Array.isArray(result.path) ||
    !Array.isArray(result.pathEdges) ||
    result.path.length === 0
  ) {
    return false;
  }

  if (
    result.path[0] !== fromId ||
    result.path[result.path.length - 1] !== toId
  ) {
    return false;
  }

  if (result.pathEdges.length !== result.path.length - 1) {
    return false;
  }

  for (let index = 0; index < result.pathEdges.length; index++) {
    const edge = result.pathEdges[index];

    if (
      edge.from !== result.path[index] ||
      edge.to !== result.path[index + 1]
    ) {
      return false;
    }
  }

  return (
    isNonNegativeNumber(result.totalWeight) &&
    isNonNegativeNumber(result.totalDistance) &&
    isNonNegativeNumber(result.totalTime) &&
    isNonNegativeNumber(result.totalTrafficTime ?? result.totalTime)
  );
}

// 173. TẠO CHẶNG CÙNG MỘT ĐỈNH
function createZeroDistanceLeg(vertexId, vehicle, weight) {
  return {
    algorithm: "Dijkstra",

    vehicle,

    weight,

    path: [vertexId],

    pathEdges: [],

    totalWeight: 0,

    totalDistance: 0,

    totalTime: 0,

    totalTrafficTime: 0,

    visitedCount: 0,

    examinedEdges: 0,

    executionTime: 0,
  };
}

// 174. CHẠY DIJKSTRA CHO MỘT CHẶNG
function calculateRoadLeg(graph, fromId, toId, vehicle, weight) {
  if (fromId === toId) {
    return createZeroDistanceLeg(fromId, vehicle, weight);
  }

  // Thuật toán tìm đường chính do nhóm xây dựng.
  const result = dijkstra(fromId, toId, weight, graph);

  if (!result) {
    return null;
  }

  if (!isValidDijkstraResult(result, fromId, toId)) {
    throw createRouteError("INVALID_DIJKSTRA_RESULT");
  }

  return result;
}

// 175. TẠO DỮ LIỆU CHI TIẾT CHẶNG
function createRoadLegDetails(result, from, to, legIndex) {
  return {
    legIndex,

    from: from.point.name,

    to: to.point.name,

    fromId: from.vertexId,

    toId: to.vertexId,

    startPoint: { ...from.point },

    endPoint: { ...to.point },

    startSnapDistance: from.snapDistance,

    endSnapDistance: to.snapDistance,

    path: [...result.path],

    totalWeight: result.totalWeight,

    totalDistance: result.totalDistance,

    totalTime: result.totalTime,

    totalTrafficTime: result.totalTrafficTime ?? result.totalTime,

    visitedCount: result.visitedCount || 0,

    examinedEdges: result.examinedEdges || 0,

    executionTime: result.executionTime || 0,
  };
}

// 176. TẠO BỘ TÍCH LŨY HÀNH TRÌNH
function createRouteAccumulator() {
  return {
    path: [],

    pathEdges: [],

    legs: [],

    totalWeight: 0,

    totalDistance: 0,

    totalTime: 0,

    totalTrafficTime: 0,

    visitedCount: 0,

    examinedEdges: 0,

    executionTime: 0,
  };
}

// 177. GHÉP KẾT QUẢ TỪNG CHẶNG
function appendRoadLeg(accumulator, result, from, to, legIndex) {
  if (accumulator.path.length === 0) {
    accumulator.path.push(...result.path);
  } else {
    const previousEnd = accumulator.path[accumulator.path.length - 1];

    if (previousEnd !== result.path[0]) {
      throw createRouteError("DISCONNECTED_ROUTE_LEGS");
    }

    // Không lặp lại đỉnh chung giữa hai chặng liên tiếp.

    accumulator.path.push(...result.path.slice(1));
  }

  // Gắn legIndex vào từng cạnh để hiển thị và dẫn đường theo đúng chặng hành trình.
  for (const edge of result.pathEdges) {
    accumulator.pathEdges.push({
      ...edge,

      legIndex,
    });
  }

  accumulator.legs.push(createRoadLegDetails(result, from, to, legIndex));

  accumulator.totalWeight += result.totalWeight;

  accumulator.totalDistance += result.totalDistance;

  accumulator.totalTime += result.totalTime;

  accumulator.totalTrafficTime += result.totalTrafficTime ?? result.totalTime;

  accumulator.visitedCount += result.visitedCount || 0;

  accumulator.examinedEdges += result.examinedEdges || 0;

  accumulator.executionTime += result.executionTime || 0;
}

// 178. TÌM ĐƯỜNG QUA NHIỀU ĐIỂM

async function calculateRoadLegs(
  graph,
  nearestWaypoints,
  vehicle,
  weight,
  options = {},
) {
  const accumulator = createRouteAccumulator();

  for (let index = 0; index < nearestWaypoints.length - 1; index++) {
    ensureRouteRequest(options.requestId, options.signal);

    const from = nearestWaypoints[index];

    const to = nearestWaypoints[index + 1];

    const result = calculateRoadLeg(
      graph,

      from.vertexId,

      to.vertexId,

      vehicle,

      weight,
    );

    if (!result) {
      throw createRouteError(
        "NO_ROUTE_BETWEEN_WAYPOINTS",

        {
          legIndex: index,

          fromName: from.point.name,

          toName: to.point.name,
        },
      );
    }

    appendRoadLeg(
      accumulator,

      result,

      from,

      to,

      index,
    );

    // Cho phép trình duyệt xử lý giao diện giữa các chặng.
    if (index < nearestWaypoints.length - 2) {
      await waitForBrowser();
    }
  }

  ensureRouteRequest(options.requestId, options.signal);

  return accumulator;
}

// 179. THỐNG KÊ GHÉP ĐỈNH
function createWaypointSnapDetails(nearestWaypoints) {
  return nearestWaypoints.map((item, index) => ({
    pointIndex: index,

    pointId: item.point.id,

    name: item.point.name,

    type: item.point.type,

    vertexId: item.vertexId,

    distance: item.snapDistance,

    originalCoordinates: {
      latitude: item.point.latitude,

      longitude: item.point.longitude,
    },

    snappedCoordinates: {
      latitude: item.vertex.lat ?? item.vertex.latitude,

      longitude: item.vertex.lon ?? item.vertex.longitude,
    },
  }));
}

// 180. TẠO KẾT QUẢ TÌM ĐƯỜNG BỘ
function createRoadRouteResult(
  graphContext,
  journeyPoints,
  nearestWaypoints,
  accumulator,
  vehicle,
  weight,
  calculationStartedAt,
) {
  const graph = graphContext.graph;

  const start = journeyPoints[0];

  const end = journeyPoints[journeyPoints.length - 1];

  const intermediateStops = journeyPoints.slice(1, -1);

  const waypointSnaps = createWaypointSnapDetails(nearestWaypoints);

  const maximumSnapDistance = Math.max(
    0,

    ...waypointSnaps.map((item) => item.distance),
  );

  return {
    algorithm: "Dijkstra",

    graph,

    vehicle,

    weight,

    path: accumulator.path,

    pathEdges: accumulator.pathEdges,

    legs: accumulator.legs,

    totalWeight: accumulator.totalWeight,

    totalDistance: accumulator.totalDistance,

    totalTime: accumulator.totalTime,

    totalTrafficTime: accumulator.totalTrafficTime,

    visitedCount: accumulator.visitedCount,

    examinedEdges: accumulator.examinedEdges,

    executionTime: accumulator.executionTime,

    start,

    end,

    startName: start.name,

    endName: end.name,

    journeyPoints,

    intermediateStops,

    waypointSnaps,

    maximumSnapDistance,

    summary: {
      legCount: accumulator.legs.length,

      intermediateStopCount: intermediateStops.length,

      totalDistance: accumulator.totalDistance,

      totalTime: accumulator.totalTime,

      totalTrafficTime: accumulator.totalTrafficTime,
    },

    performanceDetails: {
      graphFromCache: graphContext.fromCache,

      loadTime: graphContext.loadTime,

      graphTime: graphContext.graphTime,

      vertexCount: graph.vertices.length,

      edgeCount: graph.edges.length,

      totalCalculationTime: performance.now() - calculationStartedAt,
    },

    // Không tính khoảng cách từ địa chỉ thực tế đến đỉnh ghép như một cạnh đường phố.
    includesSnapDistance: false,

    isEstimated: true,

    trafficIsEstimated: true,
  };
}

// TÍNH TOÁN TUYẾN ĐƯỜNG BỘ
async function calculateRoadRoute(
  start,
  end,
  intermediateStops = [],
  vehicle = DEFAULT_VEHICLE,
  weight = DEFAULT_WEIGHT,
  options = {},
) {
  if (!isValidVehicle(vehicle) || vehicle === "bus" || !isValidWeight(weight)) {
    throw createRouteError("INVALID_ROUTE_OPTIONS");
  }

  ensureRouteRequest(options.requestId, options.signal);

  const calculationStartedAt = performance.now();

  const journeyPoints = createJourneyPoints(start, end, intermediateStops);

  // Xác định phạm vi tìm đường ban đầu.
  const initialArea =
    options.area ?? calculateRouteArea(start, end, intermediateStops);

  // Các mức mở rộng phạm vi (mét).
  const expansionLevels = [0, 500, 1000];

  // Các lỗi cho phép mở rộng phạm vi.
  const retryableErrors = ["WAYPOINT_NOT_FOUND", "NO_ROUTE_BETWEEN_WAYPOINTS"];

  for (let attempt = 0; attempt < expansionLevels.length; attempt++) {
    ensureRouteRequest(options.requestId, options.signal);

    const padding = expansionLevels[attempt];

    const area =
      padding === 0 ? initialArea : expandRouteArea(initialArea, padding);

    if (attempt > 0) {
      console.log(`PochiMap - Mở rộng phạm vi tìm đường thêm ${padding} m.`);
    }

    try {
      const graphContext = await loadRoadGraph(
        start,
        end,
        intermediateStops,
        vehicle,
        {
          ...options,
          area,
        },
      );

      ensureRouteRequest(options.requestId, options.signal);

      const nearestWaypoints = findJourneyVertices(
        graphContext.graph,
        journeyPoints,
      );

      const accumulator = await calculateRoadLegs(
        graphContext.graph,
        nearestWaypoints,
        vehicle,
        weight,
        options,
      );

      ensureRouteRequest(options.requestId, options.signal);

      return createRoadRouteResult(
        graphContext,
        journeyPoints,
        nearestWaypoints,
        accumulator,
        vehicle,
        weight,
        calculationStartedAt,
      );
    } catch (error) {
      ensureRouteRequest(options.requestId, options.signal);

      const errorCode = error?.code ?? error?.message;

      const canRetry =
        retryableErrors.includes(errorCode) &&
        attempt < expansionLevels.length - 1;

      // Không thử lại đối với lỗi máy chủ hoặc lỗi khác.
      if (!canRetry) {
        throw error;
      }

      await waitForBrowser();
    }
  }
}

// 182. KIỂM TRA KẾT QUẢ XE BUÝT
function isValidBusRoute(result) {
  return Boolean(
    result &&
    result.graph &&
    Array.isArray(result.graph.vertices) &&
    Array.isArray(result.path) &&
    Array.isArray(result.pathEdges) &&
    Array.isArray(result.steps) &&
    isNonNegativeNumber(result.totalDistance) &&
    isNonNegativeNumber(result.totalTime) &&
    isNonNegativeNumber(result.totalWeight) &&
    isNonNegativeNumber(result.totalTrafficTime ?? result.totalTime),
  );
}

// 183. CHUẨN HÓA KẾT QUẢ XE BUÝT
function normalizeBusRoute(result, start, end, intermediateStops, weight) {
  if (!isValidBusRoute(result)) {
    throw createRouteError("INVALID_BUS_ROUTE");
  }

  const journeyPoints =
    Array.isArray(result.journeyPoints) && result.journeyPoints.length >= 2
      ? result.journeyPoints
      : createJourneyPoints(
          start,

          end,

          intermediateStops,
        );

  const pathEdges = result.pathEdges.map((edge) => ({
    ...edge,

    routeRef: edge.routeRef || edge.routeNumber || "",
  }));

  return {
    ...result,

    algorithm: "Dijkstra",

    vehicle: "bus",

    weight,

    pathEdges,

    start,

    end,

    startName: start.name,

    endName: end.name,

    intermediateStops,

    journeyPoints,

    totalTrafficTime: result.totalTrafficTime ?? result.totalTime,

    isEstimated: true,

    trafficIsEstimated: true,

    hasLiveBusSchedule: false,
  };
}

// 184. TÍNH TOÁN TUYẾN XE BUÝT
async function calculateBusRoute(
  start,
  end,
  intermediateStops = [],
  weight = DEFAULT_WEIGHT,
  options = {},
) {
  ensureRouteRequest(options.requestId, options.signal);

  const journeyPoints = createJourneyPoints(
    start,

    end,

    intermediateStops,
  );

  await waitForBrowser();

  ensureRouteRequest(options.requestId, options.signal);

  const calculationStartedAt = performance.now();

  let result;

  try {
    result = await findBusRoute(
      journeyPoints[0],

      journeyPoints[journeyPoints.length - 1],

      weight,

      journeyPoints.slice(1, -1),
    );
  } catch (error) {
    ensureRouteRequest(options.requestId, options.signal);

    throw createRouteError(
      "BUS_NETWORK_UNAVAILABLE",

      {
        cause: error,
      },
    );
  }

  ensureRouteRequest(options.requestId, options.signal);

  if (!result) {
    throw createRouteError("BUS_ROUTE_NOT_FOUND");
  }

  const normalized = normalizeBusRoute(
    result,

    start,

    end,

    intermediateStops,

    weight,
  );

  return {
    ...normalized,

    performanceDetails: {
      ...normalized.performanceDetails,

      totalCalculationTime: performance.now() - calculationStartedAt,
    },
  };
}

// 185. KIỂM TRA ĐIỂM TRÙNG NHAU
function areAllJourneyPointsEqual(points) {
  if (points.length < 2) {
    return false;
  }

  const first = points[0];

  return points.every((point) => areCoordinatesEqual(first, point, 1));
}

// 186. HÀM TÌM ĐƯỜNG DÙNG CHUNG
async function computeJourneyRoute(
  start,
  end,
  intermediateStops = [],
  options = {},
) {
  const vehicle = options.vehicle || getSelectedVehicle();

  const weight = options.weight || getSelectedWeight();

  if (!isValidVehicle(vehicle) || !isValidWeight(weight)) {
    throw createRouteError("INVALID_ROUTE_OPTIONS");
  }

  if (!Array.isArray(intermediateStops)) {
    throw createRouteError("INVALID_WAYPOINT");
  }

  ensureRouteRequest(options.requestId, options.signal);

  const points = createJourneyPoints(
    start,

    end,

    intermediateStops,
  );

  if (areAllJourneyPointsEqual(points)) {
    throw createRouteError("SAME_JOURNEY_LOCATION");
  }

  // Tách xử lý xe buýt vì đồ thị có thêm các cạnh lên xe, xuống xe và chuyển tuyến.
  if (vehicle === "bus") {
    return calculateBusRoute(
      start,

      end,

      intermediateStops,

      weight,

      options,
    );
  }

  return calculateRoadRoute(
    start,

    end,

    intermediateStops,

    vehicle,

    weight,

    options,
  );
}

// 187. LẤY THỜI GIAN HÀNH TRÌNH
function getRouteTravelTime(result) {
  if (!result) {
    return 0;
  }

  const trafficTime = result.totalTrafficTime;

  if (isNonNegativeNumber(trafficTime)) {
    return trafficTime;
  }

  return isNonNegativeNumber(result.totalTime) ? result.totalTime : 0;
}

// 188. ĐỊNH DẠNG KHOẢNG CÁCH
function formatRouteDistance(distance) {
  if (!isNonNegativeNumber(distance)) {
    return "—";
  }

  const locale = currentLanguage === "vi" ? "vi-VN" : "en-US";

  if (distance < 1000) {
    return Math.round(distance).toLocaleString(locale) + " m";
  }

  return (
    (distance / 1000).toLocaleString(
      locale,

      {
        maximumFractionDigits: 2,
      },
    ) + " km"
  );
}

// 189. ĐỊNH DẠNG THỜI GIAN
function formatRouteDuration(seconds) {
  if (!isNonNegativeNumber(seconds)) {
    return "—";
  }

  if (seconds === 0) {
    return translate("0 phút", "0 min");
  }

  if (seconds < 60) {
    return translate("Dưới 1 phút", "Under 1 min");
  }

  const totalMinutes = Math.ceil(seconds / 60);

  const hours = Math.floor(totalMinutes / 60);

  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return translate(
      `${minutes} phút`,

      `${minutes} min`,
    );
  }

  if (minutes === 0) {
    return translate(
      `${hours} giờ`,

      `${hours} h`,
    );
  }

  return translate(
    `${hours} giờ ${minutes} phút`,

    `${hours} h ${minutes} min`,
  );
}

// 190. THỐNG KÊ CACHE ĐỒ THỊ
function getRoadGraphCacheStats() {
  return {
    available: Boolean(currentGraph),

    vehicle: currentGraphVehicle,

    area: currentGraphArea ? { ...currentGraphArea } : null,

    vertexCount: currentGraph?.vertices?.length || 0,

    edgeCount: currentGraph?.edges?.length || 0,

    createdAt: currentGraphCreatedAt || null,

    age: currentGraphCreatedAt ? Date.now() - currentGraphCreatedAt : null,

    maxAge: GRAPH_CACHE_DURATION,
  };
}

// 191. THỐNG KÊ KẾT QUẢ THUẬT TOÁN
function getRouteAlgorithmStats(result = currentRouteResult) {
  if (!result) {
    return null;
  }

  return {
    algorithm: result.algorithm,

    vehicle: result.vehicle,

    weight: result.weight,

    vertexCount: result.graph?.vertices?.length || 0,

    edgeCount: result.graph?.edges?.length || 0,

    pathVertexCount: result.path?.length || 0,

    pathEdgeCount: result.pathEdges?.length || 0,

    legCount: result.legs?.length || 0,

    intermediateStopCount: result.intermediateStops?.length || 0,

    totalWeight: result.totalWeight,

    totalDistance: result.totalDistance,

    totalTime: result.totalTime,

    totalTrafficTime: result.totalTrafficTime,

    visitedCount: result.visitedCount || 0,

    examinedEdges: result.examinedEdges || 0,

    executionTime: result.executionTime || 0,

    performanceDetails: result.performanceDetails || null,
  };
}

// 192. HIỂN THỊ THỐNG KÊ CONSOLE
function logRouteStatistics(result) {
  const stats = getRouteAlgorithmStats(result);

  if (!stats) {
    return;
  }

  console.groupCollapsed("PochiMap - Kết quả Dijkstra");

  console.table({
    "Thuật toán": stats.algorithm,

    "Phương tiện": stats.vehicle,

    "Trọng số": stats.weight,

    "Số đỉnh đồ thị": stats.vertexCount,

    "Số cạnh đồ thị": stats.edgeCount,

    "Số đỉnh đường đi": stats.pathVertexCount,

    "Số cạnh đường đi": stats.pathEdgeCount,

    "Số chặng": stats.legCount,

    "Số điểm dừng": stats.intermediateStopCount,

    "Tổng trọng số": stats.totalWeight,

    "Khoảng cách (m)": stats.totalDistance,

    "Thời gian cơ sở (s)": stats.totalTime,

    "Thời gian có xét giao thông (s)": stats.totalTrafficTime,

    "Lượt duyệt đỉnh": stats.visitedCount,

    "Lượt xét cạnh": stats.examinedEdges,

    "Thời gian thuật toán (ms)": stats.executionTime,
  });

  if (stats.performanceDetails) {
    console.table(stats.performanceDetails);
  }

  console.groupEnd();
}

// 193. LẤY THÔNG BÁO LỖI TÌM ĐƯỜNG
function getRouteErrorMessage(error) {
  switch (error?.code) {
    case "START_NOT_FOUND":
      return translate(
        "Pochi chưa tìm thấy điểm xuất phát. Bạn hãy kiểm tra lại địa chỉ nhé!",

        "Pochi could not find your starting point. Please check the address.",
      );

    case "END_NOT_FOUND":
      return translate(
        "Pochi chưa tìm thấy điểm đến. Bạn hãy kiểm tra lại địa chỉ nhé!",

        "Pochi could not find your destination. Please check the address.",
      );

    case "OFFLINE":
      return translate(
        "Bạn đang ngoại tuyến. Hãy kiểm tra kết nối Internet nhé!",

        "You are offline. Please check your Internet connection.",
      );

    case "GEOCODING_UNAVAILABLE":
      return translate(
        "Dịch vụ tìm địa chỉ đang gặp sự cố. Bạn hãy thử lại sau nhé!",

        "The address search service is unavailable. Please try again later.",
      );

    case "INVALID_ROUTE_AREA":
    case "INVALID_WAYPOINT":
      return translate(
        "Tọa độ địa điểm chưa hợp lệ.",

        "The location coordinates are invalid.",
      );

    case "ROAD_NETWORK_UNAVAILABLE":
      return translate(
        "Chưa thể tải dữ liệu đường phố từ OpenStreetMap.",

        "Unable to load road data from OpenStreetMap.",
      );

    case "EMPTY_ROAD_NETWORK":
    case "EMPTY_ROAD_GRAPH":
      return translate(
        "Chưa có dữ liệu đường phố phù hợp với phương tiện đã chọn.",

        "No suitable road data is available for the selected vehicle.",
      );

    case "WAYPOINT_NOT_FOUND":
      return translate(
        `Không tìm thấy đường phù hợp gần ${error.pointName || "địa điểm đã chọn"}.`,

        `No suitable road was found near ${error.pointName || "the selected location"}.`,
      );

    case "NO_ROUTE_BETWEEN_WAYPOINTS":
      return translate(
        `Chưa tìm thấy đường từ ${error.fromName} đến ${error.toName}.`,

        `No route was found from ${error.fromName} to ${error.toName}.`,
      );

    case "BUS_NETWORK_UNAVAILABLE":
      return translate(
        "Chưa thể tải dữ liệu mạng lưới xe buýt.",

        "Unable to load the bus network.",
      );

    case "BUS_ROUTE_NOT_FOUND":
      return translate(
        "Chưa tìm thấy hành trình xe buýt phù hợp. Bạn hãy thử phương tiện khác nhé!",

        "No suitable bus journey was found. Please try another vehicle.",
      );

    case "SAME_JOURNEY_LOCATION":
      return translate(
        "Các điểm hành trình đang ở cùng một vị trí.",

        "All journey points are at the same location.",
      );

    case "INVALID_ROUTE_OPTIONS":
      return translate(
        "Phương tiện hoặc chế độ tìm đường chưa hợp lệ.",

        "The selected vehicle or routing mode is invalid.",
      );

    default:
      return translate(
        "Pochi chưa thể tìm được đường đi phù hợp. Bạn hãy thử lại nhé!",

        "Pochi could not find a suitable route. Please try again.",
      );
  }
}

// 194. LẤY TÊN ĐỊA ĐIỂM
function getPlaceDisplayName(place) {
  if (!place) return "";

  return (
    (currentLanguage === "en" ? place.nameEn : place.nameVi) ||
    place.name ||
    place.address ||
    translate("Địa điểm chưa có tên", "Unnamed place")
  );
}

// 195. LẤY TÊN DANH MỤC
function getPlaceCategoryLabel(place) {
  if (place.category === "direct") {
    return translate("Địa điểm tìm kiếm", "Searched place");
  }

  return (
    getCategoryName(place.category, currentLanguage) ||
    translate("Địa điểm", "Place")
  );
}

// 196. TẠO ICON DANH MỤC
function createPlaceCategoryIcon(category) {
  const container = createTextElement("span", "place-card-icon");

  container.setAttribute("aria-hidden", "true");

  const categoryData = getPlaceCategory(category);

  if (categoryData?.iconUrl) {
    const image = createIconImage(categoryData.iconUrl, "place-category-image");

    image.addEventListener(
      "error",
      () => {
        container.replaceChildren(createSuggestionIcon());
      },
      { once: true },
    );

    container.appendChild(image);
  } else {
    container.appendChild(createSuggestionIcon());
  }

  return container;
}

// 197. KIỂM TRA HAI ĐỊA ĐIỂM TRÙNG
function areSamePlaces(first, second) {
  if (!first || !second) {
    return false;
  }

  if (first.id != null && first.id === second.id) {
    return true;
  }

  if (
    first.osmId != null &&
    second.osmId != null &&
    first.osmType &&
    first.osmType === second.osmType &&
    String(first.osmId) === String(second.osmId)
  ) {
    return true;
  }

  return (
    areAddressesEqual(first.name, second.name) &&
    areCoordinatesEqual(first, second, 5)
  );
}

// 198. TÌM ĐIỂM DỪNG ĐÃ CHỌN
function findSelectedPlaceId(place) {
  for (const [id, selectedPlace] of selectedPlaces) {
    if (areSamePlaces(place, selectedPlace)) {
      return id;
    }
  }

  return null;
}

// 199. KIỂM TRA ĐỊA ĐIỂM ĐÃ CHỌN
function isPlaceSelected(place) {
  return findSelectedPlaceId(place) !== null;
}

// 200. CHUẨN HÓA ĐIỂM DỪNG
function normalizeSelectedPlace(place) {
  if (!isValidPoint(place)) {
    return null;
  }

  const id =
    place.id ??
    (place.osmId != null && place.osmType
      ? `${place.osmType}:${place.osmId}`
      : `place:${place.latitude.toFixed(6)}:${place.longitude.toFixed(6)}`);

  return {
    ...place,

    id,

    name:
      place.name || place.label || place.address || getPlaceDisplayName(place),

    address: place.address || place.label || "",

    category: place.category || "direct",

    latitude: place.latitude,

    longitude: place.longitude,
  };
}

// 201. KIỂM TRA ĐIỂM ĐẦU VÀ CUỐI
function isPlaceAtJourneyEndpoint(place) {
  return ["start", "end"].some((endpoint) => {
    const coordinates = endpointStates[endpoint].coordinates;

    return areCoordinatesEqual(place, coordinates, 5);
  });
}

// 202. THÊM HOẶC BỎ CHỌN ĐIỂM DỪNG
function togglePlaceSelection(place) {
  if (isNavigationActive()) {
    return false;
  }

  const normalized = normalizeSelectedPlace(place);

  if (!normalized) {
    return false;
  }

  const existingId = findSelectedPlaceId(normalized);

  if (existingId !== null) {
    selectedPlaces.delete(existingId);
  } else {
    if (isPlaceAtJourneyEndpoint(normalized)) {
      window.alert(
        translate(
          "Địa điểm này đã là điểm xuất phát hoặc điểm đến.",

          "This place is already your starting point or destination.",
        ),
      );

      return false;
    }

    selectedPlaces.set(normalized.id, normalized);
  }

  updateSelectedStops();

  return true;
}

// 203. XÓA MỘT ĐIỂM DỪNG
function removeSelectedStop(placeId) {
  if (isNavigationActive()) {
    return false;
  }

  if (!selectedPlaces.delete(placeId)) {
    return false;
  }

  updateSelectedStops();

  return true;
}

// 204. ĐỔI THỨ TỰ ĐIỂM DỪNG
function moveSelectedStop(placeId, direction) {
  if (isNavigationActive() || ![-1, 1].includes(direction)) {
    return false;
  }

  const entries = Array.from(selectedPlaces.entries());

  const currentIndex = entries.findIndex(([id]) => id === placeId);

  if (currentIndex === -1) {
    return false;
  }

  const newIndex = currentIndex + direction;

  if (newIndex < 0 || newIndex >= entries.length) {
    return false;
  }

  const [movingEntry] = entries.splice(currentIndex, 1);

  entries.splice(newIndex, 0, movingEntry);

  selectedPlaces.clear();

  for (const [id, place] of entries) {
    selectedPlaces.set(id, place);
  }

  updateSelectedStops();

  return true;
}

// 205. CẬP NHẬT ĐIỂM DỪNG
function updateSelectedStops() {
  const shouldRecalculate =
    hasFoundRoute ||
    Boolean(currentRouteResult) ||
    isCalculatingRoute ||
    routeRecalculateTimer !== null;

  cancelRouteRequest();

  cancelPlaceRequest();

  invalidateCurrentRoute({
    keepStops: true,

    keepCategories: true,

    keepPlaceResults: true,
  });

  displaySelectedPlaces(getIntermediateStops());

  renderPlaceResults(foundPlaces);

  renderDirectSearchResults();

  renderSelectedStops();

  if (shouldRecalculate && hasBothEndpoints() && !isHomePageVisible()) {
    scheduleRouteRecalculation("intermediate-stops");
  }
}

// 206. TẠO NÚT ĐIỀU KHIỂN
function createStopControlButton(
  className,
  content,
  label,
  handler,
  disabled = false,
) {
  const button = createTextElement("button", className, content);

  button.type = "button";

  button.title = label;

  button.setAttribute("aria-label", label);

  button.disabled = disabled || isNavigationActive();

  button.addEventListener("click", (event) => {
    event.stopPropagation();

    handler();
  });

  return button;
}

// 207. NÚT SẮP XẾP ĐIỂM DỪNG
function createStopOrderControls(place, index, total) {
  const container = createTextElement("div", "stop-order-controls");

  const label = createTextElement(
    "span",
    "stop-order-label",

    translate(`Điểm dừng ${index + 1}`, `Stop ${index + 1}`),
  );

  const upButton = createStopControlButton(
    "stop-order-button",

    "↑",

    translate("Di chuyển lên", "Move up"),

    () => {
      moveSelectedStop(place.id, -1);
    },

    index === 0,
  );

  const downButton = createStopControlButton(
    "stop-order-button",

    "↓",

    translate("Di chuyển xuống", "Move down"),

    () => {
      moveSelectedStop(place.id, 1);
    },

    index === total - 1,
  );

  const removeButton = createStopControlButton(
    "remove-stop-button",

    "×",

    translate(
      `Xóa ${getPlaceDisplayName(place)}`,

      `Remove ${getPlaceDisplayName(place)}`,
    ),

    () => {
      removeSelectedStop(place.id);
    },
  );

  container.append(label, upButton, downButton, removeButton);

  return container;
}

// 208. TẠO MỘT ĐIỂM DỪNG
function createSelectedStopItem(place, index, total) {
  const item = createTextElement("div", "selected-stop-item");

  item.dataset.placeId = String(place.id);

  const number = createTextElement("span", "selected-stop-number", index + 1);

  const content = createTextElement("div", "selected-stop-content");

  const name = createTextElement(
    "h4",
    "selected-stop-name",
    getPlaceDisplayName(place),
  );

  const address = createTextElement(
    "p",
    "selected-stop-address",

    place.address ||
      translate("Chưa có thông tin địa chỉ", "Address unavailable"),
  );

  const controls = createStopOrderControls(place, index, total);

  content.append(name, address, controls);

  item.append(number, content);

  return item;
}

// 209. HIỂN THỊ ĐIỂM DỪNG ĐÃ CHỌN
function renderSelectedStops() {
  const stops = getIntermediateStops();

  const count = stops.length;

  setText(selectedStopsCount, count);

  setText(selectedStopsSummaryCount, count);

  setVisible(selectedStopsEmpty, count === 0);

  setVisible(selectedStopsSummary, count > 0);

  setText(
    stopsStartName,

    endpointStates.start.name || startInput?.value.trim() || "—",
  );

  setText(
    stopsEndName,

    endpointStates.end.name || endInput?.value.trim() || "—",
  );

  if (!selectedStopsList) {
    return;
  }

  const fragment = document.createDocumentFragment();

  stops.forEach((place, index) => {
    fragment.appendChild(createSelectedStopItem(place, index, count));
  });

  selectedStopsList.replaceChildren(fragment);
}

// 210. CẬP NHẬT SỐ DANH MỤC
function updateSelectedCategoryCount() {
  setText(selectedCategoryCount, selectedCategories.size);

  setButtonEnabled(
    resetCategoryFiltersButton,

    selectedCategories.size > 0 && !isNavigationActive(),
  );
}

// 211. CHỌN DANH MỤC ĐỊA ĐIỂM
function togglePlaceCategory(categoryId) {
  if (isNavigationActive() || !getPlaceCategory(categoryId)) {
    return false;
  }

  if (selectedCategories.has(categoryId)) {
    selectedCategories.delete(categoryId);
  } else {
    selectedCategories.add(categoryId);
  }

  renderPlaceCategories();

  updateSelectedCategoryCount();

  void searchPlacesAlongRoute();

  return true;
}

// 212. TẠO NÚT DANH MỤC
function createCategoryButton(category) {
  const button = document.createElement("button");

  button.type = "button";

  button.className = "category-item";

  button.dataset.category = category.id;

  const selected = selectedCategories.has(category.id);

  button.classList.toggle("selected", selected);

  button.classList.toggle("is-selected", selected);

  button.setAttribute("aria-pressed", String(selected));

  button.disabled = isNavigationActive();

  const icon = createTextElement("span", "category-icon");

  icon.setAttribute("aria-hidden", "true");

  if (category.iconUrl) {
    const image = createIconImage(category.iconUrl, "category-image");

    image.addEventListener(
      "error",
      () => {
        icon.replaceChildren(createSuggestionIcon());
      },
      { once: true },
    );

    icon.appendChild(image);
  } else {
    icon.appendChild(createSuggestionIcon());
  }

  const name = createTextElement(
    "span",
    "category-name",

    getCategoryName(category.id, currentLanguage),
  );

  button.append(icon, name);

  button.addEventListener("click", () => {
    togglePlaceCategory(category.id);
  });

  return button;
}

// 213. HIỂN THỊ 10 DANH MỤC
function renderPlaceCategories() {
  if (!placeCategoriesContainer) {
    return;
  }

  const fragment = document.createDocumentFragment();

  for (const category of placeCategories) {
    fragment.appendChild(createCategoryButton(category));
  }

  placeCategoriesContainer.replaceChildren(fragment);

  updateSelectedCategoryCount();
}

// 214. TẠO THẺ ĐỊA ĐIỂM
function createPlaceCard(place, isDirectSearch = false) {
  const card = createTextElement("div", "place-result-card");

  const selected = isPlaceSelected(place);

  const locked = isNavigationActive();

  card.classList.toggle("selected", selected);

  card.classList.toggle("is-selected", selected);

  card.dataset.placeId = String(place.id);

  card.setAttribute("role", "button");

  card.tabIndex = locked ? -1 : 0;

  card.setAttribute("aria-pressed", String(selected));

  card.setAttribute("aria-disabled", String(locked));

  const header = createTextElement("div", "place-card-header");

  const icon = createPlaceCategoryIcon(place.category);

  const name = createTextElement(
    "h4",
    "place-result-name",
    getPlaceDisplayName(place),
  );

  const selectionIcon = createTextElement(
    "span",
    "place-card-selection-icon",

    selected ? "✓" : "+",
  );

  selectionIcon.setAttribute("aria-hidden", "true");

  header.append(icon, name, selectionIcon);

  const category = createTextElement(
    "p",
    "place-result-category",

    isDirectSearch
      ? translate("Địa điểm tìm kiếm", "Searched place")
      : getPlaceCategoryLabel(place),
  );

  const address = createTextElement(
    "p",
    "place-result-address",

    place.address ||
      translate("Chưa có thông tin địa chỉ", "Address unavailable"),
  );

  card.append(header, category, address);

  if (Number.isFinite(place.distanceToRoute)) {
    card.appendChild(
      createTextElement(
        "p",
        "place-route-distance",

        translate(
          `Cách tuyến đường khoảng ${formatRouteDistance(place.distanceToRoute)}`,

          `About ${formatRouteDistance(place.distanceToRoute)} from the route`,
        ),
      ),
    );
  }

  if (place.isEstimatedLocation) {
    card.appendChild(
      createTextElement(
        "p",
        "place-location-note",

        translate(
          "Vị trí địa điểm được ước tính",

          "Estimated place location",
        ),
      ),
    );
  }

  const status = createTextElement(
    "p",
    "place-selection-status",

    selected
      ? translate(
          "✓ Đã chọn làm điểm dừng",

          "✓ Selected as a stop",
        )
      : translate(
          "＋ Nhấn để thêm điểm dừng",

          "＋ Click to add a stop",
        ),
  );

  card.appendChild(status);

  const selectPlace = () => {
    if (isNavigationActive()) {
      return;
    }

    const container = card.parentElement;

    const hadFocus = document.activeElement === card;

    togglePlaceSelection(place);

    // Giữ focus sau khi danh sách
    // được cập nhật lại.

    if (hadFocus && container) {
      const replacement = Array.from(container.children).find(
        (element) => element.dataset.placeId === String(place.id),
      );

      replacement?.focus({
        preventScroll: true,
      });
    }
  };

  card.addEventListener("click", selectPlace);

  card.addEventListener("keydown", (event) => {
    if (event.target === card && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();

      selectPlace();
    }
  });

  return card;
}

// 215. TRẠNG THÁI TÌM ĐỊA ĐIỂM
let placeSearchStatus = "idle";

let directSearchStatus = "idle";

// 216. HIỂN THỊ THÔNG BÁO ĐỊA ĐIỂM
function renderPlaceStatus(container, message, loading = false) {
  if (!container) {
    return;
  }

  const element = createTextElement("p", "place-results-empty", message);

  element.classList.toggle("is-loading", loading);

  element.setAttribute("role", "status");

  container.replaceChildren(element);
}

// 217. HIỂN THỊ KẾT QUẢ DANH MỤC
function renderPlaceResults(places = foundPlaces) {
  foundPlaces = Array.isArray(places) ? places : [];

  if (!placeResultsSection || !placeResultsContainer) {
    return;
  }

  const visible = selectedCategories.size > 0;

  setVisible(placeResultsSection, visible);

  if (!visible) {
    placeResultsContainer.replaceChildren();

    setText(placeResultsCount, "");

    return;
  }

  placeResultsContainer.setAttribute(
    "aria-busy",

    String(placeSearchStatus === "loading"),
  );

  if (placeSearchStatus === "loading") {
    setText(
      placeResultsCount,

      translate("Đang tìm kiếm...", "Searching..."),
    );

    renderPlaceStatus(
      placeResultsContainer,

      translate(
        "Pochi đang tìm những địa điểm phù hợp quanh hành trình ♡",

        "Pochi is searching for places along your journey ♡",
      ),

      true,
    );

    return;
  }

  if (placeSearchStatus === "error") {
    setText(placeResultsCount, "");

    renderPlaceStatus(
      placeResultsContainer,

      translate(
        "Chưa thể tải địa điểm. Bạn hãy thử lại nhé!",

        "Unable to load places. Please try again.",
      ),
    );

    return;
  }

  if (placeSearchStatus === "no-route") {
    setText(placeResultsCount, "");

    renderPlaceStatus(
      placeResultsContainer,

      translate(
        "Bạn cần tìm đường trước khi khám phá địa điểm dọc tuyến.",

        "Find a route before exploring places along it.",
      ),
    );

    return;
  }

  setText(
    placeResultsCount,

    translate(
      `${foundPlaces.length} địa điểm`,

      `${foundPlaces.length} places`,
    ),
  );

  if (foundPlaces.length === 0) {
    renderPlaceStatus(
      placeResultsContainer,

      translate(
        "Chưa tìm thấy địa điểm phù hợp trên hành trình ♡",

        "No suitable places found along your journey ♡",
      ),
    );

    return;
  }

  const fragment = document.createDocumentFragment();

  for (const place of foundPlaces) {
    fragment.appendChild(createPlaceCard(place));
  }

  placeResultsContainer.replaceChildren(fragment);
}

// 218. KIỂM TRA YÊU CẦU ĐỊA ĐIỂM
function isCurrentPlaceRequest(requestId, routeRevision, signal) {
  return (
    requestId === placeRequestId &&
    routeRevision === currentRouteRevision &&
    signal?.aborted !== true
  );
}

// 219. TÌM ĐỊA ĐIỂM DỌC TUYẾN
async function searchPlacesAlongRoute() {
  cancelPlaceRequest();

  const categories = normalizeSelectedCategories(selectedCategories);

  if (categories.length === 0) {
    foundPlaces = [];

    placeSearchStatus = "idle";

    renderPlaceResults();

    return [];
  }

  if (
    !hasFoundRoute ||
    !currentRouteResult ||
    currentRouteCoordinates.length < 2
  ) {
    foundPlaces = [];

    placeSearchStatus = "no-route";

    renderPlaceResults();

    return [];
  }

  const start = currentRouteResult.start;

  const end = currentRouteResult.end;

  if (!isValidPoint(start) || !isValidPoint(end)) {
    return [];
  }

  const controller = new AbortController();

  placeRequestController = controller;

  const requestId = placeRequestId;

  const routeRevision = currentRouteRevision;

  const routeCoordinates = currentRouteCoordinates.map((point) =>
    Array.isArray(point) ? [...point] : { ...point },
  );

  isSearchingPlaces = true;

  placeSearchStatus = "loading";

  renderPlaceResults([]);

  try {
    const places = await fetchPlacesByCategories(
      start,

      end,

      categories,

      controller.signal,

      routeCoordinates,
    );

    if (
      !isCurrentPlaceRequest(
        requestId,

        routeRevision,

        controller.signal,
      )
    ) {
      return [];
    }

    const validPlaces = Array.isArray(places)
      ? places.filter(
          (place) =>
            isValidPoint(place) &&
            Number.isFinite(place.distanceToRoute) &&
            place.distanceToRoute <= MAX_PLACE_ROUTE_DISTANCE,
        )
      : [];

    foundPlaces = validPlaces.sort(
      (first, second) =>
        (first.distanceAlongRoute ?? 0) - (second.distanceAlongRoute ?? 0),
    );

    placeSearchStatus = "success";

    return foundPlaces;
  } catch (error) {
    if (
      !isAbortError(error) &&
      isCurrentPlaceRequest(
        requestId,

        routeRevision,

        controller.signal,
      )
    ) {
      placeSearchStatus = "error";

      foundPlaces = [];

      console.warn("PochiMap - Lỗi tìm địa điểm:", error);
    }

    return [];
  } finally {
    if (requestId === placeRequestId) {
      placeRequestController = null;

      isSearchingPlaces = false;

      renderPlaceResults();
    }
  }
}

// 220. CHUẨN HÓA TÌM KIẾM TRỰC TIẾP
function normalizeDirectSearchPlace(suggestion) {
  if (!isValidPoint(suggestion)) {
    return null;
  }

  const id =
    suggestion.osmId != null && suggestion.osmType
      ? `${suggestion.osmType}:${suggestion.osmId}`
      : `direct:${suggestion.latitude.toFixed(6)}:${suggestion.longitude.toFixed(6)}`;

  return {
    ...suggestion,

    id,

    name: suggestion.name || suggestion.label || suggestion.address,

    address: suggestion.address || suggestion.label || "",

    category: "direct",

    source: "direct-search",
  };
}

// 221. LOẠI BỎ KẾT QUẢ TRÙNG
function removeDuplicatePlaces(places) {
  const uniquePlaces = [];

  for (const place of places) {
    const duplicate = uniquePlaces.some((existing) =>
      areSamePlaces(existing, place),
    );

    if (!duplicate) {
      uniquePlaces.push(place);
    }
  }

  return uniquePlaces;
}

// 222. HIỂN THỊ TÌM KIẾM TRỰC TIẾP
function renderDirectSearchResults() {
  if (!directPlaceSearchResults) {
    return;
  }

  const query = directPlaceSearchInput?.value.trim() || "";

  directPlaceSearchResults.setAttribute(
    "aria-busy",

    String(directSearchStatus === "loading"),
  );

  if (query.length < MIN_SEARCH_LENGTH) {
    directPlaceSearchResults.replaceChildren();

    setVisible(directPlaceSearchResults, false);

    return;
  }

  setVisible(directPlaceSearchResults, true);

  if (directSearchStatus === "loading") {
    renderPlaceStatus(
      directPlaceSearchResults,

      translate(
        "Pochi đang tìm địa điểm...",

        "Pochi is searching for places...",
      ),

      true,
    );

    return;
  }

  if (directSearchStatus === "error") {
    renderPlaceStatus(
      directPlaceSearchResults,

      translate(
        "Không thể tìm kiếm địa điểm lúc này.",

        "Unable to search for places right now.",
      ),
    );

    return;
  }

  if (directSearchPlaces.length === 0) {
    renderPlaceStatus(
      directPlaceSearchResults,

      translate(
        "Chưa tìm thấy địa điểm phù hợp.",

        "No matching places found.",
      ),
    );

    return;
  }

  const fragment = document.createDocumentFragment();

  for (const place of directSearchPlaces) {
    fragment.appendChild(createPlaceCard(place, true));
  }

  directPlaceSearchResults.replaceChildren(fragment);
}

// 223. TÌM KIẾM ĐỊA ĐIỂM TRỰC TIẾP
async function searchDirectPlaces(query, requestId) {
  if (requestId !== directSearchRequestId || isNavigationActive()) {
    return;
  }

  const controller = new AbortController();

  directSearchController = controller;

  isDirectSearching = true;

  directSearchStatus = "loading";

  renderDirectSearchResults();

  try {
    const suggestions = await fetchLocationSuggestions(
      query,

      controller.signal,
    );

    if (
      requestId !== directSearchRequestId ||
      controller.signal.aborted ||
      directPlaceSearchInput?.value.trim() !== query
    ) {
      return;
    }

    const places = suggestions

      .map(normalizeDirectSearchPlace)

      .filter(Boolean);

    directSearchPlaces = removeDuplicatePlaces(places).slice(
      0,
      MAX_SUGGESTIONS,
    );

    directSearchStatus = "success";
  } catch (error) {
    if (!isAbortError(error) && requestId === directSearchRequestId) {
      directSearchStatus = "error";

      directSearchPlaces = [];
    }
  } finally {
    if (requestId === directSearchRequestId) {
      directSearchController = null;

      isDirectSearching = false;

      renderDirectSearchResults();
    }
  }
}

// 224. LÊN LỊCH TÌM KIẾM TRỰC TIẾP
function scheduleDirectPlaceSearch() {
  cancelDirectSearch();

  if (isNavigationActive()) {
    return;
  }

  const query = directPlaceSearchInput?.value.trim() || "";

  directSearchPlaces = [];

  updateClearButtons();

  if (query.length < MIN_SEARCH_LENGTH) {
    directSearchStatus = "idle";

    renderDirectSearchResults();

    return;
  }

  directSearchStatus = "loading";

  renderDirectSearchResults();

  const requestId = directSearchRequestId;

  directSearchTimer = setTimeout(() => {
    directSearchTimer = null;

    void searchDirectPlaces(query, requestId);
  }, DIRECT_SEARCH_DELAY);
}

// 225. XÓA TÌM KIẾM TRỰC TIẾP
function clearDirectPlaceSearch(options = {}) {
  cancelDirectSearch();

  if (directPlaceSearchInput) {
    directPlaceSearchInput.value = "";
  }

  directSearchPlaces = [];

  directSearchStatus = "idle";

  renderDirectSearchResults();

  updateClearButtons();

  // Chỉ xóa kết quả tìm kiếm. Không xóa điểm dừng đã chọn.
  if (options.focus !== false) {
    directPlaceSearchInput?.focus();
  }
}

// 226. THU GỌN TÌM KIẾM TRỰC TIẾP
function setDirectSearchExpanded(expanded) {
  isDirectSearchExpanded = Boolean(expanded);

  setVisible(directSearchContent, isDirectSearchExpanded);

  toggleDirectSearchButton?.setAttribute(
    "aria-expanded",

    String(isDirectSearchExpanded),
  );

  if (!isDirectSearchExpanded) {
    cancelDirectSearch();

    if (directSearchStatus === "loading") {
      directSearchStatus = "idle";
    }
  } else if (directPlaceSearchInput?.value.trim().length >= MIN_SEARCH_LENGTH) {
    scheduleDirectPlaceSearch();
  }
}

// 227. THU GỌN DANH MỤC
function setCategoryExpanded(expanded) {
  isCategoryExpanded = Boolean(expanded);

  setVisible(categoryContent, isCategoryExpanded);

  toggleCategoryButton?.setAttribute(
    "aria-expanded",

    String(isCategoryExpanded),
  );

  categorySection?.classList.toggle(
    "is-collapsed",

    !isCategoryExpanded,
  );
}

// 228. XÓA BỘ LỌC DANH MỤC
function resetCategoryFilters() {
  if (isNavigationActive()) {
    return false;
  }

  cancelPlaceRequest();

  selectedCategories.clear();

  foundPlaces = [];

  placeSearchStatus = "idle";

  renderPlaceCategories();

  renderPlaceResults();

  // Giữ nguyên tất cả điểm dừng
  // mà người dùng đã chọn.

  return true;
}

// 229. XÓA TOÀN BỘ ĐIỂM DỪNG
function clearAllSelectedStops(options = {}) {
  if (isNavigationActive()) {
    return false;
  }

  const hadStops = selectedPlaces.size > 0;

  if (hadStops && options.confirm !== false) {
    const confirmed = window.confirm(
      translate(
        "Bạn có muốn xóa tất cả điểm dừng đã chọn không?",

        "Do you want to remove all selected stops?",
      ),
    );

    if (!confirmed) {
      return false;
    }
  }

  selectedPlaces.clear();

  if (options.clearCategories) {
    resetCategoryFilters();
  }

  if (hadStops) {
    updateSelectedStops();
  } else {
    renderSelectedStops();

    renderPlaceResults();

    renderDirectSearchResults();
  }

  return true;
}

// 230. CẬP NHẬT TAB KHÁM PHÁ
function updateExploreTabs() {
  const exploring = currentExploreTab === "explore";

  const tabs = [
    {
      button: exploreTabButton,

      selected: exploring,
    },

    {
      button: stopsTabButton,

      selected: !exploring,
    },
  ];

  for (const { button, selected } of tabs) {
    if (!button) continue;

    button.classList.toggle("active", selected);

    button.classList.toggle("is-active", selected);

    button.setAttribute("aria-selected", String(selected));

    button.tabIndex = selected ? 0 : -1;
  }

  setVisible(exploreTabPanel, exploring);

  setVisible(stopsTabPanel, !exploring);
}

// 231. CHUYỂN TAB KHÁM PHÁ
function setExploreTab(tab, options = {}) {
  if (!["explore", "stops"].includes(tab)) {
    return false;
  }

  currentExploreTab = tab;

  updateExploreTabs();

  if (tab === "stops") {
    renderSelectedStops();
  }

  if (options.focus) {
    const button = tab === "explore" ? exploreTabButton : stopsTabButton;

    button?.focus();
  }

  return true;
}

// 232. ĐIỀU KHIỂN TAB BẰNG PHÍM
function handleExploreTabKeydown(event) {
  if (event.target !== exploreTabButton && event.target !== stopsTabButton) {
    return;
  }

  let nextTab;

  switch (event.key) {
    case "ArrowLeft":
    case "ArrowRight":
      nextTab = currentExploreTab === "explore" ? "stops" : "explore";

      break;

    case "Home":
      nextTab = "explore";

      break;

    case "End":
      nextTab = "stops";

      break;

    default:
      return;
  }

  event.preventDefault();

  setExploreTab(
    nextTab,

    {
      focus: true,
    },
  );
}

// 233. KIỂM TRA BẢNG KHÁM PHÁ
function isPlaceModalOpen() {
  return Boolean(
    placeModal &&
    !placeModal.hidden &&
    !placeModal.classList.contains("is-hidden"),
  );
}

// 234. KIỂM TRA QUYỀN KHÁM PHÁ
function canOpenPlaceModal() {
  return (
    !isNavigationActive() &&
    !isHomePageVisible() &&
    (hasFoundRoute || selectedPlaces.size > 0)
  );
}

// 235. MỞ BẢNG KHÁM PHÁ
function openPlaceModal(tab = "explore") {
  if (!placeModal || !canOpenPlaceModal()) {
    return false;
  }

  cancelAllSuggestions();

  hideAllEndpointSuggestions();

  if (!isPlaceModalOpen()) {
    previousExploreFocus = document.activeElement;
  }

  setVisible(placeModal, true);
  setVisible(categorySection, true);
  setCategoryExpanded(true);
  placeModal.setAttribute("aria-hidden", "false");

  setExploreTab(tab);

  renderPlaceCategories();

  renderSelectedStops();

  renderPlaceResults();

  renderDirectSearchResults();

  closePlaceModalButton?.focus({
    preventScroll: true,
  });

  if (selectedCategories.size > 0 && hasFoundRoute && !isSearchingPlaces) {
    void searchPlacesAlongRoute();
  }

  return true;
}

// 236. ĐÓNG BẢNG KHÁM PHÁ
function closePlaceModal(options = {}) {
  if (!placeModal) {
    return false;
  }

  const wasOpen = isPlaceModalOpen();

  cancelPlaceRequest();

  cancelDirectSearch();

  if (placeSearchStatus === "loading") {
    placeSearchStatus = "idle";
  }

  if (directSearchStatus === "loading") {
    directSearchStatus = "idle";
  }

  setVisible(placeModal, false);

  placeModal.setAttribute("aria-hidden", "true");

  if (wasOpen && options.restoreFocus !== false) {
    const target = previousExploreFocus?.isConnected
      ? previousExploreFocus
      : explorePlacesButton;

    target?.focus({
      preventScroll: true,
    });
  }

  previousExploreFocus = null;

  return true;
}

// 237. XÁC NHẬN ĐIỂM DỪNG
function confirmPlaceSelection() {
  // Điểm dừng được cập nhật ngay khi chọn hoặc thay đổi thứ tự.
  // Nút xác nhận chỉ đóng bảng, không chạy Dijkstra lần nữa.
  closePlaceModal();
}

// 238. KHỞI TẠO TÌM KIẾM TRỰC TIẾP
function setupDirectPlaceSearch(signal) {
  let composing = false;

  directPlaceSearchInput?.addEventListener(
    "compositionstart",
    () => {
      composing = true;

      cancelDirectSearch();
    },
    { signal },
  );

  directPlaceSearchInput?.addEventListener(
    "compositionend",
    () => {
      composing = false;

      scheduleDirectPlaceSearch();
    },
    { signal },
  );

  directPlaceSearchInput?.addEventListener(
    "input",
    (event) => {
      if (!composing && !event.isComposing) {
        scheduleDirectPlaceSearch();
      }
    },
    { signal },
  );

  directPlaceSearchInput?.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Enter" || event.isComposing || composing) {
        return;
      }

      event.preventDefault();

      const query = directPlaceSearchInput.value.trim();

      if (query.length < MIN_SEARCH_LENGTH) {
        return;
      }

      cancelDirectSearch();

      void searchDirectPlaces(query, directSearchRequestId);
    },
    { signal },
  );

  clearDirectSearchButton?.addEventListener(
    "click",
    () => {
      clearDirectPlaceSearch();
    },
    { signal },
  );

  toggleDirectSearchButton?.addEventListener(
    "click",
    () => {
      setDirectSearchExpanded(!isDirectSearchExpanded);
    },
    { signal },
  );
}

// 239. KHỞI TẠO DANH MỤC
function setupPlaceCategoryEvents(signal) {
  toggleCategoryButton?.addEventListener(
    "click",
    () => {
      setCategoryExpanded(!isCategoryExpanded);
    },
    { signal },
  );

  resetCategoryFiltersButton?.addEventListener("click", resetCategoryFilters, {
    signal,
  });

  clearCategoriesButton?.addEventListener(
    "click",
    () => {
      clearAllSelectedStops({
        clearCategories: true,

        confirm: true,
      });
    },
    { signal },
  );

  renderPlaceCategories();

  updateSelectedCategoryCount();
}

// 240. KHỞI TẠO BẢNG KHÁM PHÁ
function setupPlaceModalEvents(signal) {
  explorePlacesButton?.addEventListener(
    "click",
    () => {
      openPlaceModal("explore");
    },
    { signal },
  );

  closePlaceModalButton?.addEventListener(
    "click",
    () => {
      closePlaceModal();
    },
    { signal },
  );

  placeModalOverlay?.addEventListener(
    "click",
    (event) => {
      if (event.target === placeModalOverlay) {
        closePlaceModal();
      }
    },
    { signal },
  );

  confirmPlaceSelectionButton?.addEventListener(
    "click",
    confirmPlaceSelection,
    { signal },
  );

  exploreTabButton?.addEventListener(
    "click",
    () => {
      setExploreTab("explore");
    },
    { signal },
  );

  stopsTabButton?.addEventListener(
    "click",
    () => {
      setExploreTab("stops");
    },
    { signal },
  );

  addMoreStopsButton?.addEventListener(
    "click",
    () => {
      setExploreTab(
        "explore",

        {
          focus: true,
        },
      );
    },
    { signal },
  );

  exploreTabs?.addEventListener("keydown", handleExploreTabKeydown, { signal });

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && isPlaceModalOpen()) {
        event.preventDefault();

        closePlaceModal();
      }
    },
    { signal },
  );
}

// 241. CẬP NHẬT QUYỀN ĐIỀU KHIỂN
function updatePlaceControlLock() {
  const locked = isNavigationActive();

  if (directPlaceSearchInput) {
    directPlaceSearchInput.readOnly = locked;
  }

  setButtonEnabled(clearCategoriesButton, !locked);

  setButtonEnabled(clearDirectSearchButton, !locked);

  setButtonEnabled(
    explorePlacesButton,

    !locked && canOpenPlaceModal(),
  );

  renderPlaceCategories();

  renderSelectedStops();

  renderPlaceResults();

  renderDirectSearchResults();
}

// 242. THỐNG KÊ ĐỊA ĐIỂM
function getPlaceModuleStats() {
  return {
    availableCategories: placeCategories.length,

    selectedCategoryCount: selectedCategories.size,

    categoryResultCount: foundPlaces.length,

    directResultCount: directSearchPlaces.length,

    selectedStopCount: selectedPlaces.size,

    searchingCategories: isSearchingPlaces,

    searchingDirectly: isDirectSearching,

    categorySearchStatus: placeSearchStatus,

    directSearchStatus,

    maximumRouteDistance: MAX_PLACE_ROUTE_DISTANCE,

    modalOpen: isPlaceModalOpen(),

    activeTab: currentExploreTab,
  };
}

// 243. KHỞI TẠO MODULE ĐỊA ĐIỂM
function setupPlaceInterface(signal) {
  setupDirectPlaceSearch(signal);

  setupPlaceCategoryEvents(signal);

  setupPlaceModalEvents(signal);

  setDirectSearchExpanded(true);

  setCategoryExpanded(true);

  setExploreTab("explore");

  closePlaceModal({
    restoreFocus: false,
  });

  renderPlaceResults();

  renderDirectSearchResults();

  renderSelectedStops();

  updatePlaceControlLock();

  signal.addEventListener(
    "abort",
    () => {
      cancelPlaceRequest();

      cancelDirectSearch();

      closePlaceModal({
        restoreFocus: false,
      });
    },
    { once: true },
  );
}

// 244. TẠO ICON ĐIỂM ĐẦU VÀ CUỐI
function createEndpointMarkerIcon(endpoint) {
  const isStart = endpoint === "start";

  return L.icon({
    iconUrl: `${import.meta.env.BASE_URL}assets/icons/markers/${
      isStart ? "start.webp" : "destination.webp"
    }`,

    iconSize: isStart ? [32, 40] : [36, 44],

    iconAnchor: isStart ? [16, 40] : [18, 44],

    popupAnchor: [0, -36],

    className: `journey-endpoint-marker ${endpoint}-marker`,
  });
}

// 245. TẠO POPUP ĐỊA ĐIỂM
function createEndpointPopup(point, endpoint) {
  const container = document.createElement("div");

  container.className = "endpoint-popup";

  const title = createTextElement(
    "strong",
    "endpoint-popup-title",

    endpoint === "start"
      ? translate("Điểm xuất phát", "Starting point")
      : translate("Điểm đến", "Destination"),
  );

  const name = createTextElement(
    "p",
    "endpoint-popup-name",

    point.name || point.address || "—",
  );

  container.append(title, name);

  if (point.address && point.address !== point.name) {
    container.appendChild(
      createTextElement("p", "endpoint-popup-address", point.address),
    );
  }

  return container;
}

// 246. XÓA MARKER ĐIỂM ĐẦU VÀ CUỐI
function clearEndpointMarkers() {
  if (startMarker) {
    startMarker.remove();

    startMarker = null;
  }

  if (endMarker) {
    endMarker.remove();

    endMarker = null;
  }
}

// 247. HIỂN THỊ MARKER
function updateEndpointMarkers(result = currentRouteResult) {
  clearEndpointMarkers();

  if (!result) {
    return;
  }

  const start = result.start;

  const end = result.end;

  if (isValidPoint(start)) {
    startMarker = L.marker(
      [start.latitude, start.longitude],

      {
        icon: createEndpointMarkerIcon("start"),

        zIndexOffset: 500,
      },
    ).addTo(map);

    startMarker.bindPopup(createEndpointPopup(start, "start"));
  }

  if (isValidPoint(end)) {
    endMarker = L.marker(
      [end.latitude, end.longitude],

      {
        icon: createEndpointMarkerIcon("end"),

        zIndexOffset: 500,
      },
    ).addTo(map);

    endMarker.bindPopup(createEndpointPopup(end, "end"));
  }
}

// 248. CHUẨN HÓA TỌA ĐỘ BẢN ĐỒ
function normalizeRouteCoordinate(point) {
  if (!point) {
    return null;
  }

  const latitude = Array.isArray(point)
    ? point[0]
    : (point.latitude ?? point.lat);

  const longitude = Array.isArray(point)
    ? point[1]
    : (point.longitude ?? point.lon ?? point.lng);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

// 249. THÊM TỌA ĐỘ KHÔNG TRÙNG
function appendRouteCoordinate(coordinates, point) {
  const normalized = normalizeRouteCoordinate(point);

  if (!normalized) {
    return;
  }

  const previous = coordinates[coordinates.length - 1];

  if (
    previous &&
    previous.latitude === normalized.latitude &&
    previous.longitude === normalized.longitude
  ) {
    return;
  }

  coordinates.push(normalized);
}

// 250. TẠO BẢNG TRA CỨU ĐỈNH
function createRouteVertexMap(graph) {
  return new Map((graph?.vertices || []).map((vertex) => [vertex.id, vertex]));
}

// 251. LẤY TỌA ĐỘ TỪ CẠNH
function getRouteEdgeCoordinates(edge, vertexMap) {
  if (edge.type === "board" || edge.type === "alight" || edge.type === "stop") {
    return [];
  }

  const coordinates = [];

  if (Array.isArray(edge.coordinates) && edge.coordinates.length >= 2) {
    for (const point of edge.coordinates) {
      appendRouteCoordinate(coordinates, point);
    }
  }

  if (coordinates.length >= 2) {
    return coordinates;
  }

  const from = normalizeRouteCoordinate(vertexMap.get(edge.from));

  const to = normalizeRouteCoordinate(vertexMap.get(edge.to));

  if (!from || !to) {
    return [];
  }

  return [from, to];
}

// 252. LẤY TỌA ĐỘ TUYẾN ĐƯỜNG
function getRouteCoordinates(result) {
  if (!result?.graph) {
    return [];
  }

  const coordinates = [];

  const vertexMap = createRouteVertexMap(result.graph);

  for (const edge of result.pathEdges || []) {
    const edgeCoordinates = getRouteEdgeCoordinates(edge, vertexMap);

    for (const point of edgeCoordinates) {
      appendRouteCoordinate(coordinates, point);
    }
  }

  if (coordinates.length === 0) {
    for (const vertexId of result.path || []) {
      appendRouteCoordinate(coordinates, vertexMap.get(vertexId));
    }
  }

  return coordinates;
}

// 253. ĐƯA HÀNH TRÌNH VÀO TẦM NHÌN
function fitJourneyBounds(result = currentRouteResult) {
  if (!result) {
    return false;
  }

  const coordinates = [
    ...getRouteCoordinates(result),

    ...(result.journeyPoints || []),
  ];

  const points = coordinates

    .map(normalizeRouteCoordinate)

    .filter(Boolean)

    .map((point) => [point.latitude, point.longitude]);

  if (points.length === 0) {
    return false;
  }

  updateMapSize();

  if (points.length === 1) {
    map.setView(points[0], 16);

    return true;
  }

  const bounds = L.latLngBounds(points);

  if (!bounds.isValid()) {
    return false;
  }

  const mobile = window.innerWidth <= 768;

  map.fitBounds(
    bounds,

    {
      padding: mobile ? [25, 25] : [60, 60],

      maxZoom: 16,

      animate: false,
    },
  );

  return true;
}

// 254. HIỂN THỊ TUYẾN ĐƯỜNG
function renderCurrentRoute(result = currentRouteResult, options = {}) {
  if (!result) {
    return false;
  }

  const displayOptions = {
    vehicle: result.vehicle,

    weight: result.weight,

    language: currentLanguage,

    theme: getCurrentTheme(),

    fitBounds: false,

    showIntermediateStops: false,
  };

  if (result.vehicle === "bus") {
    displayBusRoute(
      map,

      result,

      displayOptions,
    );
  } else {
    displayRoute(
      map,

      result.graph,

      result.path,

      result.pathEdges,

      displayOptions,
    );
  }

  updateEndpointMarkers(result);

  displaySelectedPlaces(result.intermediateStops || []);

  if (options.fit !== false) {
    fitJourneyBounds(result);
  }

  return true;
}

// 255. TẠO THÔNG TIN KẾT QUẢ
function createRouteResultMetric(label, value, className = "") {
  const container = createTextElement(
    "div",
    `route-result-metric ${className}`.trim(),
  );

  const labelElement = createTextElement("span", "route-result-label", label);

  const valueElement = createTextElement("strong", "route-result-value", value);

  container.append(labelElement, valueElement);

  return container;
}

// 256. HIỂN THỊ THÔNG BÁO TÌM ĐƯỜNG
function showRouteMessage(message, type = "info") {
  if (!routeResult) {
    return;
  }

  routeResult.classList.remove(
    "is-loading",
    "is-error",
    "is-success",
    "is-info",
  );

  routeResult.classList.add(`is-${type}`);

  routeResult.setAttribute("aria-live", "polite");

  routeResult.setAttribute("aria-busy", String(type === "loading"));

  const content = createTextElement("p", "route-result-message", message);

  routeResult.replaceChildren(content);

  setVisible(routeResult, true);
}

// 257. HIỂN THỊ KẾT QUẢ DIJKSTRA
function showRouteResult(result = currentRouteResult) {
  if (!routeResult || !result) {
    return;
  }

  routeResult.classList.remove("is-loading", "is-error", "is-info");

  routeResult.classList.add("is-success");

  routeResult.setAttribute("aria-busy", "false");

  routeResult.replaceChildren();

  setVisible(routeResult, false);
}

// 258. LẤY VÙNG CHI TIẾT HÀNH TRÌNH
function getJourneyDetailsContainer() {
  let container = document.getElementById("journey-details-container");

  if (!container && routeResult) {
    container = document.createElement("div");

    container.id = "journey-details-container";

    routeResult.insertAdjacentElement("afterend", container);
  }

  return container;
}

// 259. HIỂN THỊ CHI TIẾT HÀNH TRÌNH
function renderJourneyDetails(result = currentRouteResult) {
  const container = getJourneyDetailsContainer();

  if (!container) {
    return;
  }

  if (!result) {
    clearJourneyDetails(container);

    setVisible(container, false);

    return;
  }

  setVisible(container, true);

  displayJourneyDetails(
    container,

    result,

    currentLanguage,
  );
}

// 260. CẬP NHẬT KHÁM PHÁ ĐỊA ĐIỂM
function updateExplorePrompt() {
  const available = canOpenPlaceModal();

  setVisible(explorePrompt, available);

  setButtonEnabled(explorePlacesButton, available);
}

// 261. CẬP NHẬT NÚT TÌM ĐƯỜNG
function updateRouteButtonState() {
  const enabled =
    !isCalculatingRoute &&
    !isSearchingEndpoints &&
    !isStartingNavigation &&
    !isNavigationActive() &&
    !isHomePageVisible() &&
    hasBothEndpoints();

  setButtonEnabled(findRouteButton, enabled);

  findRouteButton?.setAttribute("aria-busy", String(isCalculatingRoute));

  findRouteButton?.classList.toggle("is-loading", isCalculatingRoute);
}

// 262. XÓA HIỂN THỊ TUYẾN ĐƯỜNG
function clearRoutePresentation(options = {}) {
  clearRoute(map);

  clearEndpointMarkers();

  renderJourneyDetails(null);

  if (!options.keepStops) {
    clearSelectedPlaces();
  }

  if (options.keepMessage !== true) {
    routeResult?.replaceChildren();

    setVisible(routeResult, false);
  }
}

// 263. ĐẶT LẠI DỮ LIỆU TUYẾN
function resetRoutePresentation(options = {}) {
  currentRouteResult = null;

  currentRouteCoordinates = [];

  currentRouteSegments = [];

  currentRouteOptions = null;

  if (options.keepMessage !== true) {
    currentRouteMessage = null;
  }

  hasFoundRoute = false;

  currentRouteRevision++;

  clearRoutePresentation(options);

  if (!options.keepStops) {
    selectedPlaces.clear();
  }

  if (!options.keepCategories) {
    selectedCategories.clear();
  }

  if (!options.keepPlaceResults) {
    foundPlaces = [];

    placeSearchStatus = "idle";
  } else if (placeSearchStatus === "loading") {
    placeSearchStatus = "idle";
  }

  if (options.keepStops) {
    displaySelectedPlaces(getIntermediateStops());
  }

  renderSelectedStops();

  renderPlaceCategories();

  renderPlaceResults();

  renderDirectSearchResults();

  updateExplorePrompt();

  updateRouteButtonState();
}

// 263A. HỦY TUYẾN ĐƯỜNG CŨ
function invalidateCurrentRoute(options = {}) {
  cancelRouteRequest();
  cancelPlaceRequest();

  currentRouteSegments = [];
  currentRouteOptions = null;

  if (options.keepMessage !== true) {
    currentRouteMessage = null;
  }

  resetRoutePresentation(options);

  if (!isNavigationActive()) {
    clearNavigationRoute();
  }
}

// 264. KIỂM TRA KẾT QUẢ HÀNH TRÌNH
function isValidJourneyResult(result) {
  return Boolean(
    result &&
    result.graph &&
    isValidPoint(result.start) &&
    isValidPoint(result.end) &&
    Array.isArray(result.path) &&
    result.path.length > 0 &&
    Array.isArray(result.pathEdges) &&
    isNonNegativeNumber(result.totalDistance) &&
    isNonNegativeNumber(result.totalWeight) &&
    isNonNegativeNumber(result.totalTime),
  );
}

// 265. ÁP DỤNG KẾT QUẢ HÀNH TRÌNH
function applyJourneyResult(result, options = {}) {
  if (!isValidJourneyResult(result)) {
    throw createRouteError("INVALID_ROUTE_RESULT");
  }

  currentRouteResult = result;

  currentRouteCoordinates = getRouteCoordinates(result);

  currentRouteOptions = {
    vehicle: result.vehicle,
    weight: result.weight,
  };

  currentRouteMessage = null;

  currentRouteRevision++;

  hasFoundRoute = true;

  renderCurrentRoute(result, {
    fit: options.fit !== false,
  });

  currentRouteSegments = getDisplayedRouteSegments();

  showRouteResult(result);

  renderJourneyDetails(result);

  renderSelectedStops();

  updateExplorePrompt();

  updateRouteButtonState();

  if (options.log !== false) {
    logRouteStatistics(result);
  }

  if (
    options.refreshPlaces !== false &&
    selectedCategories.size > 0 &&
    isPlaceModalOpen() &&
    !isNavigationActive()
  ) {
    void searchPlacesAlongRoute();
  }

  return result;
}

// 266. CHUẨN HÓA ĐIỂM ĐÃ XÁC ĐỊNH
function createResolvedJourneyPoint(endpoint, resolved) {
  const state = endpointStates[endpoint];

  const coordinates = normalizeRouteCoordinate(
    resolved?.coordinates || resolved || state.coordinates,
  );

  if (!coordinates) {
    return null;
  }

  const input = endpoint === "start" ? startInput : endInput;

  const name = resolved?.name || state.name || input?.value.trim() || "";

  return {
    ...state,

    ...resolved,

    ...coordinates,

    name,

    address: resolved?.address || input?.value.trim() || name,

    source: resolved?.source || state.source || "manual",

    originalSource: resolved?.originalSource ?? state.originalSource,

    syncEligible: resolved?.syncEligible ?? state.syncEligible,

    coordinates: {
      ...coordinates,
    },
  };
}

// 267. KIỂM TRA NGUỒN ĐỊA CHỈ RIÊNG TƯ
function isPrivateJourneyEndpoint(point) {
  if (!point) {
    return true;
  }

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

  return (
    privateSources.has(point.source) ||
    privateSources.has(point.originalSource) ||
    point.isGPS === true ||
    point.isCurrentLocation === true ||
    point.isGPSDerived === true ||
    point.usesCurrentLocation === true ||
    point.isSavedLocation === true
  );
}

// 268. LƯU LỊCH SỬ TÌM ĐƯỜNG
function saveResolvedJourneyHistory(start, end, options = {}) {
  if (
    options.saveHistory === false ||
    options.source === "reroute" ||
    options.source === "navigation"
  ) {
    return;
  }

  const preparePoint = (point) => {
    if (isPrivateJourneyEndpoint(point)) {
      return {
        ...point,

        saveHistory: false,

        isGPSDerived: true,
      };
    }

    if (point.originalSource === "legacy" || point.syncEligible === false) {
      return {
        ...point,

        source: "legacy",

        originalSource: "legacy",

        syncEligible: false,
      };
    }

    return point;
  };

  saveJourneySearchHistory(
    preparePoint(start),

    preparePoint(end),

    {
      source: options.source || "manual",
    },
  );
}

// 269. THỰC HIỆN TÌM ĐƯỜNG
async function calculateRoute(options = {}) {
  if (isStartingNavigation || isNavigationActive() || isHomePageVisible()) {
    return null;
  }

  if (!hasBothEndpoints()) {
    showRouteMessage(
      translate(
        "Bạn hãy nhập đầy đủ điểm xuất phát và điểm đến nhé!",

        "Please enter both your starting point and destination.",
      ),

      "error",
    );

    return null;
  }

  cancelRouteRequest();

  cancelPlaceRequest();

  const controller = new AbortController();

  routeRequestController = controller;

  const requestId = routeRequestId;

  const signal = controller.signal;

  const vehicle = getSelectedVehicle();

  const weight = getSelectedWeight();

  const intermediateStops = getIntermediateStops();

  isCalculatingRoute = true;

  resetRoutePresentation({
    keepStops: true,

    keepCategories: true,

    keepPlaceResults: true,
  });

  updateRouteButtonState();

  synchronizeNavigationPresentation();

  showRouteMessage(
    translate(
      "Pochi đang xác định tọa độ địa điểm...",

      "Pochi is locating your places...",
    ),

    "loading",
  );

  try {
    // Xác định tọa độ của hai đầu hành trình từ phần 3.

    const resolved = await resolveJourneyEndpoints(signal);

    ensureRouteRequest(requestId, signal);

    const start = createResolvedJourneyPoint(
      "start",

      resolved?.start,
    );

    const end = createResolvedJourneyPoint(
      "end",

      resolved?.end,
    );

    if (!start) {
      throw createRouteError("START_NOT_FOUND");
    }

    if (!end) {
      throw createRouteError("END_NOT_FOUND");
    }

    showRouteMessage(
      translate(
        "Pochi đang tải dữ liệu và tìm đường phù hợp...",

        "Pochi is loading map data and finding your route...",
      ),

      "loading",
    );

    const result = await computeJourneyRoute(
      start,

      end,

      intermediateStops,

      {
        vehicle,

        weight,

        requestId,

        signal,
      },
    );

    ensureRouteRequest(requestId, signal);

    applyJourneyResult(
      result,

      {
        fit: options.fit !== false,
      },
    );

    saveResolvedJourneyHistory(
      start,

      end,

      {
        source: options.source,

        saveHistory: options.saveHistory !== false,
      },
    );

    return result;
  } catch (error) {
    if (isAbortError(error) || requestId !== routeRequestId) {
      return null;
    }

    resetRoutePresentation({
      keepStops: true,

      keepCategories: true,

      keepPlaceResults: true,
    });

    showRouteMessage(
      getRouteErrorMessage(error),

      "error",
    );

    console.warn("PochiMap - Không thể tìm đường:", error);

    return null;
  } finally {
    if (requestId === routeRequestId) {
      routeRequestController = null;

      isCalculatingRoute = false;

      updateRouteButtonState();

      updateExplorePrompt();
    }
  }
}

// 270. TỰ ĐỘNG TÍNH LẠI TUYẾN
function scheduleRouteRecalculation(source = "automatic") {
  if (routeRecalculateTimer !== null) {
    clearTimeout(routeRecalculateTimer);

    routeRecalculateTimer = null;
  }

  if (isNavigationActive() || isHomePageVisible() || !hasBothEndpoints()) {
    return;
  }

  showRouteMessage(
    translate(
      "Pochi đang cập nhật hành trình...",

      "Pochi is updating your journey...",
    ),

    "loading",
  );

  routeRecalculateTimer = setTimeout(() => {
    routeRecalculateTimer = null;

    void calculateRoute({
      source,

      fit: false,

      saveHistory: false,
    });
  }, 350);
}

// 271. HỦY LỊCH TÍNH LẠI TUYẾN
function cancelScheduledRouteRecalculation() {
  if (routeRecalculateTimer !== null) {
    clearTimeout(routeRecalculateTimer);

    routeRecalculateTimer = null;
  }
}

// 272. XỬ LÝ NÚT TÌM ĐƯỜNG
async function handleFindRoute() {
  if (isCalculatingRoute || isNavigationActive()) {
    return;
  }

  cancelScheduledRouteRecalculation();

  cancelAllSuggestions();

  hideAllEndpointSuggestions();

  hideSearchHistory();

  await calculateRoute({
    source: "manual",

    fit: true,

    saveHistory: true,
  });
}

// 273. XỬ LÝ ĐỔI CHẾ ĐỘ TÌM ĐƯỜNG
function handleRoutingOptionChange(source = "route-mode") {
  if (isNavigationActive()) {
    return;
  }

  const shouldRecalculate =
    hasFoundRoute ||
    Boolean(currentRouteResult) ||
    isCalculatingRoute ||
    routeRecalculateTimer !== null;

  cancelRouteRequest();

  cancelPlaceRequest();

  resetRoutePresentation({
    keepStops: true,

    keepCategories: true,

    keepPlaceResults: false,
  });

  if (shouldRecalculate && hasBothEndpoints()) {
    scheduleRouteRecalculation(source);
  }
}

// 274. ĐIỀU KHIỂN TÌM ĐƯỜNG BẰNG ENTER
function handleRouteEnter(event) {
  if (
    event.key !== "Enter" ||
    event.isComposing ||
    event.defaultPrevented ||
    isNavigationActive()
  ) {
    return;
  }

  if (event.target === startInput) {
    event.preventDefault();

    endInput?.focus();

    return;
  }

  if (event.target === endInput) {
    event.preventDefault();

    if (hasBothEndpoints()) {
      void handleFindRoute();
    }
  }
}

// 275. CẬP NHẬT NGÔN NGỮ KẾT QUẢ
function refreshRoutePresentationLanguage() {
  if (currentRouteResult) {
    showRouteResult(currentRouteResult);

    renderJourneyDetails(currentRouteResult);

    updateEndpointMarkers(currentRouteResult);
  }

  renderSelectedStops();

  renderPlaceCategories();

  renderPlaceResults();

  renderDirectSearchResults();

  updateExplorePrompt();

  updateRouteButtonState();
}

// 276. CẬP NHẬT CHỦ ĐỀ TUYẾN ĐƯỜNG
function refreshRoutePresentationTheme() {
  if (!currentRouteResult) {
    return;
  }

  if (isNavigationActive()) {
    return;
  }

  renderCurrentRoute(
    currentRouteResult,

    {
      fit: false,
    },
  );
}

// 277. KIỂM TRA KHẢ NĂNG DẪN ĐƯỜNG
function canNavigateCurrentJourney() {
  if (
    !hasFoundRoute ||
    !currentRouteResult ||
    isCalculatingRoute ||
    currentRouteCoordinates.length < 2
  ) {
    return false;
  }

  return currentRouteResult.totalDistance > 0 && Boolean(navigator.geolocation);
}

// 278. LẤY DỮ LIỆU DẪN ĐƯỜNG
function getCurrentJourneyNavigationData() {
  if (!canNavigateCurrentJourney()) {
    return null;
  }

  const result = currentRouteResult;

  return {
    result,

    graph: result.graph,

    coordinates: currentRouteCoordinates.map((point) => ({
      ...point,
    })),

    vehicle: result.vehicle,

    weight: result.weight,

    start: { ...result.start },

    end: { ...result.end },

    intermediateStops: (result.intermediateStops || []).map((place) => ({
      ...place,
    })),

    routeRevision: currentRouteRevision,
  };
}

// 279. THỐNG KÊ HÀNH TRÌNH HIỆN TẠI
function getCurrentJourneyStats() {
  return {
    hasRoute: hasFoundRoute,

    calculating: isCalculatingRoute,

    routeRevision: currentRouteRevision,

    coordinateCount: currentRouteCoordinates.length,

    hasStartMarker: Boolean(startMarker),

    hasEndMarker: Boolean(endMarker),

    canNavigate: canNavigateCurrentJourney(),

    selectedStopCount: selectedPlaces.size,

    algorithm: getRouteAlgorithmStats(),

    graphCache: getRoadGraphCacheStats(),
  };
}

// 280. KHỞI TẠO GIAO DIỆN TÌM ĐƯỜNG
function setupRouteInterface(signal) {
  findRouteButton?.addEventListener("click", handleFindRoute, { signal });

  signal.addEventListener(
    "abort",
    () => {
      cancelScheduledRouteRecalculation();

      cancelRouteRequest();

      cancelPlaceRequest();

      clearRoutePresentation();
    },
    { once: true },
  );

  updateRouteButtonState();

  updateExplorePrompt();
}

// 281. MODULE DẪN ĐƯỜNG
import * as navigationModule from "./scripts/navigation.js";

import * as journeyNavigationUI from "./scripts/journeyDisplay.js";

let navigationOriginalResult = null;

let navigationLastStepIndex = -1;

const navigationLockedControls = new Map();

// 282. KIỂM TRA ĐIỀU KIỆN GPS
function canUseNavigationGPS() {
  return window.isSecureContext && Boolean(navigator.geolocation);
}

// 283. THÔNG BÁO DẪN ĐƯỜNG
function showNavigationNotice(message) {
  const element = document.getElementById("navigation-message");

  if (element) {
    element.textContent = message;
  } else {
    showRouteMessage(message, "info");
  }
}

// 284. KIỂM TRA ĐIỀU KIỆN DẪN ĐƯỜNG
function validateNavigationStart() {
  if (isStartingNavigation) {
    return false;
  }

  if (isNavigationActive()) {
    return false;
  }

  if (!canUseNavigationGPS()) {
    showNavigationNotice(
      translate(
        "Dẫn đường cần quyền định vị và kết nối HTTPS.",

        "Navigation requires location access and a secure HTTPS connection.",
      ),
    );

    return false;
  }

  if (!canNavigateCurrentJourney() || routeRecalculateTimer !== null) {
    showNavigationNotice(
      translate(
        "Bạn hãy hoàn thành việc tìm đường trước khi bắt đầu dẫn đường.",

        "Please find a route before starting navigation.",
      ),
    );

    return false;
  }

  return true;
}

// 285. LẤY CÁC NÚT CẦN KHÓA
function getNavigationLockControls() {
  const selectors = [
    "#start",
    "#end",
    "#clear-start",
    "#clear-end",
    "#current-location-button",
    "#swap-route-button",
    "#journey-mode",
    "#journey-mode-select",
    "#route-mode",
    "#vehicle-mode",
    "#vehicle-selector button",
    ".vehicle-button",
    "#find-route",
    "#explore-places-button",
    "#home-button",
    "#direct-place-search",
    "#clear-direct-search",
    "#clear-categories",
    "#reset-category-filters",
  ];

  return Array.from(document.querySelectorAll(selectors.join(",")));
}

// 286. KHÓA GIAO DIỆN KHI DẪN ĐƯỜNG
function setNavigationControlsLocked(locked) {
  if (locked) {
    for (const element of getNavigationLockControls()) {
      if (!("disabled" in element)) {
        continue;
      }

      if (!navigationLockedControls.has(element)) {
        navigationLockedControls.set(element, element.disabled);
      }

      element.disabled = true;
    }
  } else {
    for (const [element, previousState] of navigationLockedControls) {
      if (element.isConnected) {
        element.disabled = previousState;
      }
    }

    navigationLockedControls.clear();
  }

  document.documentElement.classList.toggle("is-navigating", locked);

  // Cập nhật lại trạng thái điều khiển khi mở khóa.
  if (!locked) {
    updateNavigationControlLock();

    updateHomeButton();

    updateNavigationAvailability();
  }

  updatePlaceControlLock();

  updateRouteButtonState();

  updateExplorePrompt();
}

// 287. CẬP NHẬT NÚT BẮT ĐẦU
function updateNavigationAvailability() {
  const startButton = document.querySelector(
    "#start-navigation-button, " +
      "#start-navigation, " +
      "[data-navigation-action='start']",
  );

  const navigationActions = document.getElementById("navigation-actions");

  if (!startButton) {
    return;
  }

  const available =
    canNavigateCurrentJourney() &&
    canUseNavigationGPS() &&
    !isNavigationActive() &&
    !isStartingNavigation &&
    routeRecalculateTimer === null &&
    !isHomePageVisible();

  setButtonEnabled(startButton, available);

  setVisible(startButton, available);

  setVisible(navigationActions, available);
}

// 288. TẠO TÙY CHỌN DẪN ĐƯỜNG
function createNavigationOptions(data) {
  return {
    graph: data.graph,

    coordinates: data.coordinates,

    vehicle: data.vehicle,

    weight: data.weight,

    start: data.start,

    end: data.end,

    intermediateStops: data.intermediateStops,

    startedFromGPS:
      isPrivateJourneyEndpoint(data.start) &&
      ["gps", "geolocation", "current-location"].includes(data.start.source),

    followLocation: true,

    language: currentLanguage,
  };
}

// 289. CHUẨN BỊ TRƯỚC KHI DẪN ĐƯỜNG
function prepareNavigationInterface() {
  cancelScheduledRouteRecalculation();

  cancelRouteRequest();

  cancelPlaceRequest();

  cancelDirectSearch();

  cancelAllSuggestions();

  hideAllEndpointSuggestions();

  hideSearchHistory();

  closePlaceModal({
    restoreFocus: false,
  });

  navigationLastStepIndex = -1;
}

// 290. BẮT ĐẦU DẪN ĐƯỜNG
async function handleStartNavigation() {
  if (!validateNavigationStart()) {
    return false;
  }

  const data = getCurrentJourneyNavigationData();

  if (!data) {
    return false;
  }

  isStartingNavigation = true;

  try {
    updateNavigationAvailability();

    updateNavigationControlLock();

    updateRouteButtonState();

    prepareNavigationInterface();

    navigationOriginalResult = data.result;

    const options = createNavigationOptions(data);

    const started = await navigationModule.startNavigation(
      data.result,
      options,
    );

    if (started === false || !isNavigationActive()) {
      navigationOriginalResult = null;

      return false;
    }

    setNavigationControlsLocked(true);

    const container = getJourneyDetailsContainer();

    if (container) {
      journeyNavigationUI.startJourneyNavigation(container, {
        currentStepIndex: 0,
        expand: true,
      });
    }

    navigationModule.renderNavigationUI();

    return true;
  } catch (error) {
    navigationModule.stopNavigation({
      clearRoute: false,
      source: "start-error",
    });

    navigationOriginalResult = null;

    setNavigationControlsLocked(false);

    showNavigationNotice(
      translate(
        "Chưa thể bắt đầu dẫn đường. Bạn hãy kiểm tra quyền định vị.",
        "Unable to start navigation. Please check location permissions.",
      ),
    );

    console.warn("PochiMap - Lỗi bắt đầu dẫn đường:", error);

    return false;
  } finally {
    isStartingNavigation = false;

    updateNavigationControlLock();

    updateRouteButtonState();

    updateNavigationAvailability();
  }
}

// 291. TÌM BƯỚC HÀNH TRÌNH HIỆN TẠI
function findNavigationJourneyStep(progress, arrived = false) {
  const container = getJourneyDetailsContainer();

  if (!container) {
    return -1;
  }

  const steps = journeyNavigationUI.getJourneyDisplaySteps(container);

  if (!steps?.length) {
    return -1;
  }

  if (arrived) {
    return steps[steps.length - 1].index;
  }

  const legIndex = progress?.currentLegIndex;

  if (!Number.isInteger(legIndex)) {
    return -1;
  }

  const matchingSteps = steps.filter((step) => step.legIndex === legIndex);

  if (matchingSteps.length === 0) {
    return -1;
  }

  const travelTypes = ["travel", "road", "walk", "ride", "transfer"];

  const travelStep = matchingSteps.find((step) =>
    travelTypes.includes(step.type),
  );

  return (travelStep || matchingSteps[0]).index;
}

// 292. CẬP NHẬT CHI TIẾT DẪN ĐƯỜNG
function updateNavigationJourneyDetails(detail = {}) {
  const container = getJourneyDetailsContainer();

  if (!container) {
    return;
  }

  const summary = detail.summary || navigationModule.getNavigationSummary();

  const progress =
    detail.progress || navigationModule.getCurrentRouteProgress();

  if (!summary) {
    return;
  }

  if (summary.arrived) {
    journeyNavigationUI.completeJourneyNavigation(container);

    return;
  }

  if (!summary.active) {
    journeyNavigationUI.stopJourneyNavigation(container);

    return;
  }

  const stepIndex = findNavigationJourneyStep(progress);

  const updates = {};

  if (isNonNegativeNumber(progress?.remainingDistance)) {
    updates.remainingDistance = progress.remainingDistance;
  }

  if (isNonNegativeNumber(progress?.remainingTime)) {
    updates.remainingTime = progress.remainingTime;
  }

  if (stepIndex >= 0) {
    updates.currentStepIndex = stepIndex;

    updates.scrollToStep = stepIndex !== navigationLastStepIndex;

    navigationLastStepIndex = stepIndex;
  }

  journeyNavigationUI.updateJourneyNavigation(
    container,

    updates,
  );
}

// 293. CHUẨN HÓA VỊ TRÍ TÌM LẠI ĐƯỜNG
function createRerouteStartPoint(point) {
  if (!isValidPoint(point)) {
    return null;
  }

  const name = translate("Vị trí hiện tại", "Current location");

  return {
    latitude: point.latitude,

    longitude: point.longitude,

    name,

    address: name,

    source: "reroute",

    isGPS: true,

    isGPSDerived: true,

    isCurrentLocation: true,

    syncEligible: false,

    saveHistory: false,
  };
}

// 294. KIỂM TRA YÊU CẦU TÌM LẠI ĐƯỜNG
function validateRerouteRequest(request) {
  if (!request || !isNavigationActive() || request.signal?.aborted) {
    return false;
  }

  if (!isValidPoint(request.start) || !isValidPoint(request.end)) {
    return false;
  }

  if (!isValidVehicle(request.vehicle) || !isValidWeight(request.weight)) {
    return false;
  }

  if (!Array.isArray(request.intermediateStops)) {
    return false;
  }

  return request.intermediateStops.every(isValidPoint);
}

// 295. TÌM LẠI ĐƯỜNG BẰNG DIJKSTRA
async function handleNavigationReroute(request) {
  if (!validateRerouteRequest(request)) {
    throw createRouteError("INVALID_REROUTE_REQUEST");
  }

  const signal = request.signal;

  ensureRouteRequest(null, signal);

  const start = createRerouteStartPoint(request.start);

  const end = {
    ...request.end,
  };

  // Chỉ lấy các điểm dừng chưa hoàn thành từ navigation.js.
  const remainingStops = request.intermediateStops.map((stop) => ({
    ...stop,
  }));

  const result = await computeJourneyRoute(
    start,

    end,

    remainingStops,

    {
      vehicle: request.vehicle,

      weight: request.weight,

      signal,

      cache: false,

      source: "reroute",
    },
  );

  ensureRouteRequest(null, signal);

  if (!isNavigationActive() || !isValidJourneyResult(result)) {
    throw createRouteError("INVALID_REROUTE_RESULT");
  }

  // Không thay đổi bản đồ tại đây.
  // navigation.js cần xác nhận kết quả trước khi áp dụng.
  return result;
}

// 296. HIỂN THỊ ĐIỂM DỪNG CÒN LẠI
function renderRemainingNavigationStops() {
  const remainingStops = navigationModule.getRemainingNavigationStops();

  if (!Array.isArray(remainingStops)) {
    return;
  }

  displaySelectedPlaces(remainingStops);
}

// 297. ÁP DỤNG TUYẾN TÌM LẠI
function applyNavigationReroute(result) {
  if (!isNavigationActive() || !isValidJourneyResult(result)) {
    return false;
  }

  cancelPlaceRequest();

  applyJourneyResult(
    result,

    {
      fit: false,

      refreshPlaces: false,

      log: true,
    },
  );

  navigationLastStepIndex = -1;

  const container = getJourneyDetailsContainer();

  if (container) {
    journeyNavigationUI.startJourneyNavigation(
      container,

      {
        currentStepIndex: 0,

        expand: true,
      },
    );
  }

  renderRemainingNavigationStops();

  updateNavigationJourneyDetails();

  // Không lưu địa chỉ GPS vào lịch sử tìm kiếm.
  // Không thay đổi Nhà hoặc Trường.
  // Không ghi đè nội dung ô nhập.
  return true;
}

// 298. XỬ LÝ SỰ KIỆN TÌM LẠI ĐƯỜNG
function handleNavigationRerouteEvent(detail = {}) {
  switch (detail.phase) {
    case "success":
      applyNavigationReroute(detail.result);

      break;

    case "failure":
    case "error":
      console.warn("PochiMap - Chưa tìm lại được đường.");

      break;

    default:
      break;
  }
}

// 299. XỬ LÝ ĐIỂM DỪNG ĐÃ ĐẾN
function handleNavigationStopReached() {
  if (!isNavigationActive()) {
    return;
  }

  renderRemainingNavigationStops();

  updateNavigationJourneyDetails();
}

// 300. HIỂN THỊ THÔNG BÁO ĐẾN NƠI
function showNavigationArrival(detail = {}) {
  const container = document.createElement("div");

  container.className = "route-arrival-message";

  const title = createTextElement(
    "strong",
    "route-arrival-title",

    translate(
      "Bạn đã đến nơi rồi! ♡",

      "You have arrived! ♡",
    ),
  );

  const destination = detail.destination || currentRouteResult?.end;

  const message = createTextElement(
    "p",
    "route-arrival-description",

    destination?.name ||
      destination?.address ||
      translate(
        "Chúc bạn một ngày thật vui!",

        "Have a wonderful day!",
      ),
  );

  container.append(title, message);

  routeResult?.replaceChildren(container);

  setVisible(routeResult, true);
}

// 301. XỬ LÝ KHI ĐẾN ĐÍCH
function handleNavigationArrival(detail = {}) {
  const container = getJourneyDetailsContainer();

  if (container) {
    journeyNavigationUI.completeJourneyNavigation(container);
  }

  displaySelectedPlaces([]);

  setNavigationControlsLocked(false);

  showNavigationArrival(detail);

  updateNavigationAvailability();
}

// 302. KHÔI PHỤC TUYẾN BAN ĐẦU
function restoreOriginalNavigationRoute() {
  const original = navigationOriginalResult;

  navigationOriginalResult = null;

  if (!isValidJourneyResult(original)) {
    return false;
  }

  applyJourneyResult(
    original,

    {
      fit: false,

      refreshPlaces: false,

      log: false,
    },
  );

  displaySelectedPlaces(getIntermediateStops());

  return true;
}

// 303. DỪNG DẪN ĐƯỜNG
function handleStopNavigation(options = {}) {
  if (isNavigationActive() && options.confirm !== false) {
    const confirmed = window.confirm(
      translate(
        "Bạn có muốn kết thúc dẫn đường không?",
        "Do you want to end navigation?",
      ),
    );

    if (!confirmed) {
      return false;
    }
  }

  navigationModule.stopNavigation({
    clearRoute: true,
    source: "user",
  });

  const container = getJourneyDetailsContainer();

  if (container) {
    journeyNavigationUI.stopJourneyNavigation(container);
  }

  navigationLastStepIndex = -1;

  isStartingNavigation = false;

  restoreOriginalNavigationRoute();

  setNavigationControlsLocked(false);

  updateNavigationControlLock();

  updateVehicleButtons();

  updateRouteButtonState();

  updateNavigationAvailability();

  return true;
}

// 304. XỬ LÝ LỖI GPS
function handleNavigationError(detail = {}) {
  console.warn("PochiMap - Lỗi dẫn đường:", detail);

  updateNavigationAvailability();

  // Không tự ý xóa hành trình khi mất tín hiệu GPS tạm thời.
  // navigation.js chịu trách nhiệm xử lý quyền định vị, độ chính xác và trạng thái tạm dừng.
}

// 305. ĐỒNG BỘ TRẠNG THÁI DẪN ĐƯỜNG
function handleNavigationJourneyUpdate(detail = {}) {
  const summary = detail.summary || navigationModule.getNavigationSummary();

  if (!summary) {
    return;
  }

  const locked = Boolean(summary.active);

  const currentlyLocked =
    document.documentElement.classList.contains("is-navigating");

  if (locked !== currentlyLocked) {
    setNavigationControlsLocked(locked);
  }

  updateNavigationJourneyDetails(detail);

  updateNavigationAvailability();
}

// 306. CẬP NHẬT NGÔN NGỮ DẪN ĐƯỜNG
function refreshNavigationInterfaceLanguage() {
  navigationModule.refreshNavigationUI(currentLanguage);

  updateNavigationJourneyDetails();

  updateNavigationAvailability();
}

// 307. CẬP NHẬT CHỦ ĐỀ DẪN ĐƯỜNG
function refreshNavigationInterfaceTheme() {
  if (!currentRouteResult) {
    return;
  }

  renderCurrentRoute(
    currentRouteResult,

    {
      fit: false,
    },
  );

  if (isNavigationActive()) {
    renderRemainingNavigationStops();
  }
}

// 308. ĐỒNG BỘ TUYẾN SẴN SÀNG
function syncNavigationReadyRoute() {
  if (isNavigationActive()) {
    return;
  }

  const data = getCurrentJourneyNavigationData();

  if (!data) {
    navigationModule.clearNavigationRoute();

    updateNavigationAvailability();

    return;
  }

  navigationModule.setNavigationRoute(
    data.result,

    createNavigationOptions(data),
  );

  updateNavigationAvailability();
}

// 309. XỬ LÝ KHI RỜI TRANG
function handleNavigationPageHide() {
  if (!isNavigationActive()) {
    return;
  }

  navigationModule.pauseNavigation();
}

// 310. KHỞI TẠO GIAO DIỆN DẪN ĐƯỜNG
function setupNavigationInterface(signal) {
  navigationModule.configureNavigationReroute(handleNavigationReroute);

  const initialization = navigationModule.initNavigationUI({
    bindControls: true,

    onStartRequest: handleStartNavigation,

    onStopRequest: () => handleStopNavigation(),

    onRerouteRequest: handleNavigationReroute,

    onJourneyUpdate: handleNavigationJourneyUpdate,

    onReroute: handleNavigationRerouteEvent,

    onStopReached: handleNavigationStopReached,

    onArrival: handleNavigationArrival,

    onError: handleNavigationError,
  });

  window.addEventListener(
    "pagehide",

    handleNavigationPageHide,

    { signal },
  );

  signal.addEventListener(
    "abort",
    () => {
      navigationModule.destroyNavigationUI();

      setNavigationControlsLocked(false);

      navigationOriginalResult = null;

      navigationLastStepIndex = -1;
    },

    { once: true },
  );

  updateNavigationAvailability();

  return initialization;
}

// 311. THỐNG KÊ MODULE DẪN ĐƯỜNG
function getMainNavigationStats() {
  return {
    gpsAvailable: canUseNavigationGPS(),

    canNavigate: canNavigateCurrentJourney(),

    starting: isStartingNavigation,

    active: isNavigationActive(),

    lockedControlCount: navigationLockedControls.size,

    hasOriginalRoute: Boolean(navigationOriginalResult),

    currentStepIndex: navigationLastStepIndex,

    summary: navigationModule.getNavigationSummary(),

    progress: navigationModule.getCurrentRouteProgress(),

    gps: navigationModule.getNavigationGPSStats(),

    reroute: navigationModule.getNavigationRerouteStats(),

    stops: navigationModule.getNavigationStopStats(),
  };
}

// 312. KIỂM TRA QUYỀN ĐỒNG BỘ
function canSyncAccountPreference(preference) {
  if (!isSignedIn() || isApplyingAccountPreferences) {
    return false;
  }

  const preferences = getSyncPreferences();

  return preferences?.[preference] === true;
}

// 313. ĐÁNH DẤU DỮ LIỆU THAY ĐỔI
function markAccountPreferencesChanged(preference) {
  if (!canSyncAccountPreference(preference)) {
    return false;
  }

  // Chỉ đánh dấu dữ liệu cần đồng bộ. Không tự động tải dữ liệu lên.
  scheduleAccountSync();

  return true;
}

// 314. LẤY CÀI ĐẶT GIAO DIỆN
function getAccountAppearanceData() {
  return {
    theme: getCurrentTheme(),

    language: currentLanguage,
  };
}

// 315. LẤY DỮ LIỆU ĐỊA ĐIỂM
function getAccountLocationData() {
  const profile = getHomeProfile();

  if (!profile) {
    return null;
  }

  return {
    version: 1,

    home: profile.home ? { ...profile.home } : null,

    school: profile.school ? { ...profile.school } : null,

    journeyMode: profile.journeyMode,

    updatedAt: profile.updatedAt,
  };
}

// 316. LẤY DỮ LIỆU ĐỒNG BỘ
function provideAccountSyncData(preferences = getSyncPreferences()) {
  const data = {};

  if (preferences?.appearance === true) {
    data.appearance = getAccountAppearanceData();
  }

  if (preferences?.locations === true) {
    data.homeProfile = getAccountLocationData();
  }

  if (preferences?.history === true) {
    const history = getSearchHistorySyncData();

    if (Array.isArray(history)) {
      data.searchHistory = history;
    }
  }

  return data;
}

// 317. KIỂM TRA PHIÊN TÀI KHOẢN
function isCurrentAccountSession(context) {
  if (!isSignedIn()) {
    return false;
  }

  const user = getCurrentUser();

  if (!user) {
    return false;
  }

  if (context?.uid && context.uid !== user.uid) {
    return false;
  }

  if (typeof context?.isCurrentSession === "function") {
    return context.isCurrentSession() === true;
  }

  return true;
}

// 318. KIỂM TRA DỮ LIỆU GIAO DIỆN
function validateAccountAppearance(appearance) {
  if (!appearance || typeof appearance !== "object") {
    return false;
  }

  const validThemes = ["pink", "green", "blue", "yellow"];

  const validLanguages = ["vi", "en"];

  return (
    validThemes.includes(appearance.theme) &&
    validLanguages.includes(appearance.language)
  );
}

// 319. KIỂM TRA ĐỊA ĐIỂM ĐÃ LƯU
function validateAccountSavedLocation(location) {
  if (location === null) {
    return true;
  }

  if (!location || !isValidPoint(location)) {
    return false;
  }

  return (
    typeof location.name === "string" &&
    typeof location.address === "string" &&
    location.address.trim().length > 0
  );
}

// 320. KIỂM TRA HỒ SƠ NHÀ VÀ TRƯỜNG
function validateAccountLocationData(profile) {
  if (!profile || typeof profile !== "object" || profile.version !== 1) {
    return false;
  }

  if (
    !validateAccountSavedLocation(profile.home) ||
    !validateAccountSavedLocation(profile.school)
  ) {
    return false;
  }

  return ["to-school", "to-home"].includes(profile.journeyMode);
}

// 321. KIỂM TRA DỮ LIỆU TẢI XUỐNG
function validateAccountSyncPayload(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return false;
  }

  const preferences = getSyncPreferences();

  if (
    preferences.appearance &&
    Object.hasOwn(data, "appearance") &&
    !validateAccountAppearance(data.appearance)
  ) {
    return false;
  }

  if (
    preferences.locations &&
    Object.hasOwn(data, "homeProfile") &&
    !validateAccountLocationData(data.homeProfile)
  ) {
    return false;
  }

  if (
    preferences.history &&
    Object.hasOwn(data, "searchHistory") &&
    !validateHistorySyncData(data.searchHistory)
  ) {
    return false;
  }

  return true;
}

// 322. ÁP DỤNG GIAO DIỆN TÀI KHOẢN
function applySyncedAppearance(appearance) {
  if (!validateAccountAppearance(appearance)) {
    return false;
  }

  applyAccountTheme(appearance.theme);

  changeLanguage(
    appearance.language,

    {
      source: "account",

      save: true,
    },
  );

  return true;
}

// 323. ÁP DỤNG NHÀ VÀ TRƯỜNG
function applySyncedLocations(profile) {
  if (!validateAccountLocationData(profile)) {
    return false;
  }

  if (hasUnsavedHomeChanges()) {
    return false;
  }

  const result = applyAccountHomeProfile(
    {
      ...profile,

      setupCompleted: Boolean(profile.school),
    },

    {
      source: "account",

      save: true,

      notify: true,
    },
  );

  return result !== false;
}

// 324. KHÔI PHỤC LỊCH SỬ
function applySyncedHistory(history, context) {
  if (!validateHistorySyncData(history)) {
    return false;
  }

  const result = restoreAccountSearchHistory(
    history,

    {
      confirmed: true,

      notify: true,

      isCurrentSession: () => isCurrentAccountSession(context),
    },
  );

  return result !== false;
}

// 325. ÁP DỤNG DỮ LIỆU TÀI KHOẢN
async function consumeAccountSyncData(data, context = {}) {
  if (
    !isCurrentAccountSession(context) ||
    !validateAccountSyncPayload(data) ||
    isNavigationActive() ||
    isStartingNavigation ||
    isApplyingAccountPreferences
  ) {
    return false;
  }

  const preferences = getSyncPreferences();

  if (preferences.locations && data.homeProfile && hasUnsavedHomeChanges()) {
    window.alert(
      translate(
        "Bạn hãy lưu hoặc hủy những thay đổi Nhà và Trường trước khi đồng bộ.",

        "Please save or discard your home and school changes before syncing.",
      ),
    );

    return false;
  }

  isApplyingAccountPreferences = true;

  try {
    if (preferences.locations && data.homeProfile) {
      if (
        !isCurrentAccountSession(context) ||
        !applySyncedLocations(data.homeProfile)
      ) {
        return false;
      }
    }

    if (preferences.history && Array.isArray(data.searchHistory)) {
      if (
        !isCurrentAccountSession(context) ||
        !applySyncedHistory(
          data.searchHistory,

          context,
        )
      ) {
        return false;
      }
    }

    if (preferences.appearance && data.appearance) {
      if (
        !isCurrentAccountSession(context) ||
        !applySyncedAppearance(data.appearance)
      ) {
        return false;
      }
    }

    synchronizeSavedEndpoints();

    updateClearButtons();

    renderSelectedStops();

    updateEndpointMarkers();

    refreshNavigationUI();

    return true;
  } catch (error) {
    console.warn("PochiMap - Không thể áp dụng dữ liệu tài khoản.", error);

    return false;
  } finally {
    isApplyingAccountPreferences = false;
  }
}

// 326. THEO DÕI LỊCH SỬ THAY ĐỔI
function handleAccountHistoryChange(event) {
  const detail = event.detail || {};

  if (detail.source === "account" || isApplyingAccountPreferences) {
    return;
  }

  markAccountPreferencesChanged("history");
}

// 327. KHỞI TẠO FIREBASE
async function setupAccountInterface(signal) {
  document.addEventListener(
    "pochimap:historychange",

    handleAccountHistoryChange,

    { signal },
  );

  try {
    const result = await initAccount({
      dataProvider: provideAccountSyncData,

      dataConsumer: consumeAccountSyncData,
    });

    if (signal.aborted) {
      return null;
    }

    refreshAccountLanguage(currentLanguage);

    return result;
  } catch (error) {
    // Firebase không được phép làm gián đoạn chức năng tìm đường.
    console.warn("PochiMap - Chưa thể khởi tạo tài khoản.", error);

    return null;
  }
}

// 328. ĐỒNG BỘ TRẠNG THÁI GIAO DIỆN
function refreshApplicationInterface() {
  updateClearButtons();

  updateVehicleButtons();

  updateSelectedCategoryCount();

  renderPlaceCategories();

  renderPlaceResults();

  renderDirectSearchResults();

  renderSelectedStops();

  updateExploreTabs();

  updateRouteButtonState();

  updateExplorePrompt();

  updateNavigationControlLock();

  updateNavigationAvailability();

  updateHomeButton();
}

// 329. THEO DÕI TRẠNG THÁI TUYẾN
let lastNavigationRouteRevision = -1;

function synchronizeNavigationPresentation() {
  if (isNavigationActive() || isStartingNavigation || isCalculatingRoute) {
    return;
  }

  if (lastNavigationRouteRevision !== currentRouteRevision) {
    syncNavigationReadyRoute();

    lastNavigationRouteRevision = currentRouteRevision;
  }

  updateNavigationAvailability();
}

// 330. THEO DÕI GIAO DIỆN KẾT QUẢ
function setupRouteStateObserver(signal) {
  if (!routeResult) {
    return;
  }

  const observer = new MutationObserver(() => {
    if (signal.aborted) {
      return;
    }

    synchronizeNavigationPresentation();
  });

  observer.observe(
    routeResult,

    {
      childList: true,
      subtree: true,
    },
  );

  signal.addEventListener(
    "abort",

    () => {
      observer.disconnect();
    },

    { once: true },
  );
}

// 331. XỬ LÝ KHI CÓ KẾT NỐI MẠNG
function handleApplicationOnline() {
  if (
    !currentRouteResult &&
    hasBothEndpoints() &&
    !isNavigationActive() &&
    !isHomePageVisible()
  ) {
    updateRouteButtonState();
  }
}

// 332. XỬ LÝ KHI MẤT KẾT NỐI
function handleApplicationOffline() {
  if (isNavigationActive()) {
    showNavigationNotice(
      translate(
        "Bạn đang mất kết nối mạng. GPS vẫn có thể hoạt động nhưng việc tìm lại đường có thể bị gián đoạn.",

        "You are offline. GPS may still work, but rerouting may be unavailable.",
      ),
    );

    return;
  }

  if (!currentRouteResult) {
    showRouteMessage(
      translate(
        "Bạn đang mất kết nối mạng. Một số chức năng tìm đường có thể không khả dụng.",

        "You are offline. Some routing features may be unavailable.",
      ),

      "info",
    );
  }
}

// 333. KHỞI TẠO SỰ KIỆN HỆ THỐNG
function setupApplicationSystemEvents(signal) {
  window.addEventListener(
    "online",

    handleApplicationOnline,

    { signal },
  );

  window.addEventListener(
    "offline",

    handleApplicationOffline,

    { signal },
  );

  window.addEventListener(
    "pageshow",

    () => {
      refreshMapLayout();

      synchronizeNavigationPresentation();
    },

    { signal },
  );
}

// 334. THỐNG KÊ ỨNG DỤNG
function getApplicationStats() {
  return {
    application: {
      name: "PochiMap",

      initialized: appInitialized,

      language: currentLanguage,

      theme: getCurrentTheme(),

      vehicle: getSelectedVehicle(),

      weight: getSelectedWeight(),

      online: navigator.onLine,
    },

    routing: getCurrentJourneyStats(),

    places: getPlaceModuleStats(),

    navigation: getNavigationModuleStats(),

    history: getSearchHistoryModuleStats(),

    openStreetMap: getAllOSMCacheStats(),

    overpass: getOverpassServerStats(),

    firebase: getFirebaseStats(),
  };
}

// 335. DỌN DẸP ỨNG DỤNG
function destroyApplication() {
  if (isNavigationActive()) {
    stopNavigation({
      clearRoute: true,

      source: "application-destroy",
    });
  }

  appInitialized = false;

  appEventController?.abort();

  appEventController = null;

  cancelSearchOperations();

  cancelScheduledRouteRecalculation();

  clearAppSubscriptions();

  destroyAppMascots();

  clearEndpointMarkers();

  clearRoute(map);

  clearSelectedPlaces();

  if (loadingTimer !== null) {
    clearTimeout(loadingTimer);

    loadingTimer = null;
  }

  currentRouteResult = null;

  currentRouteCoordinates = [];

  currentRouteSegments = [];

  hasFoundRoute = false;

  lastNavigationRouteRevision = -1;
}

// 336. XỬ LÝ LỖI KHỞI TẠO
function handleApplicationInitializationError(error) {
  console.error("PochiMap - Lỗi khởi tạo ứng dụng:", error);

  hideLoadingScreen();

  showRouteMessage(
    translate(
      "PochiMap chưa thể khởi tạo đầy đủ. Bạn hãy tải lại trang nhé!",

      "PochiMap could not initialize completely. Please reload the page.",
    ),

    "error",
  );
}

// 337. KHỞI TẠO TOÀN BỘ ỨNG DỤNG
async function initializeApplication() {
  if (appInitialized) {
    return true;
  }

  if (appInitializationPromise) {
    return appInitializationPromise;
  }

  appInitializationPromise = (async () => {
    const missingElements = getMissingMainElements();

    if (missingElements.length > 0) {
      throw new Error(
        `Thiếu thành phần giao diện: ${missingElements.join(", ")}`,
      );
    }

    appEventController = new AbortController();

    const signal = appEventController.signal;

    //Giao diện, Home, chủ đề và chuyển đổi ngôn ngữ.

    setupApplicationInterface(signal);

    // Nhập địa chỉ, gợi ý, lịch sử tìm kiếm và GPS.

    setupAddressInterface(signal);
    // Danh mục địa điểm và quản lý điểm dừng.

    setupPlaceInterface(signal);

    // Tìm đường và hiển thị kết quả thuật toán.

    setupRouteInterface(signal);

    // Dẫn đường GPS.

    setupNavigationInterface(signal);

    // Đồng bộ trạng thái giữa các module.

    setupRouteStateObserver(signal);

    setupApplicationSystemEvents(signal);

    // Hoàn thiện giao diện.

    appInitialized = true;

    refreshApplicationInterface();

    synchronizeNavigationPresentation();

    refreshMapLayout();

    // Firebase là chức năng bổ sung, không chặn bản đồ.

    void setupAccountInterface(signal);

    console.info("PochiMap - Khởi tạo ứng dụng hoàn tất.");

    return true;
  })();

  try {
    return await appInitializationPromise;
  } catch (error) {
    destroyApplication();

    handleApplicationInitializationError(error);

    return false;
  } finally {
    appInitializationPromise = null;
  }
}

// 338. KHỞI ĐỘNG POCHIMAP
function startPochiMap() {
  void initializeApplication();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",

    startPochiMap,

    { once: true },
  );
} else {
  startPochiMap();
}

// 339. HỖ TRỢ KIỂM THỬ TRONG VITE
if (import.meta.env.DEV) {
  window.PochiMap = {
    getStats: getApplicationStats,
  };
}

// 340. DỌN DẸP KHI VITE CẬP NHẬT
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    destroyApplication();

    if (window.PochiMap) {
      delete window.PochiMap;
    }
  });
}
