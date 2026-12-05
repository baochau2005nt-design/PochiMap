import "./styles/main.css";
import L from "leaflet";

import map, { displaySelectedPlaces } from "./scripts/map.js";

import { fetchLocationSuggestions } from "./data/locationSuggestions.js";
import { placeCategories } from "./data/placeCategories.js";
import { fetchPlacesByCategories } from "./data/placeSearch.js";

import { fetchRouteRoadNetwork } from "./data/osm.js";
import { calculateRouteArea } from "./data/routeArea.js";
import { convertOSMToGraph, findNearestVertex } from "./data/osmGraph.js";

import { dijkstra } from "./scripts/algorithms/dijkstra.js";
import { displayRoute } from "./scripts/routeDisplay.js";

// ==============================
// MÀN HÌNH CHỜ
// ==============================

const loadingScreen = document.getElementById("loading-screen");

setTimeout(() => {
  if (loadingScreen) {
    loadingScreen.style.display = "none";
  }
}, 2500);

// ==============================
// CÁC THÀNH PHẦN HTML
// ==============================

const languageButton = document.getElementById("language-button");

const startInput = document.getElementById("start");
const endInput = document.getElementById("end");

const currentLocationButton = document.getElementById(
  "current-location-button",
);

const clearStartButton = document.getElementById("clear-start");
const clearEndButton = document.getElementById("clear-end");
const clearDirectSearchButton = document.getElementById("clear-direct-search");

const toggleDirectSearchButton = document.getElementById(
  "toggle-direct-search",
);

const toggleCategoryButton = document.getElementById("toggle-category-section");

const directSearchContent = document.getElementById("direct-search-content");

const categoryContent = document.getElementById("category-content");

const routeMode = document.getElementById("route-mode");
const findRouteButton = document.getElementById("find-route");
const routeResult = document.getElementById("route-result");

const explorePrompt = document.getElementById("explore-prompt");
const explorePlacesButton = document.getElementById("explore-places-button");

const categorySection = document.getElementById("category-section");

const placeModal = document.getElementById("place-modal");
const closePlaceModalButton = document.getElementById("close-place-modal");
const placeModalOverlay = document.getElementById("place-modal-overlay");

const confirmPlaceSelectionButton = document.getElementById(
  "confirm-place-selection",
);

const placeCategoriesContainer = document.getElementById("place-categories");

const selectedCategoryCount = document.getElementById(
  "selected-category-count",
);

const clearCategoriesButton = document.getElementById("clear-categories");

const placeResultsSection = document.getElementById("place-results-section");
const placeResultsCount = document.getElementById("place-results-count");
const placeResultsContainer = document.getElementById("place-results");

const directPlaceSearchInput = document.getElementById("direct-place-search");

const directPlaceSearchResults = document.getElementById(
  "direct-place-search-results",
);

const categoryHeading = categorySection
  ? categorySection.querySelector(".category-heading")
  : null;

// ==============================
// DỮ LIỆU VÀ TRẠNG THÁI
// ==============================

let currentLanguage = localStorage.getItem("pochiLanguage") || "vi";

let foundPlaces = [];
let directSearchPlaces = [];

const selectedPlaces = new Map();
const selectedCategories = new Set();

let currentGraph = null;
let currentGraphArea = null;

let currentStartCoordinates = null;
let currentEndCoordinates = null;

let currentStartName = "";
let currentEndName = "";

let currentRouteCoordinates = [];

let startMarker = null;
let endMarker = null;

let routeRequestId = 0;
let placeRequestId = 0;
let directSearchRequestId = 0;

let hasFoundRoute = false;

let directSearchTimer = null;
let directSearchController = null;

// Lưu vị trí GPS để sử dụng khi tìm đường
let currentLocationCoordinates = null;
let currentLocationValue = "";

// ==============================
// THÔNG TIN DANH MỤC
// ==============================

const categoryIcons = {
  food: "🍜",
  cafe: "☕",
  gas: "⛽",
  supermarket: "🛒",
  pharmacy: "💊",
  convenience: "🏪",
  hospital: "🏥",
  atm: "🏧",
  parking: "🅿️",
  bus: "🚌",
};

const categoryNamesEn = {
  food: "Food & dining",
  cafe: "Coffee shops",
  gas: "Gas stations",
  supermarket: "Supermarkets",
  pharmacy: "Pharmacies",
  convenience: "Convenience stores",
  hospital: "Hospitals",
  atm: "ATMs",
  parking: "Parking",
  bus: "Bus stops",
};

// ==============================
// HÀM HỖ TRỢ
// ==============================

// Kiểm tra khu vực mới có nằm trong khu vực đồ thị đã lưu không
function isAreaInside(newArea, oldArea) {
  if (!oldArea) return false;

  return (
    newArea.south >= oldArea.south &&
    newArea.west >= oldArea.west &&
    newArea.north <= oldArea.north &&
    newArea.east <= oldArea.east
  );
}

// Nhường một nhịp cho trình duyệt cập nhật giao diện
function waitForBrowser() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

// Lấy hệ số giao thông theo giờ hiện tại
function getTimeTrafficFactor() {
  const hour = new Date().getHours();

  if (hour < 6) return 0.9;
  if (hour < 9) return 1.5;
  if (hour < 16) return 1.0;
  if (hour < 20) return 1.7;

  return 1.1;
}

// Cập nhật tình trạng giao thông cho đồ thị đã lưu
function updateGraphTraffic(graph) {
  if (!graph || !graph.edges) return;

  const timeFactor = getTimeTrafficFactor();

  for (const edge of graph.edges) {
    let baseFactor = 1;

    if (edge.trafficLevel === "busy") {
      baseFactor = 1.5;
    } else if (edge.trafficLevel === "jam") {
      baseFactor = 2.5;
    }

    edge.trafficFactor = baseFactor * timeFactor;
    edge.trafficTime = edge.time * edge.trafficFactor;
  }
}

// ==============================
// CHUYỂN ĐỔI NGÔN NGỮ
// ==============================

function changeLanguage(language) {
  currentLanguage = language;

  document.documentElement.lang = language;

  document.querySelectorAll("[data-vi][data-en]").forEach((element) => {
    element.textContent = element.getAttribute(`data-${language}`);
  });

  document.querySelectorAll("[data-placeholder-vi]").forEach((input) => {
    input.placeholder = input.getAttribute(`data-placeholder-${language}`);
  });

  if (languageButton) {
    languageButton.textContent = language === "vi" ? "VI | EN" : "EN | VI";
  }

  updateSelectedCategoryCount();
  renderPlaceCategories();

  if (foundPlaces.length > 0) {
    renderPlaceResults(foundPlaces);
  }

  renderDirectSearchResults();

  localStorage.setItem("pochiLanguage", language);
}

if (languageButton) {
  languageButton.addEventListener("click", () => {
    const nextLanguage = currentLanguage === "vi" ? "en" : "vi";
    changeLanguage(nextLanguage);
  });
}

// ==============================
// CẬP NHẬT SỐ LƯỢNG DANH MỤC
// ==============================

function updateSelectedCategoryCount() {
  if (!selectedCategoryCount) return;

  const count = selectedCategories.size;

  selectedCategoryCount.textContent =
    currentLanguage === "vi"
      ? `Đã chọn ${count} danh mục`
      : `${count} categories selected`;
}

function renderPlaceCategories() {
  if (!placeCategoriesContainer) return;

  placeCategoriesContainer.innerHTML = "";

  placeCategories.forEach((category) => {
    const button = document.createElement("button");

    const isSelected = selectedCategories.has(category.id);

    button.type = "button";
    button.className = isSelected ? "category-item selected" : "category-item";

    button.setAttribute("aria-pressed", String(isSelected));

    const icon = document.createElement("span");
    icon.className = "category-icon";
    icon.textContent = categoryIcons[category.id] || "📍";

    const name = document.createElement("span");
    name.className = "category-name";
    name.textContent =
      currentLanguage === "vi"
        ? category.name
        : categoryNamesEn[category.id] || category.name;

    button.appendChild(icon);
    button.appendChild(name);

    button.addEventListener("click", () => {
      if (selectedCategories.has(category.id)) {
        selectedCategories.delete(category.id);
      } else {
        selectedCategories.add(category.id);
      }

      renderPlaceCategories();
      updateSelectedCategoryCount();
      searchPlacesAlongRoute();
    });

    placeCategoriesContainer.appendChild(button);
  });
}

// ==============================
// TÌM TỌA ĐỘ ĐỊA ĐIỂM
// ==============================

async function getCoordinates(place) {
  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=json` +
      `&q=${encodeURIComponent(place)}` +
      `&limit=1&countrycodes=vn`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Không thể kết nối dịch vụ tìm địa điểm.");
    }

    const data = await response.json();

    if (data.length === 0) {
      return null;
    }

    return {
      latitude: Number(data[0].lat),
      longitude: Number(data[0].lon),
    };
  } catch (error) {
    console.error("Lỗi tìm tọa độ:", error);
    return null;
  }
}

// ==============================
// CÁC NÚT XÓA NỘI DUNG
// ==============================

function updateClearButtons() {
  if (clearStartButton) {
    clearStartButton.hidden = !startInput.value.trim();
  }

  if (clearEndButton) {
    clearEndButton.hidden = !endInput.value.trim();
  }

  if (clearDirectSearchButton) {
    clearDirectSearchButton.hidden = !directPlaceSearchInput.value.trim();
  }
}

// Xóa điểm xuất phát
if (clearStartButton) {
  clearStartButton.addEventListener("click", () => {
    startInput.value = "";

    currentLocationCoordinates = null;
    currentLocationValue = "";

    document.getElementById("start-suggestions").innerHTML = "";

    updateClearButtons();

    startInput.focus();
  });
}

// Xóa điểm đến
if (clearEndButton) {
  clearEndButton.addEventListener("click", () => {
    endInput.value = "";

    document.getElementById("end-suggestions").innerHTML = "";

    updateClearButtons();

    endInput.focus();
  });
}

// Xóa nội dung tìm kiếm địa điểm
if (clearDirectSearchButton) {
  clearDirectSearchButton.addEventListener("click", () => {
    directPlaceSearchInput.value = "";

    clearTimeout(directSearchTimer);

    if (directSearchController) {
      directSearchController.abort();
      directSearchController = null;
    }

    directSearchRequestId++;

    directSearchPlaces = [];

    renderDirectSearchResults();

    updateClearButtons();

    directPlaceSearchInput.focus();
  });
}

// Cập nhật nút xóa khi nhập nội dung
[startInput, endInput, directPlaceSearchInput].forEach((input) => {
  if (!input) return;

  input.addEventListener("input", () => {
    updateClearButtons();

    // Nếu người dùng tự sửa điểm xuất phát,
    // không tiếp tục sử dụng tọa độ GPS cũ
    if (input === startInput && input.value !== currentLocationValue) {
      currentLocationCoordinates = null;
      currentLocationValue = "";
    }
  });
});

// ==============================
// ĐỊNH VỊ VỊ TRÍ HIỆN TẠI
// ==============================

if (currentLocationButton) {
  currentLocationButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
      alert(
        currentLanguage === "vi"
          ? "Trình duyệt không hỗ trợ định vị."
          : "Your browser does not support geolocation.",
      );

      return;
    }

    currentLocationButton.disabled = true;

    currentLocationButton.innerHTML = "⌛";

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        try {
          const url =
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2` +
            `&lat=${latitude}&lon=${longitude}` +
            `&accept-language=${currentLanguage}`;

          const response = await fetch(url);

          if (!response.ok) {
            throw new Error("Không thể lấy địa chỉ hiện tại.");
          }

          const data = await response.json();

          const address = data.display_name || `${latitude}, ${longitude}`;

          startInput.value = address;

          currentLocationCoordinates = {
            latitude,
            longitude,
          };

          currentLocationValue = address;

          updateClearButtons();

          startInput.focus();
        } catch (error) {
          console.error("Lỗi lấy địa chỉ GPS:", error);

          // Nếu không lấy được địa chỉ,
          // vẫn sử dụng tọa độ GPS để tìm đường
          const coordinateText = `${latitude}, ${longitude}`;

          startInput.value = coordinateText;

          currentLocationCoordinates = {
            latitude,
            longitude,
          };

          currentLocationValue = coordinateText;

          updateClearButtons();

          startInput.focus();
        }

        currentLocationButton.disabled = false;
        currentLocationButton.innerHTML =
          '<span class="location-icon">➤</span>';
      },
      (error) => {
        console.error("Lỗi định vị:", error);

        let message =
          currentLanguage === "vi"
            ? "Không thể xác định vị trí hiện tại."
            : "Unable to determine your current location.";

        if (error.code === error.PERMISSION_DENIED) {
          message =
            currentLanguage === "vi"
              ? "Bạn chưa cấp quyền truy cập vị trí. Hãy cho phép trình duyệt sử dụng GPS nhé!"
              : "Location permission was denied. Please allow your browser to access your location.";
        }

        alert(message);

        currentLocationButton.disabled = false;
        currentLocationButton.innerHTML =
          '<span class="location-icon">➤</span>';
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  });
}

// ==============================
// GỢI Ý ĐỊA ĐIỂM ĐẦU VÀ CUỐI
// ==============================

function setupLocationSuggestions(input, datalistId) {
  const datalist = document.getElementById(datalistId);

  if (!input || !datalist) return;

  let debounceTimer;
  let requestId = 0;
  let controller = null;

  input.addEventListener("input", () => {
    clearTimeout(debounceTimer);

    if (controller) {
      controller.abort();
      controller = null;
    }

    const query = input.value.trim();
    const currentRequestId = ++requestId;

    datalist.innerHTML = "";

    if (query.length < 2) return;

    debounceTimer = setTimeout(async () => {
      controller = new AbortController();

      try {
        const suggestions = await fetchLocationSuggestions(
          query,
          controller.signal,
        );

        if (currentRequestId !== requestId) return;

        suggestions.forEach((place) => {
          const option = document.createElement("option");
          option.value = place.label;

          datalist.appendChild(option);
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Lỗi lấy gợi ý địa điểm:", error);
        }
      }
    }, 250);
  });
}

setupLocationSuggestions(startInput, "start-suggestions");
setupLocationSuggestions(endInput, "end-suggestions");

// ==============================
// SẮP XẾP ĐIỂM DỪNG
// ==============================

function moveSelectedStop(placeId, direction) {
  const selectedEntries = Array.from(selectedPlaces.entries());

  const currentIndex = selectedEntries.findIndex(([id]) => id === placeId);

  if (currentIndex === -1) return;

  const newIndex = currentIndex + direction;

  if (newIndex < 0 || newIndex >= selectedEntries.length) return;

  const [movingEntry] = selectedEntries.splice(currentIndex, 1);

  selectedEntries.splice(newIndex, 0, movingEntry);

  selectedPlaces.clear();

  selectedEntries.forEach(([id, place]) => {
    selectedPlaces.set(id, place);
  });

  displaySelectedPlaces(Array.from(selectedPlaces.values()));

  renderPlaceResults(foundPlaces);
  renderDirectSearchResults();

  calculateRoute();
}

function togglePlaceSelection(place) {
  if (selectedPlaces.has(place.id)) {
    selectedPlaces.delete(place.id);
  } else {
    selectedPlaces.set(place.id, place);
  }

  displaySelectedPlaces(Array.from(selectedPlaces.values()));

  renderPlaceResults(foundPlaces);
  renderDirectSearchResults();

  calculateRoute();
}

// ==============================
// TẠO NÚT SẮP XẾP ĐIỂM DỪNG
// ==============================

function createStopOrderControls(place) {
  const container = document.createElement("div");

  container.className = "stop-order-controls";

  if (!selectedPlaces.has(place.id)) return container;

  const selectedEntries = Array.from(selectedPlaces.entries());

  const currentIndex = selectedEntries.findIndex(([id]) => id === place.id);

  const orderLabel = document.createElement("span");

  orderLabel.className = "stop-order-label";

  orderLabel.textContent =
    currentLanguage === "vi"
      ? `Điểm dừng ${currentIndex + 1}`
      : `Stop ${currentIndex + 1}`;

  const upButton = document.createElement("button");

  upButton.type = "button";
  upButton.className = "stop-order-button";
  upButton.textContent = "↑";
  upButton.disabled = currentIndex === 0;
  upButton.setAttribute("aria-label", "Di chuyển lên");

  const downButton = document.createElement("button");

  downButton.type = "button";
  downButton.className = "stop-order-button";
  downButton.textContent = "↓";
  downButton.disabled = currentIndex === selectedEntries.length - 1;
  downButton.setAttribute("aria-label", "Di chuyển xuống");

  upButton.addEventListener("click", (event) => {
    event.stopPropagation();
    moveSelectedStop(place.id, -1);
  });

  downButton.addEventListener("click", (event) => {
    event.stopPropagation();
    moveSelectedStop(place.id, 1);
  });

  container.appendChild(orderLabel);
  container.appendChild(upButton);
  container.appendChild(downButton);

  return container;
}

// ==============================
// HIỂN THỊ KẾT QUẢ ĐỊA ĐIỂM THEO DANH MỤC
// ==============================

function renderPlaceResults(places) {
  if (!placeResultsSection || !placeResultsContainer) return;

  foundPlaces = places;

  placeResultsSection.hidden = false;

  if (placeResultsCount) {
    placeResultsCount.textContent =
      currentLanguage === "vi"
        ? `${places.length} địa điểm`
        : `${places.length} places`;
  }

  placeResultsContainer.innerHTML = "";

  if (places.length === 0) {
    const emptyMessage = document.createElement("p");

    emptyMessage.className = "place-results-empty";

    emptyMessage.textContent =
      currentLanguage === "vi"
        ? "Chưa tìm thấy địa điểm phù hợp trên hành trình ♡"
        : "No suitable places found along your route ♡";

    placeResultsContainer.appendChild(emptyMessage);

    return;
  }

  places.forEach((place) => {
    const card = document.createElement("div");

    const isSelected = selectedPlaces.has(place.id);

    card.className = isSelected
      ? "place-result-card selected"
      : "place-result-card";

    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", String(isSelected));

    const title = document.createElement("h4");

    title.className = "place-result-name";
    title.textContent = place.name || "Địa điểm chưa có tên";

    const category = placeCategories.find((item) => item.id === place.category);

    const categoryText = document.createElement("p");

    categoryText.className = "place-result-category";

    categoryText.textContent = category
      ? currentLanguage === "vi"
        ? category.name
        : categoryNamesEn[category.id] || category.name
      : "";

    const address = document.createElement("p");

    address.className = "place-result-address";

    address.textContent =
      place.address ||
      (currentLanguage === "vi"
        ? "Chưa có thông tin địa chỉ"
        : "Address unavailable");

    const selectionStatus = document.createElement("p");

    selectionStatus.className = "place-selection-status";

    selectionStatus.textContent = isSelected
      ? currentLanguage === "vi"
        ? "✓ Đã chọn làm điểm dừng"
        : "✓ Selected as a stop"
      : currentLanguage === "vi"
        ? "＋ Nhấn để thêm điểm dừng"
        : "＋ Click to add a stop";

    const orderControls = createStopOrderControls(place);

    function toggleCard() {
      togglePlaceSelection(place);
    }

    card.addEventListener("click", toggleCard);

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleCard();
      }
    });

    card.appendChild(title);
    card.appendChild(categoryText);
    card.appendChild(address);
    card.appendChild(selectionStatus);
    card.appendChild(orderControls);

    placeResultsContainer.appendChild(card);
  });
}

// ==============================
// HIỂN THỊ KẾT QUẢ TÌM KIẾM TRỰC TIẾP
// ==============================

function renderDirectSearchResults() {
  if (!directPlaceSearchResults) return;

  directPlaceSearchResults.innerHTML = "";

  const allResults = new Map();

  directSearchPlaces.forEach((place) => {
    allResults.set(place.id, place);
  });

  selectedPlaces.forEach((place, id) => {
    if (place.category === "direct") {
      allResults.set(id, place);
    }
  });

  const places = Array.from(allResults.values());

  if (places.length === 0) {
    directPlaceSearchResults.hidden = true;
    return;
  }

  directPlaceSearchResults.hidden = false;

  places.forEach((place) => {
    const card = document.createElement("div");

    const isSelected = selectedPlaces.has(place.id);

    card.className = isSelected
      ? "place-result-card selected"
      : "place-result-card";

    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", String(isSelected));

    const title = document.createElement("h4");

    title.className = "place-result-name";
    title.textContent = place.name || "Địa điểm chưa có tên";

    const category = document.createElement("p");

    category.className = "place-result-category";

    category.textContent =
      currentLanguage === "vi" ? "Địa điểm tìm kiếm" : "Searched place";

    const address = document.createElement("p");

    address.className = "place-result-address";

    address.textContent =
      place.address ||
      (currentLanguage === "vi"
        ? "Chưa có thông tin địa chỉ"
        : "Address unavailable");

    const status = document.createElement("p");

    status.className = "place-selection-status";

    status.textContent = isSelected
      ? currentLanguage === "vi"
        ? "✓ Đã chọn làm điểm dừng"
        : "✓ Selected as a stop"
      : currentLanguage === "vi"
        ? "＋ Nhấn để thêm điểm dừng"
        : "＋ Click to add a stop";

    const orderControls = createStopOrderControls(place);

    function toggleCard() {
      togglePlaceSelection(place);
    }

    card.addEventListener("click", toggleCard);

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleCard();
      }
    });

    card.appendChild(title);
    card.appendChild(category);
    card.appendChild(address);
    card.appendChild(status);
    card.appendChild(orderControls);

    directPlaceSearchResults.appendChild(card);
  });
}

// ==============================
// TÌM KIẾM ĐỊA ĐIỂM TRỰC TIẾP
// ==============================

function setupDirectPlaceSearch() {
  if (!directPlaceSearchInput || !directPlaceSearchResults) return;

  directPlaceSearchInput.addEventListener("input", () => {
    clearTimeout(directSearchTimer);

    if (directSearchController) {
      directSearchController.abort();
      directSearchController = null;
    }

    const query = directPlaceSearchInput.value.trim();

    const currentRequestId = ++directSearchRequestId;

    directSearchPlaces = [];

    if (query.length < 2) {
      renderDirectSearchResults();
      return;
    }

    directPlaceSearchResults.hidden = false;
    directPlaceSearchResults.innerHTML = "";

    const loadingMessage = document.createElement("p");

    loadingMessage.className = "place-results-empty";

    loadingMessage.textContent =
      currentLanguage === "vi"
        ? "Pochi đang tìm địa điểm cho bạn ♡"
        : "Pochi is searching for places ♡";

    directPlaceSearchResults.appendChild(loadingMessage);

    directSearchTimer = setTimeout(async () => {
      directSearchController = new AbortController();

      try {
        const suggestions = await fetchLocationSuggestions(
          query,
          directSearchController.signal,
        );

        if (currentRequestId !== directSearchRequestId) return;

        directSearchPlaces = suggestions.map((place) => ({
          id: `direct-${place.latitude}-${place.longitude}`,
          name: place.name,
          address: place.address,
          latitude: Number(place.latitude),
          longitude: Number(place.longitude),
          category: "direct",
        }));

        renderDirectSearchResults();

        if (
          directSearchPlaces.length === 0 &&
          !Array.from(selectedPlaces.values()).some(
            (place) => place.category === "direct",
          )
        ) {
          directPlaceSearchResults.hidden = false;

          const emptyMessage = document.createElement("p");

          emptyMessage.className = "place-results-empty";

          emptyMessage.textContent =
            currentLanguage === "vi"
              ? "Không tìm thấy địa điểm phù hợp. Bạn thử từ khóa khác nhé!"
              : "No matching places found. Try another keyword!";

          directPlaceSearchResults.appendChild(emptyMessage);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Lỗi tìm kiếm địa điểm trực tiếp:", error);
        }
      }
    }, 300);
  });
}

setupDirectPlaceSearch();

// ==============================
// TÌM ĐỊA ĐIỂM QUANH HÀNH TRÌNH
// ==============================

async function searchPlacesAlongRoute() {
  if (!hasFoundRoute || !currentStartCoordinates || !currentEndCoordinates) {
    return;
  }

  if (selectedCategories.size === 0) {
    placeRequestId++;

    foundPlaces = [];

    placeResultsSection.hidden = true;
    placeResultsContainer.innerHTML = "";

    if (placeResultsCount) {
      placeResultsCount.textContent = "";
    }

    return;
  }

  const currentRequestId = ++placeRequestId;

  placeResultsSection.hidden = false;

  if (placeResultsCount) {
    placeResultsCount.textContent =
      currentLanguage === "vi" ? "Đang tìm kiếm..." : "Searching...";
  }

  placeResultsContainer.innerHTML = "";

  const loadingMessage = document.createElement("p");

  loadingMessage.textContent =
    currentLanguage === "vi"
      ? "Pochi đang tìm địa điểm phù hợp quanh hành trình ♡"
      : "Pochi is finding suitable places along your route ♡";

  placeResultsContainer.appendChild(loadingMessage);

  try {
    const places = await fetchPlacesByCategories(
      currentStartCoordinates,
      currentEndCoordinates,
      [...selectedCategories],
      undefined,
      currentRouteCoordinates,
    );

    if (currentRequestId !== placeRequestId) return;

    renderPlaceResults(places);
  } catch (error) {
    console.error("Lỗi tìm kiếm địa điểm:", error);

    if (currentRequestId !== placeRequestId) return;

    if (placeResultsCount) {
      placeResultsCount.textContent =
        currentLanguage === "vi" ? "Không thể tải" : "Unavailable";
    }

    placeResultsContainer.innerHTML = "";

    const errorMessage = document.createElement("p");

    errorMessage.textContent =
      currentLanguage === "vi"
        ? "Chưa thể tải dữ liệu địa điểm. Bạn hãy thử lại sau nhé!"
        : "Unable to load places. Please try again later!";

    placeResultsContainer.appendChild(errorMessage);
  }
}

// ==============================
// HIỂN THỊ ĐIỂM ĐẦU VÀ CUỐI
// ==============================

function updateEndpointMarkers() {
  if (startMarker) {
    map.removeLayer(startMarker);
  }

  if (endMarker) {
    map.removeLayer(endMarker);
  }

  startMarker = L.circleMarker(
    [currentStartCoordinates.latitude, currentStartCoordinates.longitude],
    {
      radius: 10,
      color: "#d96896",
      weight: 3,
      fillColor: "#e99cba",
      fillOpacity: 1,
    },
  ).addTo(map);

  endMarker = L.circleMarker(
    [currentEndCoordinates.latitude, currentEndCoordinates.longitude],
    {
      radius: 10,
      color: "#bd6d91",
      weight: 3,
      fillColor: "#ffd3e3",
      fillOpacity: 1,
    },
  ).addTo(map);

  startMarker.bindPopup("Điểm xuất phát: " + currentStartName);
  endMarker.bindPopup("Điểm đến: " + currentEndName);
}

// ==============================
// HIỂN THỊ KẾT QUẢ HÀNH TRÌNH
// ==============================

function showRouteResult(route) {
  const intermediateStops = Array.from(selectedPlaces.values());

  const stopNames =
    intermediateStops.length > 0
      ? intermediateStops.map((stop) => stop.name).join(" → ")
      : currentLanguage === "vi"
        ? "Không có"
        : "None";

  if (routeMode.value === "distance") {
    const totalDistance = (route.totalWeight / 1000).toFixed(2);

    routeResult.textContent =
      currentLanguage === "vi"
        ? `Đã tìm thấy đường đi ngắn nhất!\nĐiểm xuất phát: ${currentStartName}\nCác điểm dừng: ${stopNames}\nĐiểm đến: ${currentEndName}\nTổng khoảng cách: ${totalDistance} km`
        : `Shortest route found!\nStarting point: ${currentStartName}\nStops: ${stopNames}\nDestination: ${currentEndName}\nTotal distance: ${totalDistance} km`;
  } else {
    const totalTime = (route.totalWeight / 60).toFixed(1);

    routeResult.textContent =
      currentLanguage === "vi"
        ? `Đã tìm thấy đường đi nhanh nhất!\nĐiểm xuất phát: ${currentStartName}\nCác điểm dừng: ${stopNames}\nĐiểm đến: ${currentEndName}\nThời gian ước tính: ${totalTime} phút`
        : `Fastest route found!\nStarting point: ${currentStartName}\nStops: ${stopNames}\nDestination: ${currentEndName}\nEstimated time: ${totalTime} minutes`;
  }
}

// ==============================
// TÍNH TOÁN TUYẾN ĐƯỜNG BẰNG DIJKSTRA
// ==============================

async function calculateRoute() {
  if (!currentStartCoordinates || !currentEndCoordinates) {
    return;
  }

  const currentRequestId = ++routeRequestId;

  // Tạo nhãn riêng để không bị trùng khi nhiều yêu cầu chạy gần nhau
  const totalTimerLabel = `6. Tổng thời gian tìm đường - ${currentRequestId}`;

  console.time(totalTimerLabel);

  const intermediateStops = Array.from(selectedPlaces.values());

  routeResult.textContent =
    currentLanguage === "vi"
      ? "Pochi đang tính toán hành trình..."
      : "Pochi is calculating your route...";

  try {
    // Xác định khu vực cần sử dụng cho hành trình
    const routeArea = calculateRouteArea(
      currentStartCoordinates,
      currentEndCoordinates,
      intermediateStops,
    );

    // Chỉ tải dữ liệu mới nếu khu vực cần dùng nằm ngoài đồ thị hiện tại
    if (!currentGraph || !isAreaInside(routeArea, currentGraphArea)) {
      await waitForBrowser();

      if (currentRequestId !== routeRequestId) return;

      console.time("1. Thời gian tải dữ liệu OSM");

      const elements = await fetchRouteRoadNetwork(
        currentStartCoordinates,
        currentEndCoordinates,
        intermediateStops,
      );

      console.timeEnd("1. Thời gian tải dữ liệu OSM");

      if (currentRequestId !== routeRequestId) return;

      // Chuyển dữ liệu OSM thành đồ thị
      await waitForBrowser();

      if (currentRequestId !== routeRequestId) return;

      console.time("2. Thời gian chuyển OSM thành đồ thị");

      const newGraph = convertOSMToGraph(elements);

      console.timeEnd("2. Thời gian chuyển OSM thành đồ thị");

      console.log("Số đỉnh:", newGraph.vertices.length);
      console.log("Số cạnh:", newGraph.edges.length);

      if (currentRequestId !== routeRequestId) return;

      currentGraph = newGraph;
      currentGraphArea = routeArea;
    }

    // Cập nhật giao thông theo giờ hiện tại
    updateGraphTraffic(currentGraph);
    const waypoints = [
      {
        ...currentStartCoordinates,
        name: currentStartName,
      },
      ...intermediateStops,
      {
        ...currentEndCoordinates,
        name: currentEndName,
      },
    ];

    // Tìm đỉnh gần nhất trên đồ thị cho từng điểm
    console.time("3. Thời gian tìm đỉnh gần nhất");

    const nearestWaypoints = waypoints.map((point) => ({
      point,
      nearest: findNearestVertex(currentGraph, point.latitude, point.longitude),
    }));

    console.timeEnd("3. Thời gian tìm đỉnh gần nhất");

    const maxDistance = 300;

    const invalidWaypoint = nearestWaypoints.find(
      (item) => !item.nearest || item.nearest.distance > maxDistance,
    );

    if (invalidWaypoint) {
      routeResult.textContent =
        currentLanguage === "vi"
          ? `Không tìm thấy đường phố phù hợp gần địa điểm: ${invalidWaypoint.point.name}. Vui lòng chọn địa điểm khác.`
          : `No suitable road found near: ${invalidWaypoint.point.name}. Please choose another place.`;

      return;
    }

    const waypointIds = nearestWaypoints.map((item) => item.nearest.vertex.id);

    const combinedPath = [];

    let totalWeight = 0;
    let routeFound = true;

    // Chạy Dijkstra lần lượt qua các điểm dừng
    for (let i = 0; i < waypointIds.length - 1; i++) {
      if (currentRequestId !== routeRequestId) return;

      const fromId = waypointIds[i];
      const toId = waypointIds[i + 1];

      console.time("4. Thời gian chạy Dijkstra");

      const legRoute = dijkstra(fromId, toId, routeMode.value, currentGraph);

      console.timeEnd("4. Thời gian chạy Dijkstra");

      if (!legRoute) {
        routeFound = false;
        break;
      }

      if (combinedPath.length === 0) {
        combinedPath.push(...legRoute.path);
      } else {
        combinedPath.push(...legRoute.path.slice(1));
      }

      totalWeight += legRoute.totalWeight;
    }

    const route = routeFound
      ? {
          path: combinedPath,
          totalWeight,
        }
      : null;

    if (!route || route.path.length < 2) {
      routeResult.textContent =
        currentLanguage === "vi"
          ? "Không tìm được đường đi qua tất cả các điểm đã chọn!"
          : "Could not find a route through all selected stops!";

      return;
    }

    const vertexMap = new Map(
      currentGraph.vertices.map((vertex) => [vertex.id, vertex]),
    );

    currentRouteCoordinates = route.path
      .map((vertexId) => vertexMap.get(vertexId))
      .filter(Boolean)
      .map((vertex) => ({
        latitude: vertex.latitude,
        longitude: vertex.longitude,
      }));

    if (currentRequestId !== routeRequestId) return;

    console.time("5. Thời gian hiển thị tuyến đường");

    displayRoute(map, currentGraph, route.path);

    console.timeEnd("5. Thời gian hiển thị tuyến đường");

    updateEndpointMarkers();

    const routeBounds = L.latLngBounds(
      currentRouteCoordinates.map((point) => [point.latitude, point.longitude]),
    );

    intermediateStops.forEach((stop) => {
      routeBounds.extend([stop.latitude, stop.longitude]);
    });

    // Chỉ điều chỉnh khung nhìn khi tìm tuyến đường lần đầu
    if (!hasFoundRoute) {
      map.fitBounds(routeBounds, {
        padding: [60, 60],
        maxZoom: 16,
      });
    }

    showRouteResult(route);

    hasFoundRoute = true;

    if (explorePrompt) {
      explorePrompt.hidden = false;
    }
  } catch (error) {
    console.error("Lỗi tính toán tuyến đường:", error);

    if (currentRequestId !== routeRequestId) return;

    routeResult.textContent =
      currentLanguage === "vi"
        ? "Đã xảy ra lỗi khi tìm đường. Bạn hãy thử lại nhé!"
        : "An error occurred while finding the route. Please try again!";
  } finally {
    // Luôn kết thúc bộ đếm, kể cả khi yêu cầu đã bị hủy hoặc lỗi
    console.timeEnd(totalTimerLabel);
  }
}

// ==============================
// NÚT TÌM ĐƯỜNG
// ==============================

if (findRouteButton) {
  findRouteButton.addEventListener("click", async () => {
    const start = startInput.value.trim();
    const end = endInput.value.trim();

    if (start === "" || end === "") {
      routeResult.textContent =
        currentLanguage === "vi"
          ? "Bạn hãy nhập đầy đủ điểm xuất phát và điểm đến nhé!"
          : "Please enter both your starting point and destination!";

      return;
    }

    routeRequestId++;
    placeRequestId++;

    hasFoundRoute = false;

    if (explorePrompt) {
      explorePrompt.hidden = true;
    }

    if (categorySection) {
      categorySection.hidden = true;
    }

    closePlaceModal();

    routeResult.textContent =
      currentLanguage === "vi"
        ? "Pochi đang tìm tọa độ địa điểm..."
        : "Pochi is searching for locations...";

    const searchRequestId = routeRequestId;

    // Ưu tiên tọa độ GPS nếu điểm xuất phát vẫn là vị trí hiện tại
    if (currentLocationCoordinates && start === currentLocationValue) {
      currentStartCoordinates = currentLocationCoordinates;
    } else {
      currentStartCoordinates = await getCoordinates(start);
    }

    if (searchRequestId !== routeRequestId) return;

    // Chờ để tuân thủ giới hạn truy cập Nominatim
    await new Promise((resolve) => setTimeout(resolve, 1100));

    currentEndCoordinates = await getCoordinates(end);

    if (searchRequestId !== routeRequestId) return;

    if (!currentStartCoordinates || !currentEndCoordinates) {
      routeResult.textContent =
        currentLanguage === "vi"
          ? "Không tìm thấy một trong hai địa điểm. Bạn hãy kiểm tra lại tên nhé!"
          : "One or both locations could not be found. Please check the names!";

      return;
    }

    currentStartName = start;
    currentEndName = end;

    // Tuyến mới có thể cần đồ thị mới
    await calculateRoute();
  });
}

// ==============================
// MỞ POPUP
// ==============================

function openPlaceModal() {
  if (!placeModal || !hasFoundRoute) return;

  // Hiện khu vực danh mục
  if (categorySection) {
    categorySection.hidden = false;
  }

  // Không ẩn phần tìm kiếm trực tiếp
  placeModal.hidden = false;

  document.body.classList.add("modal-open");

  if (closePlaceModalButton) {
    closePlaceModalButton.focus();
  }
}

// ==============================
// ĐÓNG POPUP
// ==============================

function closePlaceModal() {
  if (!placeModal) return;

  placeModal.hidden = true;

  document.body.classList.remove("modal-open");

  if (explorePlacesButton) {
    explorePlacesButton.focus();
  }
}

if (explorePlacesButton) {
  explorePlacesButton.addEventListener("click", openPlaceModal);
}

if (closePlaceModalButton) {
  closePlaceModalButton.addEventListener("click", closePlaceModal);
}

if (placeModalOverlay) {
  placeModalOverlay.addEventListener("click", closePlaceModal);
}

// ==============================
// NÚT XÁC NHẬN LỰA CHỌN
// ==============================

if (confirmPlaceSelectionButton) {
  confirmPlaceSelectionButton.addEventListener("click", () => {
    closePlaceModal();
  });
}

// Nhấn Escape để đóng popup
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && placeModal && !placeModal.hidden) {
    closePlaceModal();
  }
});

// ==============================
// BỎ CHỌN TẤT CẢ DANH MỤC VÀ ĐIỂM DỪNG
// ==============================

if (clearCategoriesButton) {
  clearCategoriesButton.addEventListener("click", () => {
    // 1. Bỏ chọn tất cả danh mục
    selectedCategories.clear();

    // 2. Xóa tất cả địa điểm đã chọn làm điểm dừng
    selectedPlaces.clear();

    // Cập nhật các điểm dừng trên bản đồ
    displaySelectedPlaces([]);

    // 3. Hủy yêu cầu tìm kiếm danh mục đang chạy
    placeRequestId++;

    // Xóa kết quả tìm kiếm theo danh mục
    foundPlaces = [];

    if (placeResultsSection) {
      placeResultsSection.hidden = true;
    }

    if (placeResultsContainer) {
      placeResultsContainer.innerHTML = "";
    }

    if (placeResultsCount) {
      placeResultsCount.textContent = "";
    }

    // 4. Cập nhật lại giao diện danh mục
    renderPlaceCategories();
    updateSelectedCategoryCount();

    // 5. Giữ kết quả tìm kiếm trực tiếp,
    // nhưng chuyển tất cả về trạng thái chưa chọn
    renderDirectSearchResults();

    updateClearButtons();

    // 6. Tính lại tuyến đường không có điểm dừng
    if (hasFoundRoute && currentStartCoordinates && currentEndCoordinates) {
      calculateRoute();
    }
  });
}

// ==============================
// THAY ĐỔI CHẾ ĐỘ TÌM ĐƯỜNG
// ==============================

if (routeMode) {
  routeMode.addEventListener("change", () => {
    if (hasFoundRoute) {
      calculateRoute();
    }
  });
}

// ==============================
// PHÍM ENTER
// ==============================

if (startInput && endInput) {
  startInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      endInput.focus();
    }
  });
}

if (endInput && findRouteButton) {
  endInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      findRouteButton.click();
    }
  });
}

// ==============================
// THU GỌN / MỞ RỘNG CÁC KHU VỰC
// ==============================

// Thu gọn hoặc mở phần tìm kiếm trực tiếp
if (toggleDirectSearchButton && directSearchContent) {
  toggleDirectSearchButton.addEventListener("click", () => {
    const isExpanded =
      toggleDirectSearchButton.getAttribute("aria-expanded") === "true";

    directSearchContent.hidden = isExpanded;

    toggleDirectSearchButton.setAttribute("aria-expanded", String(!isExpanded));

    toggleDirectSearchButton.textContent = isExpanded ? "+" : "−";

    toggleDirectSearchButton.setAttribute(
      "aria-label",
      isExpanded ? "Mở rộng tìm kiếm" : "Thu gọn tìm kiếm",
    );
  });
}

// Thu gọn hoặc mở phần danh mục
if (toggleCategoryButton && categoryContent) {
  toggleCategoryButton.addEventListener("click", () => {
    const isExpanded =
      toggleCategoryButton.getAttribute("aria-expanded") === "true";

    categoryContent.hidden = isExpanded;

    toggleCategoryButton.setAttribute("aria-expanded", String(!isExpanded));

    toggleCategoryButton.textContent = isExpanded ? "+" : "−";

    toggleCategoryButton.setAttribute(
      "aria-label",
      isExpanded ? "Mở rộng danh mục" : "Thu gọn danh mục",
    );
  });
}

// ==============================
// KHỞI TẠO GIAO DIỆN
// ==============================

changeLanguage(currentLanguage);

renderPlaceCategories();
updateSelectedCategoryCount();

if (categorySection) {
  categorySection.hidden = true;
}

if (explorePrompt) {
  explorePrompt.hidden = true;
}

if (placeResultsSection) {
  placeResultsSection.hidden = true;
}

if (directPlaceSearchResults) {
  directPlaceSearchResults.hidden = true;
}

updateClearButtons();
