// POCHIMAP - QUẢN LÝ TRANG HOME
// Nhà, trường và chế độ hành trình
import {
  fetchLocationSuggestions,
  findStreetArea,
} from "../data/locationSuggestions.js";
import L from "leaflet";

import {
  getCurrentTheme,
  getThemePreferences,
  registerThemeMascot,
  subscribeThemeChange,
} from "./theme.js";

import {
  initMascotAnimation,
  destroyMascotAnimation,
} from "./mascotAnimation.js";

// 1. CẤU HÌNH CHUNG
const HOME_STORAGE_KEY = "pochiHomeProfile";

const HOME_STORAGE_VERSION = 1;

const HOME_CHANGE_EVENT = "pochimap:homechange";

const JOURNEY_MODE_EVENT = "pochimap:journeymodechange";

const HOME_VIEW_EVENT = "pochimap:homeviewchange";

const DEFAULT_JOURNEY_MODE = "to-school";

const SUGGESTION_DELAY = 250;

const MIN_QUERY_LENGTH = 2;

const MAX_SUGGESTIONS = 8;

const MAX_NAME_LENGTH = 200;

const MAX_ADDRESS_LENGTH = 500;

// 2. CÁC CHẾ ĐỘ HÀNH TRÌNH
const journeyModes = {
  "to-school": {
    id: "to-school",

    nameVi: "Đến trường",

    nameEn: "To school",
  },

  "to-home": {
    id: "to-home",

    nameVi: "Về nhà",

    nameEn: "To home",
  },

  custom: {
    id: "custom",

    nameVi: "Tùy chọn",

    nameEn: "Custom",
  },
};

// 3. NỘI DUNG SONG NGỮ
const homeTexts = {
  vi: {
    home: "Trang chủ",

    school: "Trường của tôi",

    house: "Nhà của tôi",

    schoolAddress: "Địa chỉ trường",

    homeAddress: "Địa chỉ nhà",

    schoolPlaceholder: "Nhập tên hoặc địa chỉ trường học",

    homePlaceholder: "Nhập địa chỉ nhà của bạn",

    optional: "Không bắt buộc",

    chooseSchool: "Chọn trường của bạn",

    chooseHome: "Chọn địa chỉ nhà của bạn",

    searching: "Pochi đang tìm địa chỉ...",

    noSuggestions: "Chưa tìm thấy địa chỉ phù hợp.",

    searchError: "Không thể tìm kiếm địa chỉ lúc này.",

    selectSuggestion: "Bạn hãy chọn một địa chỉ trong danh sách gợi ý nhé!",

    schoolRequired: "Bạn hãy thiết lập địa chỉ trường học trước nhé!",

    invalidLocation: "Địa chỉ hoặc tọa độ không hợp lệ.",

    sameLocation: "Địa chỉ nhà và trường không nên trùng nhau.",

    saved: "Đã lưu thông tin.",

    storageError: "Không thể lưu thông tin trên thiết bị này.",

    continue: "Bắt đầu tìm đường",

    save: "Lưu thông tin",

    cancel: "Hủy",

    edit: "Chỉnh sửa",

    remove: "Xóa",

    notConfigured: "Chưa thiết lập",

    toSchool: "Đến trường",

    toHome: "Về nhà",

    custom: "Tùy chọn",

    startPlaceholder: "Nhập điểm xuất phát",

    endPlaceholder: "Nhập điểm đến",
  },

  en: {
    home: "Home",

    school: "My school",

    house: "My home",

    schoolAddress: "School address",

    homeAddress: "Home address",

    schoolPlaceholder: "Enter your school name or address",

    homePlaceholder: "Enter your home address",

    optional: "Optional",

    chooseSchool: "Choose your school",

    chooseHome: "Choose your home address",

    searching: "Pochi is searching for locations...",

    noSuggestions: "No matching locations found.",

    searchError: "Unable to search for locations right now.",

    selectSuggestion: "Please select an address from the suggestions.",

    schoolRequired: "Please set your school address first.",

    invalidLocation: "Invalid address or coordinates.",

    sameLocation: "Your home and school should not be the same location.",

    saved: "Information saved.",

    storageError: "Unable to save information on this device.",

    continue: "Start exploring",

    save: "Save information",

    cancel: "Cancel",

    edit: "Edit",

    remove: "Remove",

    notConfigured: "Not configured",

    toSchool: "To school",

    toHome: "To home",

    custom: "Custom",

    startPlaceholder: "Enter starting point",

    endPlaceholder: "Enter destination",
  },
};

// 4. LẤY NGÔN NGỮ HIỆN TẠI
function getCurrentLanguage() {
  return document.documentElement.lang === "en" ? "en" : "vi";
}

// 5. LẤY NỘI DUNG SONG NGỮ
function getTexts(language = getCurrentLanguage()) {
  return homeTexts[language === "en" ? "en" : "vi"];
}

// 6. CHUẨN HÓA VĂN BẢN
function normalizeText(value, maxLength = MAX_ADDRESS_LENGTH) {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

// 7. KIỂM TRA TỌA ĐỘ
function isValidCoordinates(latitude, longitude) {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

// 8. KIỂM TRA LOẠI ĐỊA ĐIỂM
function isValidLocationType(type) {
  return type === "school" || type === "home";
}

// 9. KIỂM TRA CHẾ ĐỘ HÀNH TRÌNH
export function isValidJourneyMode(mode) {
  return typeof mode === "string" && Object.hasOwn(journeyModes, mode);
}

// 10. CHUẨN HÓA CHẾ ĐỘ
function normalizeJourneyMode(mode) {
  return isValidJourneyMode(mode) ? mode : DEFAULT_JOURNEY_MODE;
}

// 11. TẠO HỒ SƠ MẶC ĐỊNH
function createDefaultProfile() {
  return {
    version: HOME_STORAGE_VERSION,

    school: null,

    home: null,

    journeyMode: DEFAULT_JOURNEY_MODE,

    setupCompleted: false,

    updatedAt: null,
  };
}

// 12. CHUẨN HÓA ĐỊA ĐIỂM
function normalizeLocation(location, type) {
  if (!location || typeof location !== "object" || !isValidLocationType(type)) {
    return null;
  }

  const latitude = location.latitude;

  const longitude = location.longitude;

  if (!isValidCoordinates(latitude, longitude)) {
    return null;
  }

  const name = normalizeText(location.name, MAX_NAME_LENGTH);

  const address = normalizeText(
    location.address || location.label || location.name,
  );

  if (!address) {
    return null;
  }

  return {
    type,

    name: name || address,

    address,

    latitude,

    longitude,

    osmId:
      typeof location.osmId === "string" || Number.isFinite(location.osmId)
        ? location.osmId
        : null,

    osmType: normalizeText(location.osmType, 30) || null,
  };
}

// 13. CHUẨN HÓA HỒ SƠ
function normalizeProfile(data) {
  if (
    !data ||
    typeof data !== "object" ||
    data.version !== HOME_STORAGE_VERSION
  ) {
    return createDefaultProfile();
  }

  const school = normalizeLocation(data.school, "school");

  const home = normalizeLocation(data.home, "home");

  let journeyMode = normalizeJourneyMode(data.journeyMode);

  // Không áp dụng chế độ nhà - trường khi chưa có địa chỉ trường.
  if (!school) {
    journeyMode = "custom";
  }

  return {
    version: HOME_STORAGE_VERSION,

    school,

    home,

    journeyMode,

    setupCompleted: data.setupCompleted === true && Boolean(school),

    updatedAt:
      Number.isFinite(data.updatedAt) && data.updatedAt > 0
        ? data.updatedAt
        : null,
  };
}

// 14. SAO CHÉP ĐỊA ĐIỂM
function cloneLocation(location) {
  return location ? { ...location } : null;
}

// 15. SAO CHÉP HỒ SƠ
function cloneProfile(profile) {
  return {
    ...profile,

    school: cloneLocation(profile.school),

    home: cloneLocation(profile.home),
  };
}

// 16. ĐỌC DỮ LIỆU ĐÃ LƯU
function readStoredProfile() {
  try {
    const storedData = localStorage.getItem(HOME_STORAGE_KEY);

    if (!storedData) {
      return createDefaultProfile();
    }

    return normalizeProfile(JSON.parse(storedData));
  } catch (error) {
    console.warn("PochiMap - Không thể đọc hồ sơ:", error.message);

    return createDefaultProfile();
  }
}

// 17. TRẠNG THÁI TRANG HOME
let homeProfile = readStoredProfile();

let draftProfile = cloneProfile(homeProfile);

let isInitialized = false;

let isHomeVisible = false;

let homeEventController = null;

let unsubscribeTheme = null;

let homeMascotImage = null;

let homeElements = {};

// 18. TRẠNG THÁI GỢI Ý ĐỊA CHỈ
function createSuggestionState() {
  return {
    timer: null,

    controller: null,

    requestId: 0,

    suggestions: [],

    activeIndex: -1,

    selectedLocation: null,

    query: "",
  };
}

const suggestionStates = {
  school: createSuggestionState(),

  home: createSuggestionState(),
};

// 19. LƯU HỒ SƠ
function persistHomeProfile() {
  try {
    localStorage.setItem(
      HOME_STORAGE_KEY,

      JSON.stringify(homeProfile),
    );

    return true;
  } catch (error) {
    console.warn("PochiMap - Không thể lưu hồ sơ:", error.message);

    return false;
  }
}

// 20. LẤY HỒ SƠ HIỆN TẠI
export function getHomeProfile() {
  return cloneProfile(homeProfile);
}

// 21. LẤY HỒ SƠ ĐANG CHỈNH SỬA
export function getHomeDraft() {
  return cloneProfile(draftProfile);
}

// 22. LẤY TRƯỜNG ĐÃ LƯU
export function getSavedSchool() {
  return cloneLocation(homeProfile.school);
}

// 23. LẤY NHÀ ĐÃ LƯU
export function getSavedHome() {
  return cloneLocation(homeProfile.home);
}

// 24. LẤY ĐỊA ĐIỂM THEO LOẠI
export function getSavedLocation(type) {
  if (!isValidLocationType(type)) {
    return null;
  }

  return cloneLocation(homeProfile[type]);
}

// 25. KIỂM TRA ĐÃ LƯU TRƯỜNG
export function hasSavedSchool() {
  return Boolean(homeProfile.school);
}

// 26. KIỂM TRA ĐÃ LƯU NHÀ
export function hasSavedHome() {
  return Boolean(homeProfile.home);
}

// 27. KIỂM TRA ĐÃ HOÀN TẤT THIẾT LẬP
export function isHomeSetupCompleted() {
  return homeProfile.setupCompleted && hasSavedSchool();
}

// 28. LẤY CHẾ ĐỘ HÀNH TRÌNH
export function getJourneyMode() {
  if (!hasSavedSchool()) {
    return "custom";
  }

  return normalizeJourneyMode(homeProfile.journeyMode);
}

// 29. LẤY TÊN CHẾ ĐỘ
export function getJourneyModeName(
  mode = getJourneyMode(),
  language = getCurrentLanguage(),
) {
  const config = journeyModes[normalizeJourneyMode(mode)];

  return language === "en" ? config.nameEn : config.nameVi;
}

// 30. LẤY DANH SÁCH CHẾ ĐỘ
export function getJourneyModes() {
  return Object.values(journeyModes).map((mode) => ({
    ...mode,
  }));
}

// 31. KIỂM TRA HAI ĐỊA ĐIỂM TRÙNG
function areSameLocations(first, second) {
  if (!first || !second) {
    return false;
  }

  // Ưu tiên ID của OpenStreetMap.
  if (
    first.osmId !== null &&
    first.osmId !== undefined &&
    second.osmId !== null &&
    second.osmId !== undefined &&
    first.osmType &&
    first.osmType === second.osmType &&
    String(first.osmId) === String(second.osmId)
  ) {
    return true;
  }

  // Kiểm tra tọa độ gần như trùng nhau.
  const coordinateTolerance = 0.00001;

  return (
    Math.abs(first.latitude - second.latitude) <= coordinateTolerance &&
    Math.abs(first.longitude - second.longitude) <= coordinateTolerance
  );
}

// 32. KIỂM TRA HỒ SƠ
function validateProfile(profile, options = {}) {
  const texts = getTexts();

  const requireSchool = options.requireSchool !== false;

  if (requireSchool && !profile.school) {
    return {
      valid: false,

      field: "school",

      message: texts.schoolRequired,
    };
  }

  if (profile.school && !normalizeLocation(profile.school, "school")) {
    return {
      valid: false,

      field: "school",

      message: texts.invalidLocation,
    };
  }

  if (profile.home && !normalizeLocation(profile.home, "home")) {
    return {
      valid: false,

      field: "home",

      message: texts.invalidLocation,
    };
  }

  if (areSameLocations(profile.school, profile.home)) {
    return {
      valid: false,

      field: "home",

      message: texts.sameLocation,
    };
  }

  return {
    valid: true,

    field: null,

    message: "",
  };
}

// 33. PHÁT SỰ KIỆN THAY ĐỔI HỒ SƠ
function dispatchHomeChange(source = "user", persisted = true) {
  document.dispatchEvent(
    new CustomEvent(
      HOME_CHANGE_EVENT,

      {
        detail: {
          profile: getHomeProfile(),

          source,

          persisted,
        },
      },
    ),
  );
}

// 34. THEO DÕI THAY ĐỔI HỒ SƠ
export function subscribeHomeChange(callback) {
  if (typeof callback !== "function") {
    return () => {};
  }

  const handler = (event) => {
    callback(event.detail);
  };

  document.addEventListener(HOME_CHANGE_EVENT, handler);

  return () => {
    document.removeEventListener(HOME_CHANGE_EVENT, handler);
  };
}

// 35. CẬP NHẬT HỒ SƠ
function commitHomeProfile(profile, options = {}) {
  const nextProfile = normalizeProfile({
    ...profile,

    version: HOME_STORAGE_VERSION,

    updatedAt:
      options.preserveTimestamp === true ? profile.updatedAt : Date.now(),
  });

  const validation = validateProfile(
    nextProfile,

    {
      requireSchool: options.requireSchool !== false,
    },
  );

  if (!validation.valid) {
    return {
      success: false,

      persisted: false,

      ...validation,
    };
  }

  homeProfile = nextProfile;

  draftProfile = cloneProfile(nextProfile);

  const shouldSave = options.save !== false;

  const persisted = shouldSave ? persistHomeProfile() : false;

  if (options.notify !== false) {
    dispatchHomeChange(
      options.source || "user",

      persisted,
    );
  }

  return {
    success: true,

    persisted,

    profile: getHomeProfile(),

    message:
      shouldSave && !persisted ? getTexts().storageError : getTexts().saved,
  };
}

// 36. CẬP NHẬT ĐỊA ĐIỂM TẠM THỜI
export function setDraftLocation(type, location) {
  if (!isValidLocationType(type)) {
    return false;
  }

  if (location === null) {
    draftProfile[type] = null;

    return true;
  }

  const normalizedLocation = normalizeLocation(location, type);

  if (!normalizedLocation) {
    return false;
  }

  draftProfile[type] = normalizedLocation;

  return true;
}

// 37. KHÔI PHỤC BẢN CHỈNH SỬA
export function resetHomeDraft() {
  draftProfile = cloneProfile(homeProfile);

  return getHomeDraft();
}

// 38. LƯU THÔNG TIN TRANG HOME
export function saveHomeProfile(options = {}) {
  const validation = validateProfile(draftProfile);

  if (!validation.valid) {
    return {
      success: false,

      persisted: false,

      ...validation,
    };
  }

  const nextProfile = {
    ...draftProfile,

    setupCompleted: true,
  };

  // Lần đầu hoàn tất thiết lập ưu tiên chế độ đến trường.
  if (!homeProfile.setupCompleted) {
    nextProfile.journeyMode = DEFAULT_JOURNEY_MODE;
  }

  return commitHomeProfile(nextProfile, options);
}

// 39. XÓA ĐỊA ĐIỂM ĐÃ LƯU
export function removeSavedLocation(type, options = {}) {
  if (!isValidLocationType(type)) {
    return false;
  }

  const nextProfile = cloneProfile(homeProfile);

  nextProfile[type] = null;

  if (type === "school") {
    nextProfile.setupCompleted = false;

    nextProfile.journeyMode = "custom";
  }

  return commitHomeProfile(
    nextProfile,

    {
      ...options,

      requireSchool: false,

      source: options.source || "remove",
    },
  );
}

// 40. KHÔI PHỤC HỒ SƠ MẶC ĐỊNH
export function resetHomeProfile(options = {}) {
  return commitHomeProfile(
    createDefaultProfile(),

    {
      ...options,

      requireSchool: false,

      source: "reset",
    },
  );
}

// 41. LẤY TRẠNG THÁI GỢI Ý
function getSuggestionState(type) {
  return isValidLocationType(type) ? suggestionStates[type] : null;
}

// 42. LẤY PHẦN TỬ NHẬP ĐỊA CHỈ
function getLocationInput(type) {
  if (type === "school") {
    return homeElements.schoolInput || null;
  }

  if (type === "home") {
    return homeElements.homeInput || null;
  }

  return null;
}

// 43. LẤY KHUNG GỢI Ý
function getSuggestionContainer(type) {
  if (type === "school") {
    return homeElements.schoolSuggestions || null;
  }

  if (type === "home") {
    return homeElements.homeSuggestions || null;
  }

  return null;
}

// 44. LẤY NÚT XÓA ĐỊA CHỈ
function getLocationClearButton(type) {
  if (type === "school") {
    return homeElements.clearSchoolButton || null;
  }

  if (type === "home") {
    return homeElements.clearHomeButton || null;
  }

  return null;
}

// 45. TẠO PHẦN TỬ GIAO DIỆN
function createHomeElement(tagName, className = "", text = "") {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }

  if (text) {
    element.textContent = text;
  }

  return element;
}

// 46. LẤY NỘI DUNG HIỂN THỊ ĐỊA CHỈ
function getLocationLabel(location) {
  if (!location) {
    return "";
  }

  const name = normalizeText(location.name);

  const address = normalizeText(location.address);

  if (!name) {
    return address;
  }

  if (!address || name.toLowerCase() === address.toLowerCase()) {
    return name;
  }

  if (address.toLowerCase().startsWith(name.toLowerCase())) {
    return address;
  }

  return `${name}, ${address}`;
}

// 47. XÓA BỘ ĐẾM TÌM KIẾM
function clearSuggestionTimer(type) {
  const state = getSuggestionState(type);

  if (!state) {
    return;
  }

  if (state.timer !== null) {
    clearTimeout(state.timer);

    state.timer = null;
  }
}

// 48. HỦY YÊU CẦU TÌM KIẾM
function abortSuggestionRequest(type) {
  const state = getSuggestionState(type);

  if (!state) {
    return;
  }

  clearSuggestionTimer(type);

  state.requestId++;

  if (state.controller) {
    state.controller.abort();

    state.controller = null;
  }
}

// 49. KIỂM TRA YÊU CẦU HIỆN TẠI
function isCurrentSuggestionRequest(type, requestId, query) {
  const state = getSuggestionState(type);

  const input = getLocationInput(type);

  if (!state || !input) {
    return false;
  }

  return (
    isHomeVisible &&
    state.requestId === requestId &&
    state.query === query &&
    normalizeText(input.value) === query
  );
}

// 50. CẬP NHẬT NÚT XÓA
function updateLocationClearButton(type) {
  const input = getLocationInput(type);

  const button = getLocationClearButton(type);

  if (!input || !button) {
    return;
  }

  const hasValue = input.value.trim() !== "";

  button.hidden = !hasValue;

  button.disabled = !hasValue;
}

// 51. MỞ DANH SÁCH GỢI Ý
function showLocationSuggestions(type) {
  const input = getLocationInput(type);

  const container = getSuggestionContainer(type);

  if (!input || !container) {
    return;
  }

  container.hidden = false;

  input.setAttribute("aria-expanded", "true");
}

// 52. ĐÓNG DANH SÁCH GỢI Ý
function hideLocationSuggestions(type) {
  const input = getLocationInput(type);

  const container = getSuggestionContainer(type);

  const state = getSuggestionState(type);

  if (container) {
    container.hidden = true;
  }

  if (input) {
    input.setAttribute("aria-expanded", "false");

    input.removeAttribute("aria-activedescendant");
  }

  if (state) {
    state.activeIndex = -1;
  }
}

// 53. XÓA DANH SÁCH GỢI Ý
function clearLocationSuggestions(type) {
  const state = getSuggestionState(type);

  const container = getSuggestionContainer(type);

  if (state) {
    state.suggestions = [];

    state.activeIndex = -1;
  }

  if (container) {
    container.replaceChildren();

    container.removeAttribute("aria-busy");
  }

  hideLocationSuggestions(type);
}

// 54. ĐÓNG TOÀN BỘ GỢI Ý
function closeAllLocationSuggestions() {
  for (const type of ["school", "home"]) {
    abortSuggestionRequest(type);

    clearLocationSuggestions(type);
  }
}

// 55. KIỂM TRA DANH SÁCH ĐANG MỞ
function isSuggestionListOpen(type) {
  const container = getSuggestionContainer(type);

  return Boolean(container && !container.hidden);
}

// 56. HIỂN THỊ THÔNG BÁO GỢI Ý
function showSuggestionMessage(type, message, status = "empty") {
  const state = getSuggestionState(type);

  const container = getSuggestionContainer(type);

  const input = getLocationInput(type);

  if (!state || !container) {
    return;
  }

  state.suggestions = [];

  state.activeIndex = -1;

  input?.removeAttribute("aria-activedescendant");

  const messageElement = createHomeElement(
    "div",

    "suggestion-message",

    message,
  );

  messageElement.dataset.status = status;

  messageElement.setAttribute("role", "status");

  container.replaceChildren(messageElement);

  container.setAttribute("aria-busy", String(status === "loading"));

  showLocationSuggestions(type);
}

// 57. CHUẨN HÓA KẾT QUẢ TÌM KIẾM
function normalizeSuggestions(suggestions, type) {
  if (!Array.isArray(suggestions)) {
    return [];
  }

  const results = [];

  const usedLocations = new Set();

  for (const suggestion of suggestions) {
    const location = normalizeLocation(suggestion, type);

    if (!location) {
      continue;
    }

    const locationKey =
      location.osmId !== null && location.osmType
        ? `${location.osmType}:${location.osmId}`
        : `${location.latitude.toFixed(6)}:` +
          `${location.longitude.toFixed(6)}`;

    if (usedLocations.has(locationKey)) {
      continue;
    }

    usedLocations.add(locationKey);

    results.push(location);

    if (results.length >= MAX_SUGGESTIONS) {
      break;
    }
  }

  return results;
}

// 58. TẠO ID CHO MỤC GỢI Ý
function getSuggestionOptionId(type, index) {
  return `home-${type}-suggestion-${index}`;
}

// 59. TẠO BIỂU TƯỢNG ĐỊA ĐIỂM
function createLocationSuggestionIcon(type) {
  const icon = createHomeElement(
    "span",

    "suggestion-icon",

    type === "school" ? "🎓" : "📍",
  );

  icon.setAttribute("aria-hidden", "true");

  return icon;
}

// 60. TẠO NỘI DUNG ĐỊA CHỈ
function createSuggestionContent(location) {
  const content = createHomeElement(
    "span",

    "suggestion-content",
  );

  const name = createHomeElement(
    "span",

    "suggestion-name",

    location.name,
  );

  content.appendChild(name);

  if (
    location.address &&
    location.address.toLowerCase() !== location.name.toLowerCase()
  ) {
    const address = createHomeElement(
      "span",

      "suggestion-address",

      location.address,
    );

    content.appendChild(address);
  }

  return content;
}

// 61. TẠO MỘT MỤC GỢI Ý
function createSuggestionOption(type, location, index) {
  const option = createHomeElement(
    "div",

    "suggestion-item",
  );

  option.id = getSuggestionOptionId(type, index);

  option.dataset.suggestionIndex = String(index);

  option.setAttribute("role", "option");

  option.setAttribute("aria-selected", "false");

  option.append(
    createLocationSuggestionIcon(type),

    createSuggestionContent(location),
  );

  // Giữ focus ở ô nhập khi dùng chuột.
  option.addEventListener(
    "mousedown",

    (event) => {
      if (event.button === 0) {
        event.preventDefault();
      }
    },
  );

  option.addEventListener(
    "click",

    () => {
      selectLocationSuggestion(type, index);
    },
  );

  return option;
}

// 62. HIỂN THỊ DANH SÁCH ĐỊA CHỈ
function renderLocationSuggestions(type, suggestions) {
  const state = getSuggestionState(type);

  const container = getSuggestionContainer(type);

  const input = getLocationInput(type);

  if (!state || !container || !input) {
    return;
  }

  state.suggestions = normalizeSuggestions(suggestions, type);

  state.activeIndex = -1;

  input.removeAttribute("aria-activedescendant");

  container.setAttribute("aria-busy", "false");

  if (state.suggestions.length === 0) {
    showSuggestionMessage(
      type,

      getTexts().noSuggestions,

      "empty",
    );

    return;
  }

  const fragment = document.createDocumentFragment();

  state.suggestions.forEach((location, index) => {
    fragment.appendChild(createSuggestionOption(type, location, index));
  });

  container.replaceChildren(fragment);

  showLocationSuggestions(type);
}

// 63. CẬP NHẬT MỤC ĐANG ĐƯỢC CHỌN
function updateActiveSuggestion(type, index) {
  const state = getSuggestionState(type);

  const container = getSuggestionContainer(type);

  const input = getLocationInput(type);

  if (!state || !container || !input || state.suggestions.length === 0) {
    return;
  }

  const total = state.suggestions.length;

  // Cho phép di chuyển vòng tròn bằng phím mũi tên.
  state.activeIndex = ((index % total) + total) % total;

  const options = container.querySelectorAll("[data-suggestion-index]");

  for (const option of options) {
    const optionIndex = Number(option.dataset.suggestionIndex);

    const isActive = optionIndex === state.activeIndex;

    option.classList.toggle("active", isActive);

    option.classList.toggle("is-active", isActive);

    option.setAttribute(
      "aria-selected",

      String(isActive),
    );
  }

  const activeOption = document.getElementById(
    getSuggestionOptionId(type, state.activeIndex),
  );

  if (activeOption) {
    input.setAttribute(
      "aria-activedescendant",

      activeOption.id,
    );

    activeOption.scrollIntoView({
      block: "nearest",

      inline: "nearest",

      behavior: "instant",
    });
  }
}

// 64. XÓA TRẠNG THÁI LỖI Ô NHẬP
function clearLocationInputError(type) {
  const input = getLocationInput(type);

  if (!input) {
    return;
  }

  input.classList.remove("is-invalid");

  input.removeAttribute("aria-invalid");
}

// 65. ĐÁNH DẤU Ô NHẬP KHÔNG HỢP LỆ
function markLocationInputError(type) {
  const input = getLocationInput(type);

  if (!input) {
    return;
  }

  input.classList.add("is-invalid");

  input.setAttribute("aria-invalid", "true");
}

// 66. CẬP NHẬT TRẠNG THÁI ĐỊA CHỈ
function updateLocationSelectionState(type, location) {
  const input = getLocationInput(type);

  const state = getSuggestionState(type);

  if (!state) {
    return;
  }

  state.selectedLocation = cloneLocation(location);

  if (input) {
    input.classList.toggle(
      "has-selected-location",

      Boolean(location),
    );

    if (location) {
      input.dataset.locationSelected = "true";
    } else {
      delete input.dataset.locationSelected;
    }
  }
}

// 67. ÁP DỤNG ĐỊA CHỈ VÀO Ô NHẬP
function applyLocationToInput(type, location) {
  const input = getLocationInput(type);

  const state = getSuggestionState(type);

  if (!state) {
    return false;
  }

  const normalizedLocation = location
    ? normalizeLocation(location, type)
    : null;

  if (location && !normalizedLocation) {
    return false;
  }

  abortSuggestionRequest(type);

  clearLocationSuggestions(type);

  setDraftLocation(type, normalizedLocation);

  updateLocationSelectionState(type, normalizedLocation);

  const label = getLocationLabel(normalizedLocation);

  state.query = label;

  if (input) {
    input.value = label;
  }

  clearLocationInputError(type);

  updateLocationClearButton(type);

  return true;
}

// 68. CHỌN ĐỊA CHỈ TỪ GỢI Ý
function selectLocationSuggestion(type, index) {
  const state = getSuggestionState(type);

  if (
    !state ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= state.suggestions.length
  ) {
    return false;
  }

  const location = state.suggestions[index];

  const otherType = type === "school" ? "home" : "school";

  // Không cho phép chọn nhà và trường là cùng một địa điểm.
  if (
    areSameLocations(
      location,

      draftProfile[otherType],
    )
  ) {
    markLocationInputError(type);

    showSuggestionMessage(
      type,

      getTexts().sameLocation,

      "error",
    );

    return false;
  }

  return applyLocationToInput(type, location);
}

// 69. XÓA ĐỊA CHỈ ĐANG CHỈNH SỬA
function clearDraftLocation(type) {
  if (!isValidLocationType(type)) {
    return false;
  }

  applyLocationToInput(type, null);

  const input = getLocationInput(type);

  input?.focus();

  return true;
}

// 70. TÌM KIẾM ĐỊA CHỈ
async function searchHomeLocations(type, query) {
  const state = getSuggestionState(type);

  const input = getLocationInput(type);

  if (!state || !input) {
    return [];
  }

  const normalizedQuery = normalizeText(query);

  if (
    !isHomeVisible ||
    normalizedQuery.length < MIN_QUERY_LENGTH ||
    normalizeText(input.value) !== normalizedQuery
  ) {
    return [];
  }

  abortSuggestionRequest(type);

  const controller = new AbortController();

  const requestId = ++state.requestId;

  state.controller = controller;

  state.query = normalizedQuery;

  showSuggestionMessage(
    type,

    getTexts().searching,

    "loading",
  );

  try {
    const suggestions = await fetchLocationSuggestions(
      normalizedQuery,
      controller.signal,
      { type },
    );

    // Bỏ qua kết quả cũ nếu người dùng đã nhập một địa chỉ khác.
    if (
      controller.signal.aborted ||
      !isCurrentSuggestionRequest(
        type,

        requestId,

        normalizedQuery,
      )
    ) {
      return [];
    }

    renderLocationSuggestions(type, suggestions);

    return state.suggestions.map(cloneLocation);
  } catch (error) {
    if (
      controller.signal.aborted ||
      error.name === "AbortError" ||
      !isCurrentSuggestionRequest(
        type,

        requestId,

        normalizedQuery,
      )
    ) {
      return [];
    }

    console.warn(
      "PochiMap - Lỗi tìm kiếm địa chỉ Home:",

      error.message,
    );

    showSuggestionMessage(
      type,

      getTexts().searchError,

      "error",
    );

    return [];
  } finally {
    if (state.controller === controller) {
      state.controller = null;
    }
  }
}

// 71. LÊN LỊCH TÌM KIẾM
function scheduleLocationSearch(type) {
  const state = getSuggestionState(type);

  const input = getLocationInput(type);

  if (!state || !input) {
    return;
  }

  abortSuggestionRequest(type);

  clearLocationSuggestions(type);

  const query = normalizeText(input.value);

  state.query = query;

  if (query.length < MIN_QUERY_LENGTH) {
    return;
  }

  // Đợi người dùng ngừng nhập trước khi gửi yêu cầu API.
  state.timer = setTimeout(
    () => {
      state.timer = null;

      void searchHomeLocations(type, query);
    },

    SUGGESTION_DELAY,
  );
}

// 72. XỬ LÝ THAY ĐỔI Ô NHẬP
function handleLocationInput(type) {
  const input = getLocationInput(type);

  const state = getSuggestionState(type);

  if (!input || !state) {
    return;
  }

  clearLocationInputError(type);

  updateLocationClearButton(type);

  const currentValue = normalizeText(input.value);

  const selectedLabel = getLocationLabel(state.selectedLocation);

  // Nếu nội dung vẫn giống địa chỉ đã chọn thì giữ nguyên tọa độ.
  if (state.selectedLocation && currentValue === selectedLabel) {
    abortSuggestionRequest(type);

    clearLocationSuggestions(type);

    return;
  }

  // Nội dung thay đổi đồng nghĩa tọa độ cũ không còn đáng tin cậy.
  setDraftLocation(type, null);

  updateLocationSelectionState(type, null);

  scheduleLocationSearch(type);
}

// 73. XỬ LÝ KHI FOCUS Ô NHẬP
function handleLocationFocus(type) {
  const state = getSuggestionState(type);

  const input = getLocationInput(type);

  if (!state || !input) {
    return;
  }

  const otherType = type === "school" ? "home" : "school";

  abortSuggestionRequest(otherType);

  clearLocationSuggestions(otherType);

  const query = normalizeText(input.value);

  if (
    state.selectedLocation &&
    query === getLocationLabel(state.selectedLocation)
  ) {
    return;
  }

  if (query.length >= MIN_QUERY_LENGTH) {
    scheduleLocationSearch(type);
  }
}

// 74. XỬ LÝ PHÍM MŨI TÊN XUỐNG
function handleSuggestionArrowDown(type) {
  const state = getSuggestionState(type);

  if (!state || state.suggestions.length === 0) {
    return false;
  }

  showLocationSuggestions(type);

  updateActiveSuggestion(
    type,

    state.activeIndex + 1,
  );

  return true;
}

// 75. XỬ LÝ PHÍM MŨI TÊN LÊN
function handleSuggestionArrowUp(type) {
  const state = getSuggestionState(type);

  if (!state || state.suggestions.length === 0) {
    return false;
  }

  showLocationSuggestions(type);

  const nextIndex =
    state.activeIndex < 0
      ? state.suggestions.length - 1
      : state.activeIndex - 1;

  updateActiveSuggestion(
    type,

    nextIndex,
  );

  return true;
}

// 76. XỬ LÝ PHÍM ENTER
function handleSuggestionEnter(type) {
  const state = getSuggestionState(type);

  const input = getLocationInput(type);

  if (!state || !input) {
    return false;
  }

  if (isSuggestionListOpen(type) && state.activeIndex >= 0) {
    return selectLocationSuggestion(
      type,

      state.activeIndex,
    );
  }

  // Không tự động chọn kết quả đầu tiên vì có thể sai địa chỉ thực tế.
  if (input.value.trim() && !state.selectedLocation) {
    markLocationInputError(type);

    abortSuggestionRequest(type);

    showSuggestionMessage(
      type,

      getTexts().selectSuggestion,

      "error",
    );

    return false;
  }

  if (type === "school") {
    getLocationInput("home")?.focus();

    return true;
  }

  homeElements.saveButton?.focus();

  return true;
}

// 77. XỬ LÝ BÀN PHÍM
function handleLocationKeydown(event, type) {
  // Không can thiệp khi bộ gõ đang hoàn thành ký tự tiếng Việt.
  if (event.isComposing || event.keyCode === 229) {
    return;
  }

  switch (event.key) {
    case "ArrowDown":
      if (handleSuggestionArrowDown(type)) {
        event.preventDefault();
      }

      break;

    case "ArrowUp":
      if (handleSuggestionArrowUp(type)) {
        event.preventDefault();
      }

      break;

    case "Enter":
      event.preventDefault();

      handleSuggestionEnter(type);

      break;

    case "Escape":
      if (isSuggestionListOpen(type)) {
        event.preventDefault();

        event.stopPropagation();

        abortSuggestionRequest(type);

        clearLocationSuggestions(type);
      }

      break;

    case "Tab":
      abortSuggestionRequest(type);

      clearLocationSuggestions(type);

      break;

    default:
      break;
  }
}

// 78. XỬ LÝ NHẤN BÊN NGOÀI
function handleOutsideSuggestionClick(event) {
  if (!(event.target instanceof Node)) {
    return;
  }

  for (const type of ["school", "home"]) {
    const input = getLocationInput(type);

    const container = getSuggestionContainer(type);

    const clearButton = getLocationClearButton(type);

    const clickedInside =
      input?.contains(event.target) ||
      container?.contains(event.target) ||
      clearButton?.contains(event.target);

    if (!clickedInside) {
      abortSuggestionRequest(type);

      clearLocationSuggestions(type);
    }
  }
}

// 79. CHUẨN BỊ KHẢ NĂNG TIẾP CẬN
function prepareLocationInput(type) {
  const input = getLocationInput(type);

  const container = getSuggestionContainer(type);

  if (!input || !container) {
    return;
  }

  if (!container.id) {
    container.id = `home-${type}-suggestions`;
  }

  // Sử dụng danh sách gợi ý riêng, không dùng datalist mặc định.
  input.removeAttribute("list");

  input.setAttribute("autocomplete", "off");

  input.setAttribute("role", "combobox");

  input.setAttribute("aria-autocomplete", "list");

  input.setAttribute("aria-haspopup", "listbox");

  input.setAttribute("aria-expanded", "false");

  input.setAttribute(
    "aria-controls",

    container.id,
  );

  container.setAttribute("role", "listbox");

  container.setAttribute(
    "aria-label",

    type === "school" ? getTexts().chooseSchool : getTexts().chooseHome,
  );

  container.hidden = true;
}

// 80. GẮN SỰ KIỆN Ô NHẬP ĐỊA CHỈ
function bindLocationInputEvents(type, signal) {
  const input = getLocationInput(type);

  const clearButton = getLocationClearButton(type);

  if (!input) {
    return;
  }

  prepareLocationInput(type);

  let isComposing = false;

  input.addEventListener(
    "compositionstart",

    () => {
      isComposing = true;

      abortSuggestionRequest(type);

      clearLocationSuggestions(type);

      setDraftLocation(type, null);

      updateLocationSelectionState(type, null);
    },

    { signal },
  );

  input.addEventListener(
    "compositionend",

    () => {
      isComposing = false;

      handleLocationInput(type);
    },

    { signal },
  );

  input.addEventListener(
    "input",

    (event) => {
      if (!isComposing && !event.isComposing) {
        handleLocationInput(type);
      }
    },

    { signal },
  );

  input.addEventListener(
    "focus",

    () => {
      handleLocationFocus(type);
    },

    { signal },
  );

  input.addEventListener(
    "keydown",

    (event) => {
      handleLocationKeydown(event, type);
    },

    { signal },
  );

  if (clearButton) {
    clearButton.addEventListener(
      "click",

      (event) => {
        event.preventDefault();

        clearDraftLocation(type);
      },

      { signal },
    );
  }
}

// 81. ĐỒNG BỘ BẢN NHÁP VÀ GIAO DIỆN
function syncHomeDraftInputs() {
  closeAllLocationSuggestions();

  applyLocationToInput(
    "school",

    draftProfile.school,
  );

  applyLocationToInput(
    "home",

    draftProfile.home,
  );
}

// 82. KIỂM TRA ĐỊA CHỈ ĐÃ CHỌN
function validateLocationInput(type) {
  const input = getLocationInput(type);

  const state = getSuggestionState(type);

  const texts = getTexts();

  if (!input || !state) {
    return {
      valid: false,

      field: type,

      message: texts.invalidLocation,
    };
  }

  const value = normalizeText(input.value);

  // Địa chỉ nhà không bắt buộc.
  if (type === "home" && value === "") {
    setDraftLocation(type, null);

    updateLocationSelectionState(type, null);

    return {
      valid: true,

      field: type,

      message: "",
    };
  }

  if (type === "school" && value === "") {
    markLocationInputError(type);

    return {
      valid: false,

      field: type,

      message: texts.schoolRequired,
    };
  }

  if (
    !state.selectedLocation ||
    value !== getLocationLabel(state.selectedLocation)
  ) {
    markLocationInputError(type);

    return {
      valid: false,

      field: type,

      message: texts.selectSuggestion,
    };
  }

  const location = normalizeLocation(
    state.selectedLocation,

    type,
  );

  if (!location) {
    markLocationInputError(type);

    return {
      valid: false,

      field: type,

      message: texts.invalidLocation,
    };
  }

  setDraftLocation(type, location);

  clearLocationInputError(type);

  return {
    valid: true,

    field: type,

    message: "",
  };
}

// 83. KIỂM TRA TOÀN BỘ Ô NHẬP
function validateHomeInputs() {
  for (const type of ["school", "home"]) {
    const validation = validateLocationInput(type);

    if (!validation.valid) {
      return validation;
    }
  }

  return validateProfile(draftProfile);
}

// 84. LẤY TRẠNG THÁI TÌM KIẾM
export function getHomeSuggestionStats() {
  const stats = {};

  for (const type of ["school", "home"]) {
    const state = getSuggestionState(type);

    stats[type] = {
      suggestionCount: state.suggestions.length,

      isSearching: state.controller !== null,

      isWaiting: state.timer !== null,

      activeIndex: state.activeIndex,

      hasSelectedLocation: Boolean(state.selectedLocation),

      isOpen: isSuggestionListOpen(type),
    };
  }

  return stats;
}

// 85. HIỂN THỊ THÔNG BÁO TRANG HOME
function showHomeMessage(message, status = "info") {
  const element = homeElements.status;

  if (!element) {
    return;
  }

  element.textContent = message || "";

  element.dataset.status = status;

  element.hidden = !message;

  element.setAttribute("role", status === "error" ? "alert" : "status");
}

// 86. XÓA THÔNG BÁO
function clearHomeMessage() {
  showHomeMessage("");
}

// 87. HIỂN THỊ LỖI THIẾT LẬP
function showHomeValidationError(validation) {
  showHomeMessage(
    validation.message,

    "error",
  );

  if (isValidLocationType(validation.field)) {
    markLocationInputError(validation.field);

    getLocationInput(validation.field)?.focus();
  }
}

// 88. KIỂM TRA ĐANG Ở TRANG HOME
export function isHomePageVisible() {
  return isHomeVisible;
}

// 89. PHÁT SỰ KIỆN CHUYỂN GIAO DIỆN
function dispatchHomeViewChange(source = "user") {
  document.dispatchEvent(
    new CustomEvent(
      HOME_VIEW_EVENT,

      {
        detail: {
          view: isHomeVisible ? "home" : "map",

          isHomeVisible,

          setupCompleted: isHomeSetupCompleted(),

          source,
        },
      },
    ),
  );
}

// 90. THEO DÕI CHUYỂN GIAO DIỆN
export function subscribeHomeViewChange(callback) {
  if (typeof callback !== "function") {
    return () => {};
  }

  const handler = (event) => {
    callback(event.detail);
  };

  document.addEventListener(
    HOME_VIEW_EVENT,

    handler,
  );

  return () => {
    document.removeEventListener(
      HOME_VIEW_EVENT,

      handler,
    );
  };
}

// 91. CẬP NHẬT NÚT LƯU
function updateHomeActionButtons() {
  const texts = getTexts();

  const completed = isHomeSetupCompleted();

  const saveButton = homeElements.saveButton;

  const cancelButton = homeElements.cancelButton;

  if (saveButton) {
    const label = saveButton.querySelector("[data-button-label]");

    const text = completed ? texts.save : texts.continue;

    if (label) {
      label.textContent = text;
    } else {
      saveButton.setAttribute("aria-label", text);
    }
  }

  if (cancelButton) {
    cancelButton.hidden =
      cancelButton.id !== "skip-home-settings" && !completed;
  }
}

// 92. CẬP NHẬT GIAO DIỆN HOME
function updateHomeVisibility() {
  const homePage = homeElements.homePage;

  const mainContent = homeElements.mainContent;

  const homeButton = homeElements.homeButton;

  if (homePage) {
    homePage.hidden = !isHomeVisible;
  }

  if (mainContent) {
    mainContent.hidden = isHomeVisible;
  }

  document.body.classList.toggle(
    "is-home-view",

    isHomeVisible,
  );

  document.body.dataset.view = isHomeVisible ? "home" : "map";

  if (homeButton) {
    if (isHomeVisible) {
      homeButton.setAttribute(
        "aria-current",

        "page",
      );
    } else {
      homeButton.removeAttribute("aria-current");
    }
  }
}

// 93. MỞ TRANG HOME
export function showHomePage(options = {}) {
  if (!homeElements.homePage) {
    return false;
  }

  if (isHomeVisible && options.force !== true) {
    return true;
  }

  // Tạo bản nháp mới từ hồ sơ đã lưu trước khi chỉnh sửa.
  if (options.resetDraft !== false) {
    resetHomeDraft();

    syncHomeDraftInputs();
  }

  clearHomeMessage();

  isHomeVisible = true;

  updateHomeVisibility();

  updateHomeActionButtons();

  refreshHomeLanguage();

  if (options.focus === true) {
    const input = getLocationInput("school");

    input?.focus({
      preventScroll: true,
    });
  }

  if (options.notify !== false) {
    dispatchHomeViewChange(options.source || "user");
  }

  return true;
}

// 94. MỞ GIAO DIỆN BẢN ĐỒ
export function showMapPage(options = {}) {
  if (!homeElements.mainContent) {
    return false;
  }

  if (!isHomeSetupCompleted() && options.allowIncomplete !== true) {
    showHomePage();

    showHomeMessage(
      getTexts().schoolRequired,

      "error",
    );

    return false;
  }

  closeAllLocationSuggestions();

  clearHomeMessage();

  const wasHomeVisible = isHomeVisible;

  isHomeVisible = false;

  updateHomeVisibility();

  if (options.resetDraft !== false) {
    resetHomeDraft();
  }

  if (options.notify !== false && (wasHomeVisible || options.force === true)) {
    dispatchHomeViewChange(options.source || "user");
  }

  return true;
}

// 95. HỦY CHỈNH SỬA TRANG HOME
export function cancelHomeEditing() {
  if (!isHomeSetupCompleted()) {
    return false;
  }

  resetHomeDraft();

  syncHomeDraftInputs();

  closeAllLocationSuggestions();

  clearHomeMessage();

  return showMapPage({
    source: "cancel",
  });
}

// 96. LƯU VÀ CHUYỂN ĐẾN BẢN ĐỒ
function handleSaveHome() {
  const validation = validateHomeInputs();

  if (!validation.valid) {
    showHomeValidationError(validation);
    return false;
  }

  const result = saveHomeProfile({
    source: "user",
  });

  if (!result.success) {
    showHomeValidationError(result);
    return false;
  }

  if (!result.persisted) {
    showHomeMessage(getTexts().storageError, "warning");
    return false;
  }

  // Áp dụng địa chỉ nhà và trường đã lưu.
  if (hasSavedSchool()) {
    setJourneyMode("to-school", {
      force: true,
      applyInputs: true,
      preserveManual: false,
      source: "home-save",
    });
  }

  refreshSavedLocationDisplay();
  updateJourneyModeControls();

  showMapPage({
    source: "save",
  });

  return true;
}

// 97. LẤY ĐIỂM XUẤT PHÁT
function getStartInput() {
  return homeElements.startInput || document.getElementById("start");
}

// 98. LẤY ĐIỂM ĐẾN
function getEndInput() {
  return homeElements.endInput || document.getElementById("end");
}

// 99. KIỂM TRA VỊ TRÍ Ô NHẬP
function isValidEndpoint(endpoint) {
  return endpoint === "start" || endpoint === "end";
}

// 100. LẤY Ô NHẬP HÀNH TRÌNH
function getEndpointInput(endpoint) {
  if (endpoint === "start") {
    return getStartInput();
  }

  if (endpoint === "end") {
    return getEndInput();
  }

  return null;
}

// 101. TẠO DỮ LIỆU ĐIỂM HÀNH TRÌNH
function createJourneyEndpoint(location, source) {
  if (!location) {
    return {
      value: "",

      location: null,

      source: "manual",
    };
  }

  return {
    value: getLocationLabel(location),

    location: cloneLocation(location),

    source,
  };
}

// 102. LẤY ĐIỂM HÀNH TRÌNH THEO CHẾ ĐỘ
export function getJourneyEndpoints(mode = getJourneyMode()) {
  const school = getSavedSchool();

  const home = getSavedHome();

  const normalizedMode = school ? normalizeJourneyMode(mode) : "custom";

  if (normalizedMode === "to-school") {
    return {
      mode: normalizedMode,

      start: createJourneyEndpoint(home, "home"),

      end: createJourneyEndpoint(school, "school"),
    };
  }

  if (normalizedMode === "to-home") {
    return {
      mode: normalizedMode,

      start: createJourneyEndpoint(school, "school"),

      end: createJourneyEndpoint(home, "home"),
    };
  }

  return {
    mode: "custom",

    start: createJourneyEndpoint(null, "manual"),

    end: createJourneyEndpoint(null, "manual"),
  };
}

// 103. LẤY ĐỊA CHỈ ĐÃ GÁN CHO Ô NHẬP
export function getEndpointSavedLocation(endpoint) {
  const input = getEndpointInput(endpoint);

  if (!input) {
    return null;
  }

  const type = input.dataset.savedLocationType;

  if (!isValidLocationType(type)) {
    return null;
  }

  const location = getSavedLocation(type);

  if (!location) {
    return null;
  }

  // Không sử dụng tọa độ đã lưu nếu nội dung ô nhập đã thay đổi.
  if (
    normalizeText(input.value, 1000) !==
    normalizeText(getLocationLabel(location), 1000)
  ) {
    return null;
  }

  return location;
}

// 104. XÓA LIÊN KẾT ĐỊA CHỈ ĐÃ LƯU
export function clearEndpointSavedLocation(endpoint) {
  const input = getEndpointInput(endpoint);

  if (!input) {
    return false;
  }

  delete input.dataset.savedLocationType;

  input.classList.remove(
    "is-saved-location",
    "is-school-location",
    "is-home-location",
  );

  return true;
}

// 105. GÁN ĐỊA CHỈ VÀO HÀNH TRÌNH
function writeJourneyEndpoint(endpoint, data) {
  const input = getEndpointInput(endpoint);

  if (!input) {
    return false;
  }

  clearEndpointSavedLocation(endpoint);

  input.value = data?.value || "";

  if (data?.location && isValidLocationType(data.source)) {
    input.dataset.savedLocationType = data.source;

    input.classList.add(
      "is-saved-location",

      data.source === "school" ? "is-school-location" : "is-home-location",
    );
  }

  return true;
}

// 106. ĐỌC TRẠNG THÁI Ô NHẬP
function readJourneyEndpoint(endpoint) {
  const input = getEndpointInput(endpoint);

  const location = getEndpointSavedLocation(endpoint);

  return {
    value: input?.value || "",

    location,

    source: location ? location.type : "manual",
  };
}

// 107. LẤY TRẠNG THÁI HÀNH TRÌNH
export function getJourneyInputState() {
  return {
    mode: getJourneyMode(),

    start: readJourneyEndpoint("start"),

    end: readJourneyEndpoint("end"),
  };
}

// 108. PHÁT SỰ KIỆN ĐỔI HÀNH TRÌNH
function dispatchJourneyModeChange(
  previousMode,
  source = "user",
  options = {},
) {
  const endpoints = getJourneyInputState();

  document.dispatchEvent(
    new CustomEvent(
      JOURNEY_MODE_EVENT,

      {
        detail: {
          previousMode,

          mode: getJourneyMode(),

          start: endpoints.start,

          end: endpoints.end,

          source,

          changed: previousMode !== getJourneyMode(),

          inputsChanged: options.inputsChanged === true,

          reverseStops: options.reverseStops === true,

          swapped: options.swapped === true,
        },
      },
    ),
  );
}

// 109. THEO DÕI THAY ĐỔI HÀNH TRÌNH
export function subscribeJourneyModeChange(callback) {
  if (typeof callback !== "function") {
    return () => {};
  }

  const handler = (event) => {
    callback(event.detail);
  };

  document.addEventListener(
    JOURNEY_MODE_EVENT,

    handler,
  );

  return () => {
    document.removeEventListener(
      JOURNEY_MODE_EVENT,

      handler,
    );
  };
}

// 110. LƯU CHẾ ĐỘ HÀNH TRÌNH
function commitJourneyMode(mode, options = {}) {
  if (!isValidJourneyMode(mode)) {
    return false;
  }

  if (mode !== "custom" && !hasSavedSchool()) {
    return false;
  }

  if (homeProfile.journeyMode === mode) {
    return true;
  }

  homeProfile = {
    ...homeProfile,

    journeyMode: mode,

    updatedAt: Date.now(),
  };

  draftProfile.journeyMode = mode;

  const persisted = options.save !== false ? persistHomeProfile() : false;

  if (options.notifyProfile === true) {
    dispatchHomeChange(
      options.source || "journey-mode",

      persisted,
    );
  }

  return true;
}

// 111. ÁP DỤNG CHẾ ĐỘ VÀO Ô NHẬP
export function applyJourneyModeToInputs(
  mode = getJourneyMode(),
  options = {},
) {
  const endpoints = getJourneyEndpoints(mode);

  // Chế độ tùy chọn giữ nguyên nội dung hiện tại theo mặc định.
  if (endpoints.mode === "custom" && options.clearCustom !== true) {
    return getJourneyInputState();
  }

  const currentStart = readJourneyEndpoint("start");

  const currentEnd = readJourneyEndpoint("end");

  // Nếu chưa lưu nhà, có thể giữ địa chỉ khác do người dùng nhập.
  if (options.preserveManual === true) {
    if (
      endpoints.mode === "to-school" &&
      !endpoints.start.location &&
      currentStart.source === "manual"
    ) {
      endpoints.start = currentStart;
    }

    if (
      endpoints.mode === "to-home" &&
      !endpoints.end.location &&
      currentEnd.source === "manual"
    ) {
      endpoints.end = currentEnd;
    }
  }

  writeJourneyEndpoint(
    "start",

    endpoints.start,
  );

  writeJourneyEndpoint(
    "end",

    endpoints.end,
  );

  return getJourneyInputState();
}

// 112. CHUYỂN CHẾ ĐỘ HÀNH TRÌNH
export function setJourneyMode(mode, options = {}) {
  if (!isValidJourneyMode(mode)) {
    return false;
  }

  if (mode !== "custom" && !hasSavedSchool()) {
    return false;
  }

  const previousMode = getJourneyMode();

  if (previousMode === mode && options.force !== true) {
    return true;
  }

  if (!commitJourneyMode(mode, options)) {
    return false;
  }

  const shouldApply = options.applyInputs !== false;

  if (shouldApply) {
    applyJourneyModeToInputs(
      mode,

      {
        clearCustom: options.clearCustom === true,

        preserveManual: options.preserveManual !== false,
      },
    );
  }

  updateJourneyModeControls();

  updateEndpointLocationControls();

  if (options.notify !== false) {
    dispatchJourneyModeChange(
      previousMode,

      options.source || "user",

      {
        inputsChanged:
          shouldApply && (mode !== "custom" || options.clearCustom === true),
      },
    );
  }

  return true;
}

// 113. XÁC ĐỊNH Ô CÒN LẠI
function getOppositeEndpoint(endpoint) {
  return endpoint === "start" ? "end" : "start";
}

// 114. CHỌN TRƯỜNG CHO Ô NHẬP
export function useSavedSchool(endpoint, options = {}) {
  if (!isValidEndpoint(endpoint)) {
    return false;
  }

  const school = getSavedSchool();

  if (!school) {
    showHomePage({
      focus: true,
    });

    return false;
  }

  const previousMode = getJourneyMode();

  const oppositeEndpoint = getOppositeEndpoint(endpoint);

  const oppositeLocation = getEndpointSavedLocation(oppositeEndpoint);

  const oppositeInput = getEndpointInput(oppositeEndpoint);

  const oppositeIsSchool =
    oppositeLocation?.type === "school" ||
    normalizeText(oppositeInput?.value || "", 1000) ===
      normalizeText(getLocationLabel(school), 1000);

  // Chỉ cho phép trường xuất hiện ở một đầu của hành trình.
  if (oppositeIsSchool) {
    const home = getSavedHome();

    writeJourneyEndpoint(
      oppositeEndpoint,

      createJourneyEndpoint(
        home,

        "home",
      ),
    );
  }

  writeJourneyEndpoint(
    endpoint,

    createJourneyEndpoint(
      school,

      "school",
    ),
  );

  const mode = endpoint === "end" ? "to-school" : "to-home";

  commitJourneyMode(
    mode,

    options,
  );

  updateJourneyModeControls();

  updateEndpointLocationControls();

  if (options.notify !== false) {
    dispatchJourneyModeChange(
      previousMode,

      options.source || "school-button",

      {
        inputsChanged: true,
      },
    );
  }

  return true;
}

// 115. CHỌN NHÀ CHO Ô NHẬP
export function useSavedHome(endpoint, options = {}) {
  if (!isValidEndpoint(endpoint)) {
    return false;
  }

  const home = getSavedHome();

  if (!home) {
    showHomePage();

    getLocationInput("home")?.focus();

    return false;
  }

  const previousMode = getJourneyMode();

  const oppositeEndpoint = getOppositeEndpoint(endpoint);

  const oppositeLocation = getEndpointSavedLocation(oppositeEndpoint);

  if (oppositeLocation?.type === "home") {
    writeJourneyEndpoint(
      oppositeEndpoint,

      createJourneyEndpoint(
        null,

        "manual",
      ),
    );
  }

  writeJourneyEndpoint(
    endpoint,

    createJourneyEndpoint(
      home,

      "home",
    ),
  );

  const mode =
    oppositeLocation?.type === "school"
      ? endpoint === "start"
        ? "to-school"
        : "to-home"
      : "custom";

  commitJourneyMode(
    mode,

    options,
  );

  updateJourneyModeControls();

  updateEndpointLocationControls();

  if (options.notify !== false) {
    dispatchJourneyModeChange(
      previousMode,

      options.source || "home-button",

      {
        inputsChanged: true,
      },
    );
  }

  return true;
}

// 116. ĐỒNG BỘ CHẾ ĐỘ TỪ Ô NHẬP
export function syncJourneyModeFromInputs(options = {}) {
  const previousMode = getJourneyMode();

  const startLocation = getEndpointSavedLocation("start");

  const endLocation = getEndpointSavedLocation("end");

  let nextMode = "custom";

  if (endLocation?.type === "school" && startLocation?.type !== "school") {
    nextMode = "to-school";
  } else if (
    startLocation?.type === "school" &&
    endLocation?.type !== "school"
  ) {
    nextMode = "to-home";
  }

  if (previousMode !== nextMode) {
    commitJourneyMode(
      nextMode,

      options,
    );
  }

  updateJourneyModeControls();

  updateEndpointLocationControls();

  if (previousMode !== nextMode && options.notify !== false) {
    dispatchJourneyModeChange(
      previousMode,

      options.source || "input",
    );
  }

  return nextMode;
}

// 117. XỬ LÝ THAY ĐỔI ĐỊA CHỈ
export function handleJourneyEndpointChange(endpoint, options = {}) {
  if (!isValidEndpoint(endpoint)) {
    return false;
  }

  const location = getEndpointSavedLocation(endpoint);

  if (!location) {
    clearEndpointSavedLocation(endpoint);
  }

  syncJourneyModeFromInputs(options);

  return true;
}

// 118. ĐẢO CHIỀU HÀNH TRÌNH
export function swapJourneyEndpoints(options = {}) {
  if (!getStartInput() || !getEndInput()) {
    return null;
  }

  const previousMode = getJourneyMode();

  const previousStart = readJourneyEndpoint("start");

  const previousEnd = readJourneyEndpoint("end");

  writeJourneyEndpoint(
    "start",

    previousEnd,
  );

  writeJourneyEndpoint(
    "end",

    previousStart,
  );

  syncJourneyModeFromInputs({
    ...options,

    notify: false,
  });

  if (options.notify !== false) {
    dispatchJourneyModeChange(
      previousMode,

      options.source || "swap",

      {
        inputsChanged: true,

        swapped: true,

        reverseStops: true,
      },
    );
  }

  return getJourneyInputState();
}

// 119. LẤY NÚT CHẾ ĐỘ HÀNH TRÌNH
function getJourneyModeButtons() {
  return Array.from(document.querySelectorAll("[data-journey-mode]")).filter(
    (button) => isValidJourneyMode(button.dataset.journeyMode),
  );
}

// 120. CẬP NHẬT NÚT CHẾ ĐỘ
function updateJourneyModeControls() {
  const mode = getJourneyMode();

  const schoolAvailable = hasSavedSchool();

  for (const button of getJourneyModeButtons()) {
    const buttonMode = button.dataset.journeyMode;

    const isSelected = buttonMode === mode;

    const isDisabled = buttonMode !== "custom" && !schoolAvailable;

    button.classList.toggle(
      "active",

      isSelected,
    );

    button.classList.toggle(
      "is-selected",

      isSelected,
    );

    button.setAttribute(
      "aria-pressed",

      String(isSelected),
    );

    button.setAttribute(
      "aria-disabled",

      String(isDisabled),
    );

    if (button instanceof HTMLButtonElement) {
      button.disabled = isDisabled;
    }
  }

  const select = homeElements.journeyModeSelect;

  if (select instanceof HTMLSelectElement) {
    for (const option of select.options) {
      option.disabled = option.value !== "custom" && !schoolAvailable;
    }

    select.value = mode;
  }

  const modeLabels = document.querySelectorAll("[data-current-journey-mode]");

  for (const label of modeLabels) {
    label.textContent = getJourneyModeName(mode);
  }
}

// 121. LẤY NÚT ĐỊA CHỈ ĐÃ LƯU
function getSavedLocationButtons() {
  return Array.from(
    document.querySelectorAll("[data-use-saved-location]"),
  ).filter(
    (button) =>
      isValidLocationType(button.dataset.useSavedLocation) &&
      isValidEndpoint(button.dataset.endpoint),
  );
}

// 122. CẬP NHẬT NÚT NHÀ VÀ TRƯỜNG
function updateEndpointLocationControls() {
  const language = getCurrentLanguage();

  for (const button of getSavedLocationButtons()) {
    const type = button.dataset.useSavedLocation;

    const endpoint = button.dataset.endpoint;

    const savedLocation = getSavedLocation(type);

    const selectedLocation = getEndpointSavedLocation(endpoint);

    const isSelected = selectedLocation?.type === type;

    button.classList.toggle(
      "active",

      isSelected,
    );

    button.classList.toggle(
      "is-selected",

      isSelected,
    );

    button.setAttribute(
      "aria-pressed",

      String(isSelected),
    );

    button.dataset.configured = String(Boolean(savedLocation));

    const label = type === "school" ? getTexts().school : getTexts().house;

    const accessibleName = savedLocation
      ? `${label}: ${savedLocation.name}`
      : language === "en"
        ? `Set ${label.toLowerCase()}`
        : `Thiết lập ${label.toLowerCase()}`;

    button.setAttribute(
      "aria-label",

      accessibleName,
    );

    button.title = accessibleName;
  }
}

// 123. HIỂN THỊ ĐỊA CHỈ ĐÃ LƯU
export function refreshSavedLocationDisplay() {
  const texts = getTexts();

  for (const type of ["school", "home"]) {
    const location = getSavedLocation(type);

    const nameElements = document.querySelectorAll(
      `[data-saved-location-name="${type}"]`,
    );

    const addressElements = document.querySelectorAll(
      `[data-saved-location-address="${type}"]`,
    );

    for (const element of nameElements) {
      element.textContent = location?.name || texts.notConfigured;
    }

    for (const element of addressElements) {
      element.textContent = location?.address || "";

      element.hidden = !location?.address;
    }
  }

  updateEndpointLocationControls();
}

// 124. LÀM MỚI ĐỊA CHỈ HÀNH TRÌNH
export function refreshJourneySavedLocations(options = {}) {
  const previousMode = getJourneyMode();

  let inputsChanged = false;

  for (const endpoint of ["start", "end"]) {
    const input = getEndpointInput(endpoint);

    if (!input) {
      continue;
    }

    const type = input.dataset.savedLocationType;

    if (!isValidLocationType(type)) {
      continue;
    }

    const location = getSavedLocation(type);

    const data = createJourneyEndpoint(
      location,

      type,
    );

    if (input.value !== data.value || !location) {
      inputsChanged = true;
    }

    writeJourneyEndpoint(
      endpoint,

      data,
    );
  }

  syncJourneyModeFromInputs({
    ...options,

    notify: false,
  });

  refreshSavedLocationDisplay();

  if (
    options.notify !== false &&
    (inputsChanged ||
      options.force === true ||
      previousMode !== getJourneyMode())
  ) {
    dispatchJourneyModeChange(
      previousMode,

      options.source || "profile",

      {
        inputsChanged: inputsChanged || options.force === true,
      },
    );
  }

  return getJourneyInputState();
}

// 125. KHỞI TẠO HÀNH TRÌNH BAN ĐẦU
function initializeJourneyInputs() {
  const mode = getJourneyMode();

  if (isHomeSetupCompleted()) {
    applyJourneyModeToInputs(
      mode,

      {
        preserveManual: true,
      },
    );
  }

  updateJourneyModeControls();

  refreshSavedLocationDisplay();
}

// 126. KHỞI TẠO GIAO DIỆN BAN ĐẦU
function initializeHomeView(options = {}) {
  if (isHomeSetupCompleted() && options.forceHome !== true) {
    initializeJourneyInputs();

    return showMapPage({
      force: true,
      notify: options.notify !== false,
      source: "initialization",
    });
  }

  return showHomePage({
    force: true,
    resetDraft: true,
    focus: false,
    notify: options.notify !== false,
    source: "initialization",
  });
}

// 127. TÌM PHẦN TỬ GIAO DIỆN
function findHomeElement(...selectors) {
  for (const selector of selectors) {
    const element = document.querySelector(selector);

    if (element) {
      return element;
    }
  }

  return null;
}

// 128. KẾT NỐI PHẦN TỬ HTML
function collectHomeElements() {
  return {
    homePage: findHomeElement("#home-page", "#home-screen", "[data-home-page]"),

    mainContent: findHomeElement("#main-content"),

    homeButton: findHomeElement("#home-button"),

    homeForm: findHomeElement(
      "#home-settings-form",
      "#home-form",
      "#home-setup-form",
    ),
    schoolInput: findHomeElement(
      "#school-input",
      "#school-address",
      "#home-school-input",
      "#saved-school-input",
    ),

    homeInput: findHomeElement(
      "#home-input",
      "#home-address",
      "#home-address-input",
      "#saved-home-input",
    ),

    schoolSuggestions: findHomeElement(
      "#school-suggestions",
      "#home-school-suggestions",
      "#school-address-suggestions",
    ),

    homeSuggestions: findHomeElement(
      "#home-suggestions",
      "#home-address-suggestions",
    ),

    clearSchoolButton: findHomeElement(
      "#clear-school",
      "#clear-school-address",
    ),

    clearHomeButton: findHomeElement("#clear-home", "#clear-home-address"),

    saveButton: findHomeElement(
      "#save-home-settings",
      "#save-home-button",
      "#save-home-profile",
      "#start-map-button",
      "#home-continue-button",
    ),

    cancelButton: findHomeElement(
      "#skip-home-settings",
      "#cancel-home-button",
      "#cancel-home-edit",
      "#home-back-button",
    ),

    status: findHomeElement(
      "#home-status",
      "#home-message",
      "#home-setup-status",
    ),

    mascotImage: findHomeElement(
      "#home-mascot",
      "#home-mascot-image",
      "img.home-mascot",
    ),

    mascotButton: findHomeElement("#home-mascot-button", ".home-mascot-button"),

    journeyModeSelect: findHomeElement("#journey-mode", "#journey-mode-select"),

    startInput: findHomeElement("#start"),

    endInput: findHomeElement("#end"),

    swapButton: findHomeElement("#swap-route-button"),
  };
}

// 129. KIỂM TRA PHẦN TỬ BẮT BUỘC
function validateHomeElements() {
  const requiredElements = [
    "homePage",
    "mainContent",
    "schoolInput",
    "homeInput",
    "schoolSuggestions",
    "homeSuggestions",
    "saveButton",
    "startInput",
    "endInput",
  ];

  const missingElements = requiredElements.filter(
    (name) => !homeElements[name],
  );

  if (missingElements.length > 0) {
    console.warn(
      "PochiMap - Thiếu phần tử trang Home:",

      missingElements,
    );
  }

  return {
    valid: missingElements.length === 0,

    missingElements,
  };
}

// 130. CẬP NHẬT NỘI DUNG SONG NGỮ
function updateHomeTranslatedElements(language) {
  const homePage = homeElements.homePage;

  if (!homePage) {
    return;
  }

  const elements = homePage.querySelectorAll("[data-home-text]");

  const texts = getTexts(language);

  for (const element of elements) {
    const key = element.dataset.homeText;

    if (Object.hasOwn(texts, key)) {
      element.textContent = texts[key];
    }
  }
}

// 131. CẬP NHẬT PLACEHOLDER
function updateHomePlaceholders(language) {
  const texts = getTexts(language);

  const schoolInput = getLocationInput("school");

  const homeInput = getLocationInput("home");

  if (schoolInput) {
    schoolInput.placeholder = texts.schoolPlaceholder;
  }

  if (homeInput) {
    homeInput.placeholder = texts.homePlaceholder;
  }
}

// 132. CẬP NHẬT NGÔN NGỮ GỢI Ý
function updateSuggestionLanguage(language) {
  const texts = getTexts(language);

  for (const type of ["school", "home"]) {
    const container = getSuggestionContainer(type);

    if (!container) {
      continue;
    }

    container.setAttribute(
      "aria-label",

      type === "school" ? texts.chooseSchool : texts.chooseHome,
    );

    const message = container.querySelector(".suggestion-message");

    if (!message) {
      continue;
    }

    switch (message.dataset.status) {
      case "loading":
        message.textContent = texts.searching;
        break;

      case "empty":
        message.textContent = texts.noSuggestions;
        break;

      case "error":
        // Xóa thông báo lỗi cũ để tránh hiển thị sai ngôn ngữ.
        clearLocationSuggestions(type);
        break;

      default:
        break;
    }
  }
}

// 133. CẬP NHẬT NGÔN NGỮ CHẾ ĐỘ
function updateJourneyModeLanguage(language) {
  for (const button of getJourneyModeButtons()) {
    const mode = button.dataset.journeyMode;

    const name = getJourneyModeName(mode, language);

    const label = button.querySelector("[data-mode-label]");

    if (label) {
      label.textContent = name;
    }

    button.setAttribute("aria-label", name);
  }

  const select = homeElements.journeyModeSelect;

  if (select instanceof HTMLSelectElement) {
    for (const option of select.options) {
      if (isValidJourneyMode(option.value)) {
        option.textContent = getJourneyModeName(option.value, language);
      }
    }
  }
}

// 134. CẬP NHẬT NGÔN NGỮ NÚT XÓA
function updateHomeClearButtonLanguage(language) {
  const texts = getTexts(language);

  for (const type of ["school", "home"]) {
    const button = getLocationClearButton(type);

    if (!button) {
      continue;
    }

    const locationName =
      type === "school" ? texts.schoolAddress : texts.homeAddress;

    const label = `${texts.remove} ${locationName}`;

    button.setAttribute("aria-label", label);

    button.title = label;
  }
}

// 135. LÀM MỚI NGÔN NGỮ TRANG HOME
export function refreshHomeLanguage(language = getCurrentLanguage()) {
  const normalizedLanguage = language === "en" ? "en" : "vi";

  updateHomeTranslatedElements(normalizedLanguage);

  updateHomePlaceholders(normalizedLanguage);

  updateSuggestionLanguage(normalizedLanguage);

  updateJourneyModeLanguage(normalizedLanguage);

  updateHomeClearButtonLanguage(normalizedLanguage);

  updateHomeActionButtons();

  updateJourneyModeControls();

  refreshSavedLocationDisplay();

  clearHomeMessage();
}

// 136. KHỞI TẠO LINH VẬT TRANG HOME
function initializeHomeMascot() {
  const image = homeElements.mascotImage;

  if (!(image instanceof HTMLImageElement)) {
    return false;
  }

  const trigger = homeElements.mascotButton || image;

  const theme = getCurrentTheme();

  const initialized = initMascotAnimation(image, trigger, theme);

  if (!initialized) {
    return false;
  }

  homeMascotImage = image;

  registerThemeMascot(image);

  return true;
}

// 137. XỬ LÝ THAY ĐỔI CHỦ ĐỀ
function handleHomeThemeChange(detail) {
  if (!detail) {
    return;
  }

  // theme.js đã đồng bộ ảnh linh vật được đăng ký.
  if (homeElements.homePage) {
    homeElements.homePage.dataset.activeTheme = detail.theme;
  }
}

// 138. XỬ LÝ NÚT HOME
function handleHomeButtonClick(event) {
  event.preventDefault();

  if (isHomeVisible) {
    return;
  }

  showHomePage({
    source: "home-button",

    resetDraft: true,
  });
}

// 139. XỬ LÝ NÚT LƯU
function handleHomeSaveClick(event) {
  event.preventDefault();

  const wasCompleted = isHomeSetupCompleted();

  const previousProfile = getHomeProfile();

  const saved = handleSaveHome();

  if (!saved) {
    return;
  }

  if (!wasCompleted) {
    setJourneyMode(
      DEFAULT_JOURNEY_MODE,

      {
        force: true,

        preserveManual: true,

        source: "first-setup",
      },
    );

    return;
  }

  const currentProfile = getHomeProfile();

  const schoolChanged =
    JSON.stringify(previousProfile.school) !==
    JSON.stringify(currentProfile.school);

  const homeChanged =
    JSON.stringify(previousProfile.home) !==
    JSON.stringify(currentProfile.home);

  if (schoolChanged || homeChanged) {
    refreshJourneySavedLocations({
      force: true,

      source: "profile-update",
    });
  }
}

// 140. XỬ LÝ NÚT HỦY
function handleHomeCancelClick(event) {
  event.preventDefault();

  if (event.currentTarget?.id === "skip-home-settings") {
    if (isHomeSetupCompleted()) {
      return cancelHomeEditing();
    }

    return showMapPage({
      allowIncomplete: true,
      source: "skip",
    });
  }

  return cancelHomeEditing();
}

// 141. XỬ LÝ NÚT CHẾ ĐỘ
function handleJourneyModeButtonClick(event) {
  if (event.defaultPrevented || !(event.target instanceof Element)) {
    return;
  }

  const button = event.target.closest(
    "button[data-journey-mode], " + "[role='button'][data-journey-mode]",
  );

  if (!button) {
    return;
  }

  if (button.matches(":disabled, [aria-disabled='true']")) {
    return;
  }

  const mode = button.dataset.journeyMode;

  if (!isValidJourneyMode(mode)) {
    return;
  }

  event.preventDefault();

  setJourneyMode(
    mode,

    {
      source: "mode-button",

      preserveManual: true,
    },
  );
}

// 142. XỬ LÝ DANH SÁCH CHẾ ĐỘ
function handleJourneyModeSelectChange(event) {
  const mode = event.target.value;

  if (!isValidJourneyMode(mode)) {
    return;
  }

  setJourneyMode(
    mode,

    {
      source: "mode-select",

      preserveManual: true,
    },
  );
}

// 143. XỬ LÝ NÚT NHÀ VÀ TRƯỜNG
function handleSavedLocationClick(event) {
  if (event.defaultPrevented || !(event.target instanceof Element)) {
    return;
  }

  const button = event.target.closest(
    "[data-use-saved-location][data-endpoint]",
  );

  if (!button) {
    return;
  }

  if (button.matches(":disabled, [aria-disabled='true']")) {
    return;
  }

  const type = button.dataset.useSavedLocation;

  const endpoint = button.dataset.endpoint;

  if (!isValidLocationType(type) || !isValidEndpoint(endpoint)) {
    return;
  }

  event.preventDefault();

  if (type === "school") {
    useSavedSchool(endpoint);

    return;
  }

  useSavedHome(endpoint);
}

// 144. XỬ LÝ NÚT ĐẢO CHIỀU
function handleHomeSwapClick(event) {
  event.preventDefault();

  swapJourneyEndpoints({
    source: "swap",
  });
}

// 145. GẮN SỰ KIỆN Ô HÀNH TRÌNH
function bindJourneyInputEvents(signal) {
  for (const endpoint of ["start", "end"]) {
    const input = getEndpointInput(endpoint);

    if (!input) {
      continue;
    }

    input.addEventListener(
      "input",

      () => {
        handleJourneyEndpointChange(
          endpoint,

          {
            source: "input",
          },
        );
      },

      { signal },
    );
  }
}

// 146. GẮN SỰ KIỆN TRANG HOME
function bindHomeMapPicker(signal) {
  const openButton = document.getElementById("pick-home-location");
  const dialog = document.getElementById("home-location-dialog");
  const mapElement = document.getElementById("home-location-map");
  const confirmButton = document.getElementById("confirm-home-location");
  const closeButton = document.getElementById("close-home-location");
  const locateButton = document.getElementById("locate-home-button");
  const status = document.getElementById("home-location-status");
  const searchInput = document.getElementById("home-location-search-input");

  const searchButton = document.getElementById("home-location-search-button");

  if (
    !openButton ||
    !dialog ||
    !mapElement ||
    !confirmButton ||
    !closeButton ||
    !locateButton ||
    !status
  ) {
    return;
  }

  let pickerMap = null;
  let marker = null;
  let accuracyCircle = null;
  let selectedPoint = null;
  let requestId = 0;

  // Tìm và đánh dấu vị trí nhà trên bản đồ
  async function focusHomeStreet(address) {
    if (!address || !pickerMap) {
      return;
    }

    const currentRequest = ++requestId;

    locateButton.disabled = false;
    confirmButton.disabled = true;

    // Xóa vị trí cũ trước khi tìm kiếm
    marker?.remove();
    accuracyCircle?.remove();

    marker = null;
    accuracyCircle = null;
    selectedPoint = null;

    showStatus(
      "Pochi đang tìm địa chỉ nhà...",
      "Pochi is searching for your home address...",
    );

    try {
      const location = await findStreetArea(address, signal);

      if (
        currentRequest !== requestId ||
        !dialog.open ||
        !pickerMap ||
        signal.aborted
      ) {
        return;
      }

      if (
        !location ||
        !isValidCoordinates(location.latitude, location.longitude)
      ) {
        showStatus(
          "Chưa tìm thấy địa chỉ phù hợp. Hãy bổ sung tên phường, quận hoặc sử dụng GPS.",
          "Address not found. Please add the ward, district or use GPS.",
        );

        return;
      }

      const { latitude, longitude, matchType } = location;

      const isExact = matchType === "exact";
      const isEstimated = matchType === "interpolated";
      const isNearby = matchType === "nearby";

      const zoom = isExact || isEstimated ? 19 : isNearby ? 18 : 17;

      pickerMap.setView([latitude, longitude], zoom);

      // Tự động đánh dấu tọa độ tìm được
      selectPoint(latitude, longitude);

      // Tạo nhãn địa chỉ an toàn
      const label = document.createElement("div");

      const addressLabel = document.createElement("strong");

      addressLabel.textContent = location.name || location.address || address;

      const description = document.createElement("div");

      const language = getCurrentLanguage();

      if (isExact) {
        description.textContent =
          language === "en" ? "Address found" : "Địa chỉ tìm được";

        showStatus(
          "Đã tìm thấy địa chỉ. Bạn hãy kiểm tra và xác nhận vị trí nhà.",
          "Address found. Please verify and confirm your home location.",
        );
      } else if (isEstimated) {
        description.textContent =
          language === "en" ? "Estimated location" : "Vị trí nhà ước tính";

        showStatus(
          "Đã ước tính vị trí nhà. Bạn có thể nhấn vào bản đồ để điều chỉnh.",
          "Home location estimated. Tap the map to adjust the location.",
        );
      } else if (isNearby) {
        description.textContent =
          language === "en" ? "Nearby address" : "Địa chỉ lân cận";

        showStatus(
          "Đã tìm thấy địa chỉ lân cận. Hãy chọn đúng vị trí nhà trên bản đồ.",
          "Nearby address found. Please select your exact home location.",
        );
      } else {
        description.textContent =
          language === "en" ? "Street location" : "Vị trí khu vực đường";

        showStatus(
          "Chưa xác định được số nhà. Hãy chọn vị trí nhà trên bản đồ.",
          "House number unknown. Please select your home on the map.",
        );
      }

      // Định dạng nội dung nhãn địa chỉ
      label.style.fontFamily = '"Nunito", sans-serif';

      addressLabel.style.fontSize = "14px";
      addressLabel.style.fontWeight = "700";

      description.style.fontSize = "12px";
      description.style.fontWeight = "600";
      description.style.marginTop = "3px";
      description.style.color = isExact ? "#27834a" : "#b36b24";
      label.append(addressLabel, description);

      // Hiển thị tên địa chỉ cạnh ghim
      marker
        .bindTooltip(label, {
          permanent: true,
          direction: "top",
          offset: [0, -38],
          opacity: 1,
          className: "home-address-tooltip",
        })
        .openTooltip();

      // Địa chỉ lân cận hoặc khu vực đường phải được người dùng chọn lại
      if (!isExact && !isEstimated) {
        selectedPoint = null;
        confirmButton.disabled = true;
      }
    } catch (error) {
      if (currentRequest !== requestId || !dialog.open || signal.aborted) {
        return;
      }

      console.warn("PochiMap - Lỗi tìm địa chỉ:", error.message);

      showStatus(
        "Không thể tìm địa chỉ lúc này. Vui lòng thử lại hoặc sử dụng GPS.",
        "Unable to search for the address. Please try again or use GPS.",
      );
    } finally {
      if (currentRequest === requestId && dialog.open) {
        confirmButton.disabled = !selectedPoint;
      }
    }
  }

  // Hiển thị thông báo theo ngôn ngữ hiện tại
  function showStatus(vi = "", en = "") {
    status.textContent = getCurrentLanguage() === "en" ? en : vi;

    status.hidden = !status.textContent;
  }

  // Dọn dẹp khi đóng cửa sổ
  function cleanup() {
    requestId++;

    pickerMap?.remove();

    pickerMap = null;
    marker = null;
    accuracyCircle = null;
    selectedPoint = null;

    confirmButton.disabled = true;
    locateButton.disabled = false;

    showStatus();
  }

  // Đánh dấu vị trí nhà trên bản đồ
  function selectPoint(latitude, longitude, accuracy = null) {
    if (!pickerMap || !isValidCoordinates(latitude, longitude)) {
      return;
    }

    selectedPoint = {
      latitude,
      longitude,
    };

    const latlng = [latitude, longitude];

    const color =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--primary-dark")
        .trim() || "#ad4e79";

    // Xóa dấu đánh dấu và vùng định vị cũ
    marker?.remove();
    accuracyCircle?.remove();

    marker = null;
    accuracyCircle = null;

    // Tạo biểu tượng ghim hình ngôi nhà
    const homeIcon = L.divIcon({
      className: "home-picker-marker",

      html: `
        <svg
          width="38"
          height="46"
          viewBox="0 0 38 46"
          xmlns="http://www.w3.org/2000/svg"
          style="filter: drop-shadow(0 3px 3px #0003)"
        >
          <path
            d="M19 44
               C15 36 2 25 2 19
               A17 17 0 0 1 36 19
               C36 25 23 36 19 44Z"
            fill="${color}"
            stroke="white"
            stroke-width="2"
          />

          <path
            d="M9 18 L19 9 L29 18"
            fill="none"
            stroke="white"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <path
            d="M12 17 V28 H17 V22 H21 V28 H26 V17"
            fill="white"
          />
        </svg>
      `,

      iconSize: [38, 46],
      iconAnchor: [19, 44],
      tooltipAnchor: [0, 0],
    });

    // Hiển thị ghim nhà
    marker = L.marker(latlng, {
      icon: homeIcon,
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000,
    }).addTo(pickerMap);

    // Hiển thị phạm vi sai số khi dùng GPS
    if (Number.isFinite(accuracy) && accuracy > 0) {
      accuracyCircle = L.circle(latlng, {
        radius: accuracy,
        color: "#4285f4",
        fillColor: "#74b4f1",
        fillOpacity: 0.15,
        weight: 1,
        interactive: false,
      }).addTo(pickerMap);
    }

    confirmButton.disabled = false;
  }

  // Mở cửa sổ chọn vị trí nhà
  openButton.addEventListener(
    "click",
    () => {
      if (dialog.open) return;

      closeAllLocationSuggestions();

      const location = draftProfile.home || draftProfile.school;

      const center = location
        ? [location.latitude, location.longitude]
        : [10.7769, 106.7009];

      dialog.showModal();

      // Đồng bộ địa chỉ từ trang Home
      if (searchInput) {
        searchInput.value = getLocationInput("home")?.value.trim() || "";

        searchInput.placeholder =
          getCurrentLanguage() === "en"
            ? "Enter street, ward..."
            : "Nhập tên đường, phường...";
      }

      const locationLabel =
        getCurrentLanguage() === "en"
          ? "Use current location"
          : "Sử dụng vị trí hiện tại";

      locateButton.title = locationLabel;
      locateButton.setAttribute("aria-label", locationLabel);

      pickerMap = L.map(mapElement).setView(center, location ? 16 : 13);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(pickerMap);

      // Hiển thị lại vị trí nhà đã lưu
      if (draftProfile.home) {
        selectPoint(draftProfile.home.latitude, draftProfile.home.longitude);
      } else {
        // Nếu chưa xác định được nhà, thử tìm khu vực từ địa chỉ đã nhập
        const typedAddress = getLocationInput("home")?.value.trim() || "";
        if (typedAddress) {
          void focusHomeStreet(typedAddress);
        }
      }

      // Chọn hoặc điều chỉnh vị trí bằng tay
      pickerMap.on("click", (event) => {
        requestId++;
        locateButton.disabled = false;

        selectPoint(event.latlng.lat, event.latlng.lng);

        showStatus(
          "Đã chọn vị trí nhà trên bản đồ.",
          "Home location selected on the map.",
        );
      });

      requestAnimationFrame(() => {
        pickerMap?.invalidateSize();
      });
    },
    { signal },
  );

  // Sử dụng vị trí hiện tại
  locateButton.addEventListener(
    "click",
    () => {
      if (!pickerMap || !dialog.open) return;

      if (!window.isSecureContext) {
        showStatus(
          "Định vị yêu cầu kết nối HTTPS hoặc localhost.",
          "Location access requires HTTPS or localhost.",
        );

        return;
      }

      if (!navigator.geolocation) {
        showStatus(
          "Thiết bị không hỗ trợ định vị.",
          "Your device does not support geolocation.",
        );

        return;
      }

      const currentRequest = ++requestId;

      locateButton.disabled = true;
      confirmButton.disabled = true;

      showStatus(
        "Pochi đang xác định vị trí của bạn...",
        "Pochi is finding your location...",
      );

      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Bỏ qua kết quả nếu cửa sổ đã đóng hoặc người dùng đã chọn vị trí khác
          if (
            currentRequest !== requestId ||
            !dialog.open ||
            !pickerMap ||
            signal.aborted
          ) {
            return;
          }

          const { latitude, longitude, accuracy } = position.coords;

          locateButton.disabled = false;

          if (!isValidCoordinates(latitude, longitude)) {
            confirmButton.disabled = !selectedPoint;

            showStatus("Tọa độ không hợp lệ.", "Invalid coordinates.");

            return;
          }

          pickerMap.setView([latitude, longitude], 18);

          selectPoint(latitude, longitude, accuracy);

          const distance = Math.round(accuracy);

          showStatus(
            `Độ chính xác ước tính: ${distance} m. Bạn có thể điều chỉnh vị trí trên bản đồ.`,
            `Estimated accuracy: ${distance} m. You can adjust the location on the map.`,
          );
        },

        (error) => {
          if (currentRequest !== requestId || !dialog.open || signal.aborted) {
            return;
          }

          locateButton.disabled = false;
          confirmButton.disabled = !selectedPoint;

          switch (error.code) {
            case 1:
              showStatus(
                "Bạn chưa cấp quyền định vị.",
                "Location permission was denied.",
              );
              break;

            case 2:
              showStatus(
                "Không thể xác định vị trí hiện tại.",
                "Your current location is unavailable.",
              );
              break;

            case 3:
              showStatus(
                "Định vị quá thời gian. Vui lòng thử lại.",
                "Location request timed out. Please try again.",
              );
              break;

            default:
              showStatus(
                "Đã xảy ra lỗi định vị.",
                "A location error occurred.",
              );
          }
        },

        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        },
      );
    },
    { signal },
  );

  // Xác nhận và lưu vị trí nhà vào hồ sơ đang chỉnh sửa
  confirmButton.addEventListener(
    "click",
    () => {
      if (!selectedPoint) return;

      const { latitude, longitude } = selectedPoint;

      const location = {
        name: getCurrentLanguage() === "en" ? "Home location" : "Vị trí nhà",

        address: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,

        latitude,
        longitude,
      };

      // Không cho phép nhà và trường trùng nhau
      if (areSameLocations(location, draftProfile.school)) {
        showStatus(
          "Vị trí nhà và trường không nên trùng nhau.",
          "Home and school should not be the same location.",
        );

        return;
      }

      const applied = applyLocationToInput("home", location);

      if (applied) {
        dialog.close();
      }
    },
    { signal },
  );

  // Đóng cửa sổ
  closeButton.addEventListener("click", () => dialog.close(), { signal });

  dialog.addEventListener("close", cleanup, { signal });

  signal.addEventListener(
    "abort",
    () => {
      if (dialog.open) {
        dialog.close();
      }

      cleanup();
    },
    { once: true },
  );
  // Tìm khu vực trực tiếp trong bản đồ
  async function searchHomeArea() {
    const address = searchInput?.value.trim();

    if (!address || address.length < 2) {
      showStatus(
        "Bạn hãy nhập tên đường và phường nhé!",
        "Please enter a street and ward!",
      );

      searchInput?.focus();
      return;
    }

    if (searchButton) {
      searchButton.disabled = true;
    }

    try {
      await focusHomeStreet(address);
    } finally {
      if (searchButton) {
        searchButton.disabled = false;
      }
    }
  }

  // Tìm kiếm khi nhấn nút Tìm
  searchButton?.addEventListener("click", searchHomeArea, { signal });

  // Tìm kiếm khi nhấn Enter
  searchInput?.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();

        if (!searchButton?.disabled) {
          void searchHomeArea();
        }
      }
    },
    { signal },
  );
}

function bindHomeEvents(options = {}) {
  if (homeEventController) {
    homeEventController.abort();
  }

  homeEventController = new AbortController();

  const signal = homeEventController.signal;

  bindHomeMapPicker(signal);

  bindLocationInputEvents(
    "school",

    signal,
  );

  bindLocationInputEvents(
    "home",

    signal,
  );

  homeElements.homeButton?.addEventListener(
    "click",

    handleHomeButtonClick,

    { signal },
  );

  homeElements.saveButton?.addEventListener(
    "click",

    handleHomeSaveClick,

    { signal },
  );

  homeElements.homeForm?.addEventListener(
    "submit",

    handleHomeSaveClick,

    { signal },
  );

  homeElements.cancelButton?.addEventListener(
    "click",

    handleHomeCancelClick,

    { signal },
  );

  homeElements.journeyModeSelect?.addEventListener(
    "change",

    handleJourneyModeSelectChange,

    { signal },
  );

  document.addEventListener(
    "click",

    handleJourneyModeButtonClick,

    { signal },
  );

  document.addEventListener(
    "click",

    handleSavedLocationClick,

    { signal },
  );

  document.addEventListener(
    "pointerdown",

    handleOutsideSuggestionClick,

    { signal },
  );

  // main.js sẽ quản lý tọa độ và sự kiện đảo chiều thực tế.
  if (options.bindSwap === true) {
    homeElements.swapButton?.addEventListener(
      "click",

      handleHomeSwapClick,

      { signal },
    );
  }

  // Cho phép main.js tự điều phối sự kiện thay đổi địa chỉ.
  if (options.bindJourneyInputs === true) {
    bindJourneyInputEvents(signal);
  }

  window.addEventListener(
    "storage",

    handleHomeStorageChange,

    { signal },
  );

  if (unsubscribeTheme) {
    unsubscribeTheme();
  }

  unsubscribeTheme = subscribeThemeChange(handleHomeThemeChange);
}

// 147. KIỂM TRA BẢN NHÁP THAY ĐỔI
export function hasUnsavedHomeChanges() {
  const schoolChanged =
    JSON.stringify(draftProfile.school) !== JSON.stringify(homeProfile.school);

  const homeChanged =
    JSON.stringify(draftProfile.home) !== JSON.stringify(homeProfile.home);

  const schoolInput = getLocationInput("school");

  const homeInput = getLocationInput("home");

  const schoolTextChanged =
    schoolInput && schoolInput.value !== getLocationLabel(draftProfile.school);

  const homeTextChanged =
    homeInput && homeInput.value !== getLocationLabel(draftProfile.home);

  return Boolean(
    schoolChanged || homeChanged || schoolTextChanged || homeTextChanged,
  );
}

// 148. ÁP DỤNG HỒ SƠ BÊN NGOÀI
function applyExternalHomeProfile(profile, options = {}) {
  if (
    !profile ||
    typeof profile !== "object" ||
    profile.version !== HOME_STORAGE_VERSION
  ) {
    return {
      success: false,

      reason: "invalid-profile",
    };
  }

  const nextProfile = normalizeProfile(profile);

  const validation = validateProfile(
    nextProfile,

    {
      requireSchool: false,
    },
  );

  if (!validation.valid) {
    return {
      success: false,

      ...validation,
    };
  }

  // Không ghi đè bản nháp khi người dùng đang chỉnh sửa.
  if (isHomeVisible && hasUnsavedHomeChanges() && options.force !== true) {
    return {
      success: false,

      reason: "unsaved-changes",
    };
  }

  const wasCompleted = isHomeSetupCompleted();

  const result = commitHomeProfile(
    nextProfile,

    {
      requireSchool: false,

      preserveTimestamp: true,

      save: options.save !== false,

      notify: options.notify !== false,

      source: options.source || "external",
    },
  );

  if (!result.success) {
    return result;
  }

  if (!isInitialized) {
    return result;
  }

  syncHomeDraftInputs();

  refreshSavedLocationDisplay();

  updateHomeActionButtons();

  if (!isHomeSetupCompleted()) {
    refreshJourneySavedLocations({
      save: false,

      force: true,

      source: options.source || "external",
    });

    showHomePage({
      force: true,

      source: options.source || "external",
    });

    return result;
  }

  if (!wasCompleted) {
    setJourneyMode(
      getJourneyMode(),

      {
        force: true,

        save: false,

        preserveManual: true,

        source: options.source || "external",
      },
    );
  } else {
    refreshJourneySavedLocations({
      force: true,

      save: false,

      source: options.source || "external",
    });
  }

  updateJourneyModeControls();

  return result;
}

// 149. ĐỒNG BỘ GIỮA CÁC TAB
function handleHomeStorageChange(event) {
  try {
    if (event.storageArea !== localStorage) {
      return;
    }
  } catch {
    return;
  }

  if (event.key !== HOME_STORAGE_KEY && event.key !== null) {
    return;
  }

  let profile;

  try {
    profile =
      event.key === null || event.newValue === null
        ? readStoredProfile()
        : JSON.parse(event.newValue);
  } catch {
    return;
  }

  if (JSON.stringify(profile) === JSON.stringify(homeProfile)) {
    return;
  }

  applyExternalHomeProfile(
    profile,

    {
      save: false,

      source: "storage",
    },
  );
}

// 150. LẤY DỮ LIỆU ĐỒNG BỘ
export function getHomePreferences() {
  return {
    homeProfile: getHomeProfile(),

    ...getThemePreferences(),

    language: getCurrentLanguage(),
  };
}

// 151. ÁP DỤNG HỒ SƠ TÀI KHOẢN
export function applyAccountHomeProfile(profile, options = {}) {
  return applyExternalHomeProfile(
    profile,

    {
      ...options,

      save: true,

      source: "account",
    },
  );
}

// 152. SO SÁNH THỜI GIAN CẬP NHẬT
export function compareHomeProfileVersions(accountProfile) {
  const localTimestamp = homeProfile.updatedAt || 0;

  const accountTimestamp = Number.isFinite(accountProfile?.updatedAt)
    ? accountProfile.updatedAt
    : 0;

  if (accountTimestamp > localTimestamp) {
    return "account-newer";
  }

  if (accountTimestamp < localTimestamp) {
    return "local-newer";
  }

  return "same-version";
}

// 153. KHỞI TẠO TRANG HOME
export function initHome(options = {}) {
  if (isInitialized) {
    return {
      success: true,

      profile: getHomeProfile(),
    };
  }

  homeElements = collectHomeElements();

  const validation = validateHomeElements();

  if (!validation.valid) {
    return {
      success: false,

      missingElements: validation.missingElements,
    };
  }

  // Đọc lại dữ liệu mới nhất trước khi khởi tạo giao diện.
  homeProfile = readStoredProfile();

  draftProfile = cloneProfile(homeProfile);

  syncHomeDraftInputs();

  initializeHomeMascot();

  bindHomeEvents(options);

  isInitialized = true;

  refreshHomeLanguage();

  refreshSavedLocationDisplay();

  initializeHomeView(options);

  return {
    success: true,

    profile: getHomeProfile(),

    journeyMode: getJourneyMode(),

    isHomeVisible,
  };
}

// 154. LÀM MỚI GIAO DIỆN HOME
export function refreshHome() {
  if (!isInitialized) {
    return false;
  }

  refreshHomeLanguage();

  refreshSavedLocationDisplay();

  updateHomeVisibility();

  updateHomeActionButtons();

  updateJourneyModeControls();

  updateEndpointLocationControls();

  return true;
}

// 155. KIỂM TRA ĐÃ KHỞI TẠO
export function isHomeInitialized() {
  return isInitialized;
}

// 156. THỐNG KÊ TRẠNG THÁI HOME
export function getHomeStats() {
  return {
    initialized: isInitialized,

    isHomeVisible,

    setupCompleted: isHomeSetupCompleted(),

    hasSchool: hasSavedSchool(),

    hasHome: hasSavedHome(),

    journeyMode: getJourneyMode(),

    theme: getCurrentTheme(),

    language: getCurrentLanguage(),

    hasUnsavedChanges: hasUnsavedHomeChanges(),

    updatedAt: homeProfile.updatedAt,

    suggestions: getHomeSuggestionStats(),
  };
}

// HỦY SỰ KIỆN TRANG HOME
export function destroyHome() {
  closeAllLocationSuggestions();

  if (homeEventController) {
    homeEventController.abort();

    homeEventController = null;
  }

  if (unsubscribeTheme) {
    unsubscribeTheme();

    unsubscribeTheme = null;
  }

  if (homeMascotImage) {
    destroyMascotAnimation(homeMascotImage);

    homeMascotImage = null;
  }

  homeElements = {};

  isInitialized = false;

  isHomeVisible = false;
}
