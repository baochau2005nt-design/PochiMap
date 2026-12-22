import {
  getMascotImage,
  getMascotName,
  setMascotTheme,
  syncMascotTheme,
} from "./mascotAnimation.js";

const DEFAULT_THEME = "pink";
const THEME_STORAGE_KEY = "pochiTheme";
const THEME_CHANGE_EVENT = "pochimap:themechange";

const themes = {
  pink: {
    id: "pink",
    character: "pochi",
    nameVi: "Hồng phấn",
    nameEn: "Pastel Pink",
    background: "#fff5f8",
    primary: "#d77fa5",
    routeColor: "#e879a5",
    stopColor: "#df8eaf",
  },

  green: {
    id: "green",
    character: "zoro",
    nameVi: "Xanh lá",
    nameEn: "Pastel Green",
    background: "#f1fbf5",
    primary: "#479b70",
    routeColor: "#479b70",
    stopColor: "#39845a",
  },

  blue: {
    id: "blue",
    character: "gojo",
    nameVi: "Xanh dương",
    nameEn: "Pastel Blue",
    background: "#f0f8ff",
    primary: "#518ed1",
    routeColor: "#518ed1",
    stopColor: "#447bb8",
  },

  yellow: {
    id: "yellow",
    character: "sailor-moon",
    nameVi: "Vàng pastel",
    nameEn: "Pastel Yellow",
    background: "#fffaf0",
    primary: "#d6a53b",
    routeColor: "#d6a53b",
    stopColor: "#bc8b26",
  },
};

let currentTheme = DEFAULT_THEME;
let isInitialized = false;
let themeEventController = null;

const registeredMascots = new Set();

const themeButtonSelector = [
  "button[data-theme]",
  "button[data-theme-option]",
  "button[data-theme-value]",
  ".theme-option[data-theme]",
].join(", ");

const mascotSelector = '#mascot-selector input[name="mascot"]';

const colorSelector = '#theme-selector input[name="theme"]';

// CẤU HÌNH VÀ LƯU CHỦ ĐỀ
export function isValidTheme(theme) {
  return typeof theme === "string" && Object.hasOwn(themes, theme);
}

function normalizeTheme(theme) {
  return isValidTheme(theme) ? theme : DEFAULT_THEME;
}

function getCurrentLanguage() {
  return document.documentElement.lang === "en" ? "en" : "vi";
}

export function getCurrentTheme() {
  return currentTheme;
}

export function getThemeConfig(theme = currentTheme) {
  const config = themes[normalizeTheme(theme)];

  return {
    ...config,
    mascotName: getMascotName(config.id),
    mascotImage: getMascotImage(config.id),
  };
}

export function getAvailableThemes() {
  return Object.keys(themes).map((theme) => getThemeConfig(theme));
}

export function getThemeName(
  theme = currentTheme,
  language = getCurrentLanguage(),
) {
  const config = themes[normalizeTheme(theme)];

  return language === "en" ? config.nameEn : config.nameVi;
}

export function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);

    return isValidTheme(saved) ? saved : null;
  } catch {
    return null;
  }
}

function saveTheme(theme) {
  if (!isValidTheme(theme)) return false;

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch (error) {
    console.warn("PochiMap - Không thể lưu chủ đề:", error.message);

    return false;
  }
}

function removeSavedTheme() {
  try {
    localStorage.removeItem(THEME_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

function resolveInitialTheme() {
  return (
    getSavedTheme() || normalizeTheme(document.documentElement.dataset.theme)
  );
}

// ĐỒNG BỘ ẢNH LINH VẬT
export function registerThemeMascot(image) {
  if (!(image instanceof HTMLImageElement)) {
    return false;
  }

  registeredMascots.add(image);

  setMascotTheme(image, currentTheme);

  return true;
}

export function registerThemeMascots(images) {
  if (!images || typeof images[Symbol.iterator] !== "function") {
    return 0;
  }

  let count = 0;

  for (const image of images) {
    if (registerThemeMascot(image)) {
      count++;
    }
  }

  return count;
}

export function unregisterThemeMascot(image) {
  return registeredMascots.delete(image);
}

function registerDefaultMascots() {
  registerThemeMascots(
    document.querySelectorAll(
      '#header-mascot, #home-mascot, #loading-screen .loading-mascot, img[data-theme-mascot="true"]',
    ),
  );
}

function cleanupRegisteredMascots() {
  for (const image of registeredMascots) {
    if (!image.isConnected) {
      registeredMascots.delete(image);
    }
  }
}

// CẬP NHẬT GIAO DIỆN
function updateThemeInformation(theme, language = getCurrentLanguage()) {
  const config = getThemeConfig(theme);

  const themeNames = document.querySelectorAll("[data-current-theme-name]");

  for (const element of themeNames) {
    element.textContent = getThemeName(theme, language);
  }

  const mascotNames = document.querySelectorAll("[data-current-mascot-name]");

  for (const element of mascotNames) {
    element.textContent = config.mascotName;
  }
}

function updateThemeAppearance(theme) {
  document.documentElement.dataset.theme = theme;

  // Cập nhật favicon
  let favicon = document.getElementById("website-favicon");

  if (!(favicon instanceof HTMLLinkElement)) {
    favicon = document.querySelector('link[rel="icon"]');
  }

  if (!favicon) {
    favicon = document.createElement("link");
    favicon.id = "website-favicon";
    favicon.rel = "icon";

    document.head.appendChild(favicon);
  }

  favicon.type = "image/webp";
  favicon.href = getMascotImage(theme);

  // Cập nhật màu trình duyệt
  let meta = document.querySelector('meta[name="theme-color"]');

  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";

    document.head.appendChild(meta);
  }

  meta.content = themes[theme].background;

  // Đồng bộ ảnh và thông tin mascot
  cleanupRegisteredMascots();

  syncMascotTheme(registeredMascots, theme);

  updateThemeInformation(theme);
}

// ĐỒNG BỘ THẺ MASCOT VÀ CHỦ ĐỀ
function getButtonTheme(button) {
  return (
    button.dataset.themeOption ||
    button.dataset.themeValue ||
    button.dataset.theme ||
    null
  );
}

function getThemeButtons() {
  return Array.from(document.querySelectorAll(themeButtonSelector)).filter(
    (button) => isValidTheme(getButtonTheme(button)),
  );
}

function updateThemeButtons(theme = currentTheme) {
  // Hỗ trợ các nút chủ đề hiện có
  for (const button of getThemeButtons()) {
    const selected = getButtonTheme(button) === theme;

    button.classList.toggle("active", selected);

    button.classList.toggle("is-selected", selected);

    button.setAttribute("aria-pressed", String(selected));
  }

  // Đồng bộ bốn thẻ mascot
  const mascotInputs = document.querySelectorAll(mascotSelector);

  for (const input of mascotInputs) {
    const selected = input.value === themes[theme].character;

    input.checked = selected;

    const card = input.closest(".mascot-option");

    card?.classList.toggle("active", selected);

    card?.classList.toggle("is-selected", selected);
  }

  // Tạm thời giữ đồng bộ các ô màu cũ để tương thích với home.js hiện tại
  const colorInputs = document.querySelectorAll(colorSelector);

  for (const input of colorInputs) {
    input.checked = input.value === theme;

    input
      .closest(".theme-option")
      ?.classList.toggle("is-selected", input.checked);
  }
}

function updateThemeButtonLanguage(language = getCurrentLanguage()) {
  for (const button of getThemeButtons()) {
    const theme = getButtonTheme(button);

    const config = getThemeConfig(theme);

    const themeName = getThemeName(theme, language);

    button.setAttribute(
      "aria-label",
      language === "en"
        ? `Choose ${config.mascotName} - ${themeName}`
        : `Chọn ${config.mascotName} - ${themeName}`,
    );

    const name = button.querySelector("[data-theme-name]");

    if (name) {
      name.textContent = themeName;
    }
  }
}

export function refreshThemeLanguage(language = getCurrentLanguage()) {
  const lang = language === "en" ? "en" : "vi";

  updateThemeInformation(currentTheme, lang);

  updateThemeButtonLanguage(lang);
}

// THAY ĐỔI CHỦ ĐỀ
function dispatchThemeChange(previousTheme, theme, source = "user") {
  document.dispatchEvent(
    new CustomEvent(THEME_CHANGE_EVENT, {
      detail: {
        previousTheme,
        theme,
        source,
        config: getThemeConfig(theme),
        changed: previousTheme !== theme,
      },
    }),
  );
}

export function subscribeThemeChange(callback) {
  if (typeof callback !== "function") {
    return () => {};
  }

  const handler = (event) => {
    callback(event.detail);
  };

  document.addEventListener(THEME_CHANGE_EVENT, handler);

  return () => {
    document.removeEventListener(THEME_CHANGE_EVENT, handler);
  };
}

export function setTheme(theme, options = {}) {
  if (!isValidTheme(theme)) {
    return false;
  }

  const previousTheme = currentTheme;

  const shouldSave = options.save !== false;

  if (previousTheme === theme && options.force !== true) {
    updateThemeButtons(theme);

    if (shouldSave) {
      saveTheme(theme);
    }

    return true;
  }

  currentTheme = theme;

  updateThemeAppearance(theme);

  updateThemeButtons(theme);

  if (shouldSave) {
    saveTheme(theme);
  }

  if (options.notify !== false) {
    dispatchThemeChange(previousTheme, theme, options.source || "user");
  }

  return true;
}

export function resetTheme(options = {}) {
  removeSavedTheme();

  return setTheme(DEFAULT_THEME, {
    ...options,
    save: false,
    force: true,
    source: "reset",
  });
}

// CHỌN MASCOT TỰ ĐỘNG ĐỔI MÀU
function handleMascotChange(event) {
  const input = event.target;

  if (!(input instanceof HTMLInputElement)) {
    return;
  }

  if (!input.matches(mascotSelector) || !input.checked) {
    return;
  }

  const theme = Object.keys(themes).find(
    (key) => themes[key].character === input.value,
  );

  if (theme) {
    setTheme(theme, {
      source: "user",
    });
  }
}

// Hỗ trợ các nút chủ đề cũ
function handleThemeButtonClick(event) {
  if (event.defaultPrevented || !(event.target instanceof Element)) {
    return;
  }

  const button = event.target.closest(themeButtonSelector);

  if (!button || button.matches(":disabled, [aria-disabled='true']")) {
    return;
  }

  const theme = getButtonTheme(button);

  if (!isValidTheme(theme)) {
    return;
  }

  event.preventDefault();

  setTheme(theme, {
    source: "user",
  });
}

// ĐỒNG BỘ GIỮA CÁC TAB
function handleThemeStorageChange(event) {
  try {
    if (event.storageArea !== localStorage) {
      return;
    }
  } catch {
    return;
  }

  if (event.key !== THEME_STORAGE_KEY && event.key !== null) {
    return;
  }

  const theme = normalizeTheme(
    event.key === null ? getSavedTheme() : event.newValue,
  );

  if (theme !== currentTheme) {
    setTheme(theme, {
      save: false,
      source: "storage",
    });
  }
}

// GẮN SỰ KIỆN
function bindThemeEvents() {
  themeEventController?.abort();

  themeEventController = new AbortController();

  const signal = themeEventController.signal;

  document.addEventListener("change", handleMascotChange, {
    signal,
    capture: true,
  });

  document.addEventListener("click", handleThemeButtonClick, { signal });

  window.addEventListener("storage", handleThemeStorageChange, { signal });
}

// KHỞI TẠO CHỦ ĐỀ
export function initTheme(options = {}) {
  if (isInitialized) {
    return getThemeConfig();
  }

  const initialTheme = isValidTheme(options.theme)
    ? options.theme
    : resolveInitialTheme();

  currentTheme = initialTheme;

  registerDefaultMascots();

  setTheme(initialTheme, {
    save: options.save === true,
    notify: false,
    force: true,
    source: "initialization",
  });

  refreshThemeLanguage();

  bindThemeEvents();

  isInitialized = true;

  if (options.notify === true) {
    dispatchThemeChange(initialTheme, initialTheme, "initialization");
  }

  return getThemeConfig();
}

export function refreshThemeAppearance() {
  registerDefaultMascots();

  updateThemeAppearance(currentTheme);

  updateThemeButtons(currentTheme);

  refreshThemeLanguage();

  return getThemeConfig();
}

// ĐỒNG BỘ TÀI KHOẢN
export function applyAccountTheme(theme) {
  return setTheme(theme, {
    source: "account",
  });
}

export function getThemePreferences() {
  return {
    theme: currentTheme,
  };
}

// MÀU TUYẾN ĐƯỜNG VÀ ĐIỂM DỪNG
export function getThemeRouteColor(theme = currentTheme) {
  return themes[normalizeTheme(theme)].routeColor;
}

export function getThemeStopColor(theme = currentTheme) {
  return themes[normalizeTheme(theme)].stopColor;
}

export function getThemePrimaryColor(theme = currentTheme) {
  return themes[normalizeTheme(theme)].primary;
}

// KIỂM TRA TRẠNG THÁI
export function isThemeInitialized() {
  return isInitialized;
}

export function getThemeStats() {
  cleanupRegisteredMascots();

  const config = getThemeConfig();

  return {
    initialized: isInitialized,
    currentTheme,
    savedTheme: getSavedTheme(),
    character: config.character,
    mascotName: config.mascotName,
    availableThemes: Object.keys(themes).length,
    registeredMascots: registeredMascots.size,
    themeButtons: getThemeButtons().length,
    language: getCurrentLanguage(),
    routeColor: config.routeColor,
    stopColor: config.stopColor,
  };
}

// HỦY QUẢN LÝ CHỦ ĐỀ
export function destroyTheme() {
  themeEventController?.abort();

  themeEventController = null;

  registeredMascots.clear();

  isInitialized = false;
}
