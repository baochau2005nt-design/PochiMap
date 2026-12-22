import L from "leaflet";
import "leaflet-rotate";
import "leaflet/dist/leaflet.css";
import "../styles/map.css";

// 1. Cấu hình chung
const ASSET_URL = `${import.meta.env.BASE_URL}assets/`;

const DEFAULT_CENTER = [10.8231, 106.6297];
const DEFAULT_ZOOM = 12;
const LOCATION_ZOOM = 18;

function getLanguage() {
  return document.documentElement.lang === "en" ? "en" : "vi";
}

function translate(vi, en) {
  return getLanguage() === "vi" ? vi : en;
}

// Kiểm tra tọa độ hợp lệ
function getValidCoordinates(latitude, longitude) {
  if (
    latitude == null ||
    longitude == null ||
    latitude === "" ||
    longitude === ""
  ) {
    return null;
  }

  const lat = Number(latitude);
  const lon = Number(longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  ) {
    return null;
  }

  return [lat, lon];
}

// 2. Khởi tạo bản đồ
const map = L.map("map", {
  minZoom: 5,
  maxZoom: 19,

  zoomSnap: 1,
  zoomDelta: 1,

  zoomAnimation: false,
  fadeAnimation: false,
  markerZoomAnimation: false,

  wheelDebounceTime: 150,
  wheelPxPerZoomLevel: 120,

  touchZoom: true,
  bounceAtZoomLimits: false,

  trackResize: false,

  // Hỗ trợ xoay bản đồ
  rotate: true,
  bearing: 0,

  // Sử dụng la bàn riêng của PochiMap
  rotateControl: false,

  // Không xoay bản đồ ngoài ý muốn
  touchRotate: false,
  shiftKeyRotate: false,
}).setView(DEFAULT_CENTER, DEFAULT_ZOOM);

// 3. Dữ liệu OpenStreetMap
const tileLayer = L.tileLayer(
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',

    minZoom: 5,
    maxZoom: 19,
    maxNativeZoom: 19,

    tileSize: 256,
    detectRetina: false,

    keepBuffer: 3,
    updateWhenIdle: true,
    updateWhenZooming: false,
    updateInterval: 300,
  },
);

let failedTiles = 0;

tileLayer.on("loading", () => {
  failedTiles = 0;
});

tileLayer.on("tileerror", () => {
  failedTiles++;
});

tileLayer.on("load", () => {
  if (failedTiles > 0) {
    console.warn(`PochiMap - Có ${failedTiles} ô ảnh tải thất bại.`);
  }
});

tileLayer.addTo(map);

// 4. Cập nhật kích thước bản đồ
const mapElement = map.getContainer();

let previousWidth = 0;
let previousHeight = 0;

let resizeTimer = null;
let forceResize = false;

export function updateMapSize(force = false) {
  if (force === true) {
    forceResize = true;
  }

  clearTimeout(resizeTimer);

  resizeTimer = setTimeout(() => {
    const width = mapElement.clientWidth;
    const height = mapElement.clientHeight;

    if (width <= 0 || height <= 0) {
      previousWidth = 0;
      previousHeight = 0;
      return;
    }

    if (!forceResize && width === previousWidth && height === previousHeight) {
      return;
    }

    previousWidth = width;
    previousHeight = height;
    forceResize = false;

    map.invalidateSize({
      animate: false,
      pan: true,
      debounceMoveend: true,
    });
  }, 150);
}

let resizeObserver = null;

if ("ResizeObserver" in window) {
  resizeObserver = new ResizeObserver(() => {
    updateMapSize();
  });

  resizeObserver.observe(mapElement);
} else {
  window.addEventListener("resize", updateMapSize);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updateMapSize(true);
  }
});

updateMapSize(true);

// 5. Biểu tượng điểm xuất phát và điểm đến
const endpointIcons = {
  start: L.icon({
    iconUrl: `${ASSET_URL}icons/markers/start.webp`,

    className: "pochi-start-marker",

    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -36],
  }),

  destination: L.icon({
    iconUrl: `${ASSET_URL}icons/markers/destination.webp`,

    className: "pochi-destination-marker",

    iconSize: [36, 44],
    iconAnchor: [18, 44],
    popupAnchor: [0, -40],
  }),
};

export function getEndpointIcon(type) {
  return type === "start" ? endpointIcons.start : endpointIcons.destination;
}

// 6. Biểu tượng điểm dừng
export function createStopIcon(index) {
  const stopNumber = Math.max(1, Math.floor(Number(index) || 1));

  const content = document.createElement("div");
  content.className = "pochi-stop-marker-inner";

  const image = document.createElement("img");

  image.className = "pochi-stop-marker-image";
  image.src = `${ASSET_URL}icons/markers/stop.webp`;
  image.alt = "";
  image.draggable = false;

  const number = document.createElement("span");

  number.className = "pochi-stop-marker-number";
  number.textContent = String(stopNumber);

  content.append(image, number);

  return L.divIcon({
    className: "pochi-stop-marker",
    html: content,

    iconSize: [38, 46],
    iconAnchor: [19, 46],
    popupAnchor: [0, -42],
  });
}

// 7. Nội dung popup
function createPlacePopup(name, label, address = "") {
  const content = document.createElement("div");
  content.className = "pochi-marker-popup";

  const title = document.createElement("strong");
  title.className = "pochi-marker-popup-name";
  title.textContent = name;

  const description = document.createElement("span");
  description.className = "pochi-marker-popup-label";
  description.textContent = label;

  content.append(title, document.createElement("br"), description);

  if (address && address !== name) {
    const addressElement = document.createElement("span");

    addressElement.className = "pochi-marker-popup-address";
    addressElement.textContent = address;

    content.append(document.createElement("br"), addressElement);
  }

  return content;
}

// 8. Quản lý các điểm dừng đã chọn
const selectedPlaceMarkers = L.layerGroup().addTo(map);

let currentSelectedPlaces = [];

export function displaySelectedPlaces(places) {
  selectedPlaceMarkers.clearLayers();

  currentSelectedPlaces = Array.isArray(places) ? [...places] : [];

  currentSelectedPlaces.forEach((place, index) => {
    if (!place) {
      return;
    }

    const coordinates = getValidCoordinates(place.latitude, place.longitude);

    if (!coordinates) {
      return;
    }

    const stopNumber = index + 1;

    const marker = L.marker(coordinates, {
      icon: createStopIcon(stopNumber),

      zIndexOffset: 100,

      title: place.name || translate("Điểm dừng", "Stop"),
    });

    marker.bindPopup(() => {
      return createPlacePopup(
        place.name || translate("Địa điểm", "Place"),

        translate(`Điểm dừng ${stopNumber}`, `Stop ${stopNumber}`),

        place.address || "",
      );
    });

    selectedPlaceMarkers.addLayer(marker);
  });
}

export function clearSelectedPlaces() {
  selectedPlaceMarkers.clearLayers();
  currentSelectedPlaces = [];
}

export function refreshSelectedPlaces() {
  displaySelectedPlaces(currentSelectedPlaces);
}

// 9. Hiển thị vị trí địa điểm trên bản đồ
export function focusMapLocation(latitude, longitude, zoom = 17) {
  const coordinates = getValidCoordinates(latitude, longitude);

  if (!coordinates) {
    return false;
  }

  const requestedZoom = Number(zoom);

  const safeZoom = Number.isFinite(requestedZoom)
    ? Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), requestedZoom))
    : 17;

  updateMapSize(true);

  map.setView(coordinates, safeZoom, {
    animate: false,
  });

  return true;
}

// 10. La bàn và hướng xoay bản đồ PochiMap
let navigationRotationActive = false;
let followHeading = false;

let gpsHeading = null;
let compassHeading = null;
let currentBearing = 0;

let lastGPSHeadingTime = 0;
let compassElement = null;

let orientationListenerAdded = false;
let permissionPending = false;

// Chuẩn hóa góc về khoảng 0 - 360 độ
function normalizeHeading(heading) {
  return ((heading % 360) + 360) % 360;
}

// Cập nhật giao diện la bàn
function refreshCompassControl() {
  if (!compassElement) {
    return;
  }

  const arrow = compassElement.querySelector(".compass-arrow");

  if (arrow) {
    arrow.style.transform = `rotate(${currentBearing}deg)`;
  }

  compassElement.classList.toggle("is-following", followHeading);

  compassElement.setAttribute("aria-pressed", String(followHeading));

  const label = followHeading
    ? translate("Chuyển về hướng Bắc", "Switch to north-up")
    : translate("Xoay theo hướng di chuyển", "Follow travel direction");

  compassElement.title = label;
  compassElement.setAttribute("aria-label", label);
}

// Xoay bản đồ theo góc xác định
function applyMapBearing(bearing, immediate = false) {
  if (!Number.isFinite(bearing)) {
    return false;
  }

  if (typeof map.setBearing !== "function") {
    return false;
  }

  const target = normalizeHeading(bearing);

  // Tìm góc xoay ngắn nhất để tránh quay vòng 360 độ
  const difference = ((target - currentBearing + 540) % 360) - 180;

  // Bỏ qua những thay đổi quá nhỏ
  if (!immediate && Math.abs(difference) < 3) {
    return false;
  }

  currentBearing = normalizeHeading(
    immediate ? target : currentBearing + difference * 0.35,
  );

  map.setBearing(currentBearing);

  refreshCompassControl();

  return true;
}

// Ưu tiên hướng GPS, sau đó đến cảm biến la bàn
function refreshMapBearing() {
  if (!navigationRotationActive || !followHeading) {
    return;
  }

  const hasRecentGPSHeading =
    Number.isFinite(gpsHeading) && Date.now() - lastGPSHeadingTime <= 5000;

  const heading = hasRecentGPSHeading ? gpsHeading : compassHeading;

  if (Number.isFinite(heading)) {
    applyMapBearing(-heading);
  }
}

// Nhận hướng di chuyển từ GPS
export function updateMapHeading(heading, speed = null, accuracy = null) {
  if (
    Number.isFinite(heading) &&
    Number.isFinite(speed) &&
    speed >= 0.8 &&
    (!Number.isFinite(accuracy) || accuracy <= 50)
  ) {
    gpsHeading = normalizeHeading(heading);
    lastGPSHeadingTime = Date.now();
  } else {
    gpsHeading = null;
    lastGPSHeadingTime = 0;
  }

  refreshMapBearing();
}

// Nhận hướng từ cảm biến điện thoại
function handleDeviceOrientation(event) {
  let heading = null;

  if (Number.isFinite(event.webkitCompassHeading)) {
    heading = event.webkitCompassHeading;
  } else if (event.absolute && Number.isFinite(event.alpha)) {
    heading = 360 - event.alpha;
  }

  if (!Number.isFinite(heading)) {
    return;
  }

  compassHeading = normalizeHeading(heading);

  refreshMapBearing();
}

// Kích hoạt cảm biến la bàn
async function activateCompassSensor() {
  if (orientationListenerAdded) {
    return true;
  }

  if (permissionPending || !("DeviceOrientationEvent" in window)) {
    return false;
  }

  permissionPending = true;

  try {
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      const permission = await DeviceOrientationEvent.requestPermission();

      if (permission !== "granted") {
        return false;
      }
    }

    window.addEventListener("deviceorientation", handleDeviceOrientation);

    window.addEventListener(
      "deviceorientationabsolute",
      handleDeviceOrientation,
    );

    orientationListenerAdded = true;

    return true;
  } catch (error) {
    console.warn("PochiMap - Compass:", error);

    return false;
  } finally {
    permissionPending = false;
  }
}

// Ngừng theo dõi cảm biến la bàn
function deactivateCompassSensor() {
  window.removeEventListener("deviceorientation", handleDeviceOrientation);

  window.removeEventListener(
    "deviceorientationabsolute",
    handleDeviceOrientation,
  );

  orientationListenerAdded = false;
  compassHeading = null;
}

// Đưa bản đồ về hướng Bắc
export function resetMapBearing() {
  followHeading = false;

  applyMapBearing(0, true);

  refreshCompassControl();
}

// Bật hoặc tắt xoay bản đồ trong quá trình dẫn đường
export function setNavigationRotation(active) {
  navigationRotationActive = Boolean(active);

  gpsHeading = null;
  lastGPSHeadingTime = 0;

  if (navigationRotationActive) {
    followHeading = true;

    activateCompassSensor();

    refreshMapBearing();
  } else {
    deactivateCompassSensor();

    resetMapBearing();
  }

  refreshCompassControl();
}

// Chuyển đổi chế độ xoay bằng nút la bàn
async function toggleCompassMode() {
  if (!navigationRotationActive) {
    resetMapBearing();
    return;
  }

  if (followHeading) {
    resetMapBearing();
  } else {
    followHeading = true;

    await activateCompassSensor();

    refreshMapBearing();
  }

  refreshCompassControl();
}

// Tạo nút la bàn trên bản đồ
const CompassControl = L.Control.extend({
  onAdd() {
    const compass = L.DomUtil.create("div", "compass-control");

    compass.innerHTML = `
      <div class="compass-arrow">▲</div>
      <div class="compass-label">N</div>
    `;

    compass.setAttribute("role", "button");
    compass.setAttribute("tabindex", "0");

    compassElement = compass;

    L.DomEvent.disableClickPropagation(compass);
    L.DomEvent.disableScrollPropagation(compass);

    compass.addEventListener("click", toggleCompassMode);

    compass.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();

        toggleCompassMode();
      }
    });

    refreshCompassControl();

    return compass;
  },

  onRemove() {
    deactivateCompassSensor();

    compassElement = null;
  },
});

map.addControl(
  new CompassControl({
    position: "topright",
  }),
);

// 11. Định vị người dùng
const myLocationButton = document.getElementById("my-location-button");

let userMarker = null;
let currentUserLocation = null;
let locationPending = false;

// Ảnh định vị tương ứng với từng chủ đề
const locationMascots = {
  pink: "pochi.webp",
  green: "zoro.webp",
  blue: "gojo.webp",
  yellow: "sailor-moon.webp",
};

// Tạo biểu tượng định vị theo mascot hiện tại
function createUserLocationIcon() {
  const theme = document.documentElement.dataset.theme;

  const mascot = locationMascots[theme] || locationMascots.pink;

  return L.icon({
    iconUrl: `${ASSET_URL}characters/${mascot}`,

    iconSize: [50, 60],
    iconAnchor: [25, 60],
    popupAnchor: [0, -55],
  });
}

// Cập nhật mascot khi thay đổi chủ đề
function refreshUserLocationIcon() {
  if (userMarker) {
    userMarker.setIcon(createUserLocationIcon());
  }
}

// Theo dõi sự thay đổi chủ đề
const locationThemeObserver = new MutationObserver(() => {
  refreshUserLocationIcon();
});

locationThemeObserver.observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});

// Tạo hoặc cập nhật marker người dùng
export function updateUserLocation(latitude, longitude, options = {}) {
  const coordinates = getValidCoordinates(latitude, longitude);

  if (!coordinates) {
    return false;
  }

  const {
    follow = false,
    zoom = null,
    accuracy = null,
    heading = null,
    speed = null,
    rotateMap = true,
  } = options;

  currentUserLocation = {
    latitude: coordinates[0],
    longitude: coordinates[1],

    accuracy: Number.isFinite(accuracy) ? accuracy : null,

    heading: Number.isFinite(heading) ? heading : null,

    speed: Number.isFinite(speed) ? speed : null,
  };

  // Tạo hoặc cập nhật linh vật định vị
  if (!userMarker) {
    userMarker = L.marker(coordinates, {
      icon: createUserLocationIcon(),
      zIndexOffset: 1000,
      rotation: 0,
      rotateWithView: false,
    }).addTo(map);

    userMarker.bindPopup(() => {
      const content = document.createElement("span");

      content.textContent = translate("Bạn đang ở đây! ♡", "You are here! ♡");

      return content;
    });
  } else {
    userMarker.setLatLng(coordinates);
  }

  // Đồng bộ hướng di chuyển GPS
  if (navigationRotationActive && rotateMap && follow) {
    updateMapHeading(heading, speed, accuracy);
  }

  // Di chuyển bản đồ theo vị trí người dùng
  if (follow) {
    if (Number.isFinite(zoom)) {
      const safeZoom = Math.max(
        map.getMinZoom(),
        Math.min(map.getMaxZoom(), zoom),
      );

      map.setView(coordinates, safeZoom, {
        animate: false,
      });
    } else {
      map.panTo(coordinates, {
        animate: false,
      });
    }
  }

  return true;
}

// Lấy vị trí gần nhất đã ghi nhận
export function getUserLocation() {
  return currentUserLocation ? { ...currentUserLocation } : null;
}

// Xóa marker định vị khi cần
export function clearUserLocation() {
  if (userMarker) {
    userMarker.remove();
    userMarker = null;
  }

  currentUserLocation = null;
}

// 12. Yêu cầu vị trí hiện tại
export function requestCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(
        new Error(
          translate(
            "Trình duyệt không hỗ trợ định vị!",
            "Your browser does not support geolocation!",
          ),
        ),
      );

      return;
    }

    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 10000,
    });
  });
}

export function getLocationErrorMessage(error) {
  switch (error?.code) {
    case 1:
      return translate(
        "Bạn chưa cấp quyền truy cập vị trí!",
        "Location permission was denied!",
      );

    case 2:
      return translate(
        "Không thể xác định vị trí hiện tại!",
        "Your current location is unavailable!",
      );

    case 3:
      return translate(
        "Quá thời gian xác định vị trí. Bạn hãy thử lại nhé!",
        "Location request timed out. Please try again!",
      );

    default:
      return (
        error?.message ||
        translate(
          "Không thể xác định vị trí của bạn!",
          "Unable to determine your location!",
        )
      );
  }
}

if (myLocationButton) {
  myLocationButton.addEventListener("click", async () => {
    if (locationPending) {
      return;
    }

    locationPending = true;

    myLocationButton.setAttribute("aria-busy", "true");

    try {
      const position = await requestCurrentLocation();

      updateUserLocation(position.coords.latitude, position.coords.longitude, {
        follow: true,
        zoom: LOCATION_ZOOM,

        accuracy: position.coords.accuracy,
        heading: position.coords.heading,
        speed: position.coords.speed,
      });
    } catch (error) {
      console.warn("PochiMap - GPS:", error);

      alert(getLocationErrorMessage(error));
    } finally {
      locationPending = false;

      myLocationButton.removeAttribute("aria-busy");
    }
  });
}

// 13. Chế độ bản đồ toàn màn hình
const fullscreenButton = document.getElementById("fullscreen-map-button");

const mapContainer = mapElement.closest(".map-container");

export function isMapFullscreen() {
  return Boolean(mapContainer?.classList.contains("map-fullscreen"));
}

export function setMapFullscreen(isFullscreen) {
  if (!mapContainer || !fullscreenButton) {
    return false;
  }

  const fullscreen = Boolean(isFullscreen);

  mapContainer.classList.toggle("map-fullscreen", fullscreen);

  fullscreenButton.textContent = fullscreen ? "✕" : "⛶";

  const label = fullscreen
    ? translate("Đóng bản đồ toàn màn hình", "Exit fullscreen map")
    : translate("Mở bản đồ toàn màn hình", "Open fullscreen map");

  fullscreenButton.setAttribute("aria-label", label);

  fullscreenButton.setAttribute("aria-pressed", String(fullscreen));

  fullscreenButton.title = label;

  updateMapSize(true);

  return true;
}

if (fullscreenButton && mapContainer) {
  fullscreenButton.addEventListener("click", () => {
    setMapFullscreen(!isMapFullscreen());
  });

  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      !event.defaultPrevented &&
      isMapFullscreen()
    ) {
      setMapFullscreen(false);
    }
  });
}

// 14. Hỗ trợ cập nhật ngôn ngữ
export function refreshMapLanguage() {
  refreshCompassControl();

  if (fullscreenButton) {
    const label = isMapFullscreen()
      ? translate("Đóng bản đồ toàn màn hình", "Exit fullscreen map")
      : translate("Mở bản đồ toàn màn hình", "Open fullscreen map");

    fullscreenButton.setAttribute("aria-label", label);
    fullscreenButton.title = label;
  }

  refreshSelectedPlaces();

  if (userMarker?.isPopupOpen()) {
    userMarker.closePopup();
    userMarker.openPopup();
  }
}

// 15. Hỗ trợ đưa bản đồ về vị trí mặc định
export function resetMapView() {
  setNavigationRotation(false);

  map.setView(DEFAULT_CENTER, DEFAULT_ZOOM, {
    animate: false,
  });

  updateMapSize(true);
}
// 16. Xuất bản đồ
export default map;