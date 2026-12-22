import "../styles/journeyDisplay.css";

// POCHIMAP - CHI TIẾT HÀNH TRÌNH
// 1. ĐƯỜNG DẪN TÀI NGUYÊN
const ASSET_URL = import.meta.env.BASE_URL;

const VEHICLE_ICON_PATH = `${ASSET_URL}assets/icons/vehicles/`;

const MARKER_ICON_PATH = `${ASSET_URL}assets/icons/markers/`;

const CATEGORY_ICON_PATH = `${ASSET_URL}assets/icons/categories/`;

// 2. CẤU HÌNH PHƯƠNG TIỆN
const supportedVehicles = new Set([
  "car",
  "motorcycle",
  "bicycle",
  "walking",
  "bus",
]);

const supportedCategories = new Set([
  "food",
  "cafe",
  "gas",
  "supermarket",
  "pharmacy",
  "convenience",
  "hospital",
  "atm",
  "parking",
  "bus",
]);

// 3. QUẢN LÝ TRẠNG THÁI HIỂN THỊ
const journeyStates = new WeakMap();

const numberFormatters = new Map();

// 4. NỘI DUNG TIẾNG VIỆT
const journeyTexts = {
  vi: {
    title: "Chi tiết hành trình ♡",
    showDetails: "Xem chi tiết hành trình",
    hideDetails: "Thu gọn hành trình",

    start: "Điểm xuất phát",
    end: "Điểm đến",

    car: "Ô tô",
    motorcycle: "Xe máy",
    bicycle: "Xe đạp",
    walking: "Đi bộ",
    bus: "Xe buýt",

    travelCar: "Di chuyển bằng ô tô",
    travelMotorcycle: "Di chuyển bằng xe máy",
    travelBicycle: "Di chuyển bằng xe đạp",
    travelWalking: "Đi bộ",

    walk: "Đi bộ",
    board: "Lên xe buýt",
    ride: "Di chuyển bằng xe buýt",
    alight: "Xuống xe buýt",
    transfer: "Đi bộ chuyển trạm",
    stop: "Ghé địa điểm",
    travel: "Di chuyển",
    leg: "Chặng",

    route: "Tuyến",
    from: "Từ",
    to: "Đến",
    station: "Trạm",
    address: "Địa chỉ",
    waiting: "Thời gian chờ ước tính",

    distance: "Khoảng cách",
    duration: "Thời gian",

    totalDistance: "Tổng quãng đường",
    totalTime: "Thời gian ước tính",

    shortestDistance: "Quãng đường ngắn nhất",
    shortestTime: "Thời gian ngắn nhất",

    walkingDistance: "Khoảng cách đi bộ",
    walkingTime: "Thời gian đi bộ",
    busDistance: "Khoảng cách đi xe buýt",
    busTime: "Thời gian đi xe buýt",
    waitingTime: "Tổng thời gian chờ",

    boardingCount: "Số lần lên xe",
    transferCount: "Số lần chuyển tuyến",
    reboardingCount: "Lên xe lại sau điểm dừng",
    intermediateStops: "Điểm dừng trung gian",

    legCount: "Số chặng",
    busLegCount: "Chặng có xe buýt",
    walkingLegCount: "Chặng chỉ đi bộ",

    geometryCoverage: "Độ phủ hình học OSM",

    hour: "giờ",
    minute: "phút",
    second: "giây",

    stopCount: "chặng giữa các trạm",

    unknownPlace: "Địa điểm chưa có tên",
    unknownRoute: "Chưa rõ số hiệu tuyến",

    sameLocation: "Hai điểm trùng vị trí.",
    noMovement: "Không cần di chuyển.",
    noDetails: "Chưa có thông tin chi tiết hành trình.",

    estimatedTime: "Thời gian di chuyển chỉ mang tính ước tính.",

    simulatedTraffic:
      "Tình trạng giao thông được mô phỏng, không phải dữ liệu giao thông trực tiếp.",

    estimatedBusTime:
      "Thời gian di chuyển và chờ xe chỉ mang tính ước tính, không phải lịch trình xe buýt trực tiếp.",

    estimatedGeometry:
      "Một số đoạn xe buýt chưa có đầy đủ hình học tuyến đường. Khoảng cách và đường vẽ của các đoạn này chỉ mang tính ước tính.",

    estimatedStep: "Khoảng cách đoạn này được ước tính.",

    estimatedLocation: "Vị trí địa điểm có thể là tọa độ trung tâm khu vực.",

    stopDuration: "Chưa tính thời gian lưu lại tại địa điểm.",

    navigation: "Dẫn đường",
    navigationActive: "Đang dẫn đường",
    remainingDistance: "Quãng đường còn lại",
    remainingTime: "Thời gian còn lại",

    currentStep: "Đang thực hiện",
    completedStep: "Đã hoàn thành",
    upcomingStep: "Sắp tới",

    arrived: "Đã đến điểm đến",
  },

  // 5. NỘI DUNG TIẾNG ANH
  en: {
    title: "Journey details ♡",
    showDetails: "View journey details",
    hideDetails: "Hide journey details",

    start: "Starting point",
    end: "Destination",

    car: "Car",
    motorcycle: "Motorcycle",
    bicycle: "Bicycle",
    walking: "Walking",
    bus: "Bus",

    travelCar: "Travel by car",
    travelMotorcycle: "Travel by motorcycle",
    travelBicycle: "Travel by bicycle",
    travelWalking: "Walk",

    walk: "Walk",
    board: "Board the bus",
    ride: "Travel by bus",
    alight: "Get off the bus",
    transfer: "Walk between bus stops",
    stop: "Visit a place",
    travel: "Travel",
    leg: "Leg",

    route: "Route",
    from: "From",
    to: "To",
    station: "Stop",
    address: "Address",
    waiting: "Estimated waiting time",

    distance: "Distance",
    duration: "Duration",

    totalDistance: "Total distance",
    totalTime: "Estimated duration",

    shortestDistance: "Shortest distance",
    shortestTime: "Shortest time",

    walkingDistance: "Walking distance",
    walkingTime: "Walking duration",
    busDistance: "Bus distance",
    busTime: "Bus duration",
    waitingTime: "Total waiting time",

    boardingCount: "Boardings",
    transferCount: "Transfers",
    reboardingCount: "Reboarding after visits",
    intermediateStops: "Intermediate stops",

    legCount: "Journey legs",
    busLegCount: "Legs involving buses",
    walkingLegCount: "Walking-only legs",

    geometryCoverage: "OSM geometry coverage",

    hour: "hr",
    minute: "min",
    second: "sec",

    stopCount: "segments between stops",

    unknownPlace: "Unnamed location",
    unknownRoute: "Unknown route number",

    sameLocation: "Both points are at the same location.",
    noMovement: "No travel required.",
    noDetails: "Journey details are not available.",

    estimatedTime: "Travel time is an estimate.",

    simulatedTraffic:
      "Traffic conditions are simulated, not live traffic data.",

    estimatedBusTime:
      "Travel and waiting times are estimates, not live bus schedules.",

    estimatedGeometry:
      "Some bus segments have incomplete route geometry. Their distances and displayed paths are estimated.",

    estimatedStep: "The distance of this segment is estimated.",

    estimatedLocation: "The location may represent the center of an area.",

    stopDuration: "Time spent at visited places is not included.",

    navigation: "Navigation",
    navigationActive: "Navigating",
    remainingDistance: "Remaining distance",
    remainingTime: "Remaining time",

    currentStep: "In progress",
    completedStep: "Completed",
    upcomingStep: "Upcoming",

    arrived: "Destination reached",
  },
};

// 6. BIỂU TƯỢNG DỰ PHÒNG
const journeyIcons = {
  start: "📍",
  end: "🏁",

  car: "🚗",
  motorcycle: "🛵",
  bicycle: "🚲",
  walking: "🚶",
  bus: "🚌",

  travel: "➜",
  walk: "🚶",
  board: "↑",
  ride: "🚌",
  alight: "↓",
  transfer: "↔",
  stop: "♡",
};

// 7. XỬ LÝ NGÔN NGỮ
function getLanguage(language) {
  const value = language ?? document.documentElement.lang;

  return value === "en" ? "en" : "vi";
}

function getTexts(language) {
  return journeyTexts[getLanguage(language)];
}

function getLocale(language) {
  return getLanguage(language) === "en" ? "en-US" : "vi-VN";
}

// 8. KIỂM TRA SỐ LIỆU
function isValidNumber(value) {
  return Number.isFinite(value) && value >= 0;
}

function getFirstValidNumber(...values) {
  return values.find(isValidNumber);
}

// 9. ĐỊNH DẠNG SỐ
function getNumberFormatter(language, digits = 0) {
  const locale = getLocale(language);

  const precision = Number.isInteger(digits)
    ? Math.max(0, Math.min(3, digits))
    : 0;

  const key = `${locale}:${precision}`;

  if (!numberFormatters.has(key)) {
    numberFormatters.set(
      key,

      new Intl.NumberFormat(locale, {
        minimumFractionDigits: precision,

        maximumFractionDigits: precision,
      }),
    );
  }

  return numberFormatters.get(key);
}

function formatNumber(value, language, digits = 0) {
  if (!isValidNumber(value)) {
    return "—";
  }

  return getNumberFormatter(
    language,

    digits,
  ).format(value);
}

// 10. ĐỊNH DẠNG KHOẢNG CÁCH
// Khoảng cách đầu vào tính bằng mét.
function formatDistance(distance, language) {
  if (!isValidNumber(distance)) {
    return "—";
  }

  if (distance < 1000) {
    return `${formatNumber(distance, language)} m`;
  }

  return `${formatNumber(distance / 1000, language, 2)} km`;
}

// 11. ĐỊNH DẠNG THỜI GIAN
// Thời gian đầu vào tính bằng giây.
function formatDuration(time, language) {
  const texts = getTexts(language);

  if (!isValidNumber(time)) {
    return "—";
  }

  if (time === 0) {
    return `0 ${texts.minute}`;
  }

  if (time < 60) {
    const seconds = Math.max(1, Math.round(time));

    return `${formatNumber(seconds, language)} ${texts.second}`;
  }

  if (time < 3600) {
    return `${formatNumber(time / 60, language, 1)} ${texts.minute}`;
  }

  // Hành trình dài được hiển thị theo giờ và phút.
  const totalMinutes = Math.round(time / 60);

  const hours = Math.floor(totalMinutes / 60);

  const minutes = totalMinutes % 60;

  const parts = [`${formatNumber(hours, language)} ${texts.hour}`];

  if (minutes > 0) {
    parts.push(`${formatNumber(minutes, language)} ${texts.minute}`);
  }

  return parts.join(" ");
}

// 12. ĐỊNH DẠNG TỶ LỆ PHẦN TRĂM
function formatPercentage(value, language) {
  if (!isValidNumber(value) || value > 100) {
    return "—";
  }

  return `${formatNumber(value, language, 1)}%`;
}

// 13. LẤY SỐ LIỆU HÀNH TRÌNH
function getTotalTime(result) {
  return getFirstValidNumber(
    result?.totalTrafficTime,

    result?.totalTime,
  );
}

function getStepDistance(step) {
  return getFirstValidNumber(
    step?.distance,

    step?.totalDistance,
  );
}

function getStepTime(step) {
  return getFirstValidNumber(
    step?.trafficTime,

    step?.totalTrafficTime,

    step?.time,

    step?.totalTime,
  );
}

// 14. TẠO PHẦN TỬ HTML
function createElement(tagName, className = "", content = "") {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }

  // Không chèn trực tiếp HTML từ dữ liệu OpenStreetMap.
  if (content !== null && content !== undefined) {
    element.textContent = String(content);
  }

  return element;
}

// 15. LẤY VĂN BẢN HỢP LỆ
function getValidText(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return "";
}

// 16. LẤY TÊN ĐỊA ĐIỂM
function getPlaceName(place, language) {
  const texts = getTexts(language);

  if (typeof place === "string") {
    return getValidText(place) || texts.unknownPlace;
  }

  if (!place || typeof place !== "object") {
    return texts.unknownPlace;
  }

  const preferredName =
    getLanguage(language) === "en" ? place.nameEn : place.nameVi;

  return (
    getValidText(
      preferredName,

      place.name,

      place.address,
    ) || texts.unknownPlace
  );
}

// 17. LẤY ĐỊA CHỈ
function getPlaceAddress(place) {
  return getValidText(place?.address);
}

// 18. LẤY SỐ TUYẾN XE BUÝT
function getRouteNumber(step) {
  const routeNumber = step?.routeNumber ?? step?.routeRef;

  if (routeNumber === null || routeNumber === undefined) {
    return "";
  }

  return String(routeNumber).trim();
}

// 19. LẤY TÊN PHƯƠNG TIỆN
function getVehicleName(vehicle, language) {
  const texts = getTexts(language);

  return supportedVehicles.has(vehicle) ? texts[vehicle] : texts.travel;
}

// 20. TÊN HƯỚNG DẪN DI CHUYỂN
function getTravelTitle(vehicle, language) {
  const texts = getTexts(language);

  const titles = {
    car: texts.travelCar,

    motorcycle: texts.travelMotorcycle,

    bicycle: texts.travelBicycle,

    walking: texts.travelWalking,

    bus: texts.ride,
  };

  return titles[vehicle] || texts.travel;
}

// 21. TÊN CHẾ ĐỘ TÌM ĐƯỜNG
function getRouteModeName(weight, language) {
  const texts = getTexts(language);

  if (weight === "distance") {
    return texts.shortestDistance;
  }

  if (weight === "time") {
    return texts.shortestTime;
  }

  return "";
}

// 22. LẤY ĐƯỜNG DẪN ICON
function getJourneyIconURL(type, category = null) {
  // Icon phương tiện.
  if (supportedVehicles.has(type)) {
    return `${VEHICLE_ICON_PATH}${type}.webp`;
  }

  // Icon đi bộ.
  if (type === "walk" || type === "transfer") {
    return `${VEHICLE_ICON_PATH}walking.webp`;
  }

  // Icon xe buýt.
  if (type === "ride") {
    return `${VEHICLE_ICON_PATH}bus.webp`;
  }

  // Icon điểm xuất phát.
  if (type === "start") {
    return `${MARKER_ICON_PATH}start.webp`;
  }

  // Icon điểm đến.
  if (type === "end") {
    return `${MARKER_ICON_PATH}destination.webp`;
  }

  // Icon điểm dừng trung gian.
  if (type === "stop") {
    if (supportedCategories.has(category)) {
      return `${CATEGORY_ICON_PATH}${category}.webp`;
    }

    return `${MARKER_ICON_PATH}stop.webp`;
  }

  return null;
}

// 23. TẠO ICON HÀNH TRÌNH
function createJourneyIcon(
  type,
  className = "journey-step-icon",
  category = null,
) {
  const container = createElement("span", className);

  container.dataset.iconType = type;

  container.setAttribute("aria-hidden", "true");

  const iconURL = getJourneyIconURL(
    type,

    category,
  );

  const fallbackIcon = journeyIcons[type] || "•";

  if (!iconURL) {
    container.textContent = fallbackIcon;

    return container;
  }

  const image = document.createElement("img");

  image.className = "journey-icon-image";

  image.alt = "";

  image.draggable = false;

  image.decoding = "async";

  // Dùng emoji dự phòng nếu tài nguyên WebP không tải được.
  image.addEventListener(
    "error",

    () => {
      container.textContent = fallbackIcon;
    },

    { once: true },
  );

  image.src = iconURL;

  container.appendChild(image);

  return container;
}

// 24. TẠO MỤC THỐNG KÊ
function createSummaryItem(label, value, type = "") {
  const item = createElement("div", "journey-summary-item");

  if (type) {
    item.dataset.metric = type;
  }

  const labelElement = createElement("span", "journey-summary-label", label);

  const valueElement = createElement("strong", "journey-summary-value", value);

  item.append(
    labelElement,

    valueElement,
  );

  return item;
}

// 25. TẠO TỔNG QUAN HÀNH TRÌNH
function createJourneySummary(result, language) {
  const texts = getTexts(language);

  const container = createElement(
    "div",
    "journey-summary journey-summary-primary",
  );

  container.append(
    createSummaryItem(
      texts.totalDistance,

      formatDistance(result.totalDistance, language),

      "distance",
    ),

    createSummaryItem(
      texts.totalTime,

      formatDuration(getTotalTime(result), language),

      "time",
    ),
  );

  return container;
}

// 26. TẠO THÔNG TIN PHƯƠNG TIỆN
function createJourneyMetadata(result, language) {
  const container = createElement("div", "journey-metadata");

  const vehicle = createElement(
    "span",
    "journey-metadata-item journey-metadata-vehicle",
    getVehicleName(result.vehicle, language),
  );

  container.appendChild(vehicle);

  const routeMode = getRouteModeName(result.weight, language);

  if (routeMode) {
    const mode = createElement(
      "span",
      "journey-metadata-item journey-metadata-mode",
      routeMode,
    );

    container.appendChild(mode);
  }

  return container;
}

// 27. ĐẾM ĐIỂM DỪNG TRUNG GIAN
function getIntermediateStopCount(result) {
  if (Array.isArray(result.intermediateStops)) {
    return result.intermediateStops.length;
  }

  if (Array.isArray(result.journeyPoints) && result.journeyPoints.length >= 2) {
    return result.journeyPoints.length - 2;
  }

  const count = result.summary?.intermediateStopCount;

  if (Number.isInteger(count) && count >= 0) {
    return count;
  }

  if (Array.isArray(result.steps)) {
    return result.steps.filter((step) => step?.type === "stop").length;
  }

  return 0;
}

// 28. ĐẾM SỐ CHẶNG HÀNH TRÌNH
function getJourneyLegCount(result) {
  if (Array.isArray(result.legs) && result.legs.length > 0) {
    return result.legs.length;
  }

  const count = result.summary?.legCount;

  if (Number.isInteger(count) && count > 0) {
    return count;
  }

  return getIntermediateStopCount(result) + 1;
}

// 29. TÍNH ĐỘ PHỦ HÌNH HỌC OSM
// Tỷ lệ tính trên số cạnh xe buýt thực sự được sử dụng trong hành trình.
function getJourneyGeometryCoverage(result) {
  const summary = result.summary || {};

  const geometryCount = summary.geometryRideCount;

  const fallbackCount = summary.fallbackRideCount;

  if (!isValidNumber(geometryCount) || !isValidNumber(fallbackCount)) {
    return null;
  }

  const total = geometryCount + fallbackCount;

  if (total === 0) {
    return null;
  }

  return (geometryCount / total) * 100;
}

// 30. TẠO THỐNG KÊ XE BUÝT
function createBusSummary(result, language) {
  const texts = getTexts(language);

  const summary = result.summary || {};

  const container = createElement(
    "div",
    "journey-summary journey-summary-secondary",
  );

  const items = [
    [
      texts.walkingDistance,
      summary.walkingDistance,
      formatDistance,
      "walking-distance",
    ],

    [texts.walkingTime, summary.walkingTime, formatDuration, "walking-time"],

    [texts.busDistance, summary.busDistance, formatDistance, "bus-distance"],

    [texts.busTime, summary.busTime, formatDuration, "bus-time"],

    [texts.waitingTime, summary.waitingTime, formatDuration, "waiting-time"],

    [
      texts.boardingCount,
      summary.boardingCount,
      formatNumber,
      "boarding-count",
    ],

    [
      texts.transferCount,
      summary.transferCount,
      formatNumber,
      "transfer-count",
    ],
  ];

  const stopCount = getIntermediateStopCount(result);

  if (stopCount > 0) {
    items.push(
      [texts.intermediateStops, stopCount, formatNumber, "stop-count"],

      [
        texts.reboardingCount,
        summary.reboardingAfterStopCount,
        formatNumber,
        "reboarding-count",
      ],

      [texts.legCount, getJourneyLegCount(result), formatNumber, "leg-count"],

      [texts.busLegCount, summary.busLegCount, formatNumber, "bus-leg-count"],

      [
        texts.walkingLegCount,
        summary.walkingLegCount,
        formatNumber,
        "walking-leg-count",
      ],
    );
  }

  for (const [label, value, formatter, type] of items) {
    // Không hiển thị số liệu nếu dữ liệu chưa được cung cấp.
    if (!isValidNumber(value)) {
      continue;
    }

    container.appendChild(
      createSummaryItem(
        label,

        formatter(value, language),

        type,
      ),
    );
  }

  return container;
}

// 31. TẠO THỐNG KÊ ĐƯỜNG BỘ
function createRoadSummary(result, language) {
  const texts = getTexts(language);

  const container = createElement(
    "div",
    "journey-summary journey-summary-secondary",
  );

  const stopCount = getIntermediateStopCount(result);

  // Không tạo thống kê dư thừa nếu hành trình không có điểm dừng.
  if (stopCount === 0) {
    return container;
  }

  container.append(
    createSummaryItem(
      texts.intermediateStops,

      formatNumber(stopCount, language),

      "stop-count",
    ),

    createSummaryItem(
      texts.legCount,

      formatNumber(getJourneyLegCount(result), language),

      "leg-count",
    ),
  );

  return container;
}

// 32. TẠO THÔNG TIN HÌNH HỌC OSM
function createGeometryInformation(result, language) {
  if (result.vehicle !== "bus") {
    return null;
  }

  const coverage = getJourneyGeometryCoverage(result);

  if (coverage === null) {
    return null;
  }

  const texts = getTexts(language);

  const container = createElement("div", "journey-geometry-information");

  const label = createElement(
    "span",
    "journey-geometry-label",
    texts.geometryCoverage,
  );

  const value = createElement(
    "strong",
    "journey-geometry-value",

    formatPercentage(coverage, language),
  );

  const progress = document.createElement("progress");

  progress.className = "journey-geometry-progress";

  progress.max = 100;

  progress.value = coverage;

  progress.setAttribute("aria-label", texts.geometryCoverage);

  container.append(
    label,

    value,

    progress,
  );

  return container;
}

// 33. CHUẨN HÓA ĐIỂM HÀNH TRÌNH
function normalizeJourneyPoint(point, type, index) {
  if (typeof point === "string") {
    return {
      name: point,
      type,
      order: index,
    };
  }

  return {
    ...(point || {}),
    type,
    order: index,
  };
}

// 34. LẤY DANH SÁCH ĐIỂM HÀNH TRÌNH
function getJourneyPoints(result) {
  let points;

  if (Array.isArray(result.journeyPoints) && result.journeyPoints.length >= 2) {
    points = result.journeyPoints;
  } else {
    const intermediateStops = Array.isArray(result.intermediateStops)
      ? result.intermediateStops
      : [];

    points = [
      result.start || result.startName,

      ...intermediateStops,

      result.end || result.endName,
    ];
  }

  return points.map((point, index) => {
    let type = "intermediate";

    if (index === 0) {
      type = "start";
    } else if (index === points.length - 1) {
      type = "end";
    }

    return normalizeJourneyPoint(point, type, index);
  });
}

// 35. LẤY TIÊU ĐỀ ĐIỂM HÀNH TRÌNH
function getJourneyPointTitle(point, language) {
  const texts = getTexts(language);

  if (point.type === "start") {
    return texts.start;
  }

  if (point.type === "end") {
    return texts.end;
  }

  return language === "en" ? `Stop ${point.order}` : `Điểm dừng ${point.order}`;
}

// 36. TẠO SỐ THỨ TỰ ĐIỂM DỪNG
function createStopNumber(index) {
  return createElement("span", "journey-stop-number", index);
}

// 37. TẠO NỘI DUNG ĐỊA ĐIỂM
function createPlaceInformation(point, language) {
  const container = createElement("div", "journey-place-information");

  const name = getPlaceName(point, language);

  const nameElement = createElement("strong", "journey-place-name", name);

  container.appendChild(nameElement);

  const address = getPlaceAddress(point);

  // Không lặp lại địa chỉ nếu tên địa điểm đã là địa chỉ.
  if (address && address.toLowerCase() !== name.toLowerCase()) {
    container.appendChild(
      createElement("span", "journey-place-address", address),
    );
  }

  return container;
}

// 38. TẠO ĐIỂM HÀNH TRÌNH
function createJourneyPoint(point, language) {
  const item = createElement("li", "journey-step journey-point");

  item.dataset.type = point.type;

  item.dataset.pointIndex = String(point.order);

  const iconType = point.type === "intermediate" ? "stop" : point.type;

  const icon = createJourneyIcon(iconType, "journey-step-icon", point.category);

  if (point.type === "intermediate") {
    icon.appendChild(createStopNumber(point.order));
  }

  const content = createElement("div", "journey-step-content");

  const title = createElement(
    "span",
    "journey-step-title",
    getJourneyPointTitle(point, language),
  );

  content.append(
    title,

    createPlaceInformation(point, language),
  );

  item.append(icon, content);

  return item;
}

// 39. TẠO THÔNG TIN DI CHUYỂN
function createMovementInformation(from, to, language) {
  const texts = getTexts(language);

  const container = createElement("div", "journey-movement-information");

  const locations = [
    {
      label: texts.from,
      value: from,
    },

    {
      label: texts.to,
      value: to,
    },
  ];

  for (const location of locations) {
    if (
      location.value === null ||
      location.value === undefined ||
      location.value === ""
    ) {
      continue;
    }

    const row = createElement("div", "journey-location-row");

    const label = createElement(
      "span",
      "journey-location-label",
      `${location.label}:`,
    );

    const name = createElement(
      "span",
      "journey-location-name",
      getPlaceName(location.value, language),
    );

    row.append(label, name);

    container.appendChild(row);
  }

  return container;
}

// 40. TẠO THÔNG SỐ CỦA CHẶNG
function createStepMetrics(step, language, options = {}) {
  const texts = getTexts(language);

  const container = createElement("div", "journey-step-metrics");

  const distance = getStepDistance(step);

  const time = getStepTime(step);

  if (options.showDistance !== false && isValidNumber(distance)) {
    const metric = createElement(
      "span",
      "journey-step-metric journey-step-distance",
      formatDistance(distance, language),
    );

    metric.title = texts.distance;

    container.appendChild(metric);
  }

  if (options.showTime !== false && isValidNumber(time)) {
    const metric = createElement(
      "span",
      "journey-step-metric journey-step-time",
      formatDuration(time, language),
    );

    metric.title = texts.duration;

    container.appendChild(metric);
  }

  return container;
}

// 41. TẠO NHÃN SỐ CHẶNG
function createLegLabel(legIndex, language) {
  const texts = getTexts(language);

  return createElement(
    "span",
    "journey-leg-label",
    `${texts.leg} ${legIndex + 1}`,
  );
}

// 42. TẠO CẢNH BÁO CHO ĐOẠN ĐƯỜNG
function createStepWarning(message) {
  const container = createElement("div", "journey-step-warning");

  const icon = createElement("span", "journey-warning-icon", "!");

  icon.setAttribute("aria-hidden", "true");

  const text = createElement("span", "journey-warning-text", message);

  container.append(icon, text);

  return container;
}

// 43. TẠO KHUNG HƯỚNG DẪN
function createStepContainer(type, iconType = type, category = null) {
  const item = createElement("li", "journey-step");

  item.dataset.type = type;

  const icon = createJourneyIcon(iconType, "journey-step-icon", category);

  const content = createElement("div", "journey-step-content");

  const header = createElement("div", "journey-step-header");

  content.appendChild(header);

  item.append(icon, content);

  return {
    item,
    icon,
    content,
    header,
  };
}

// 44. TẠO TIÊU ĐỀ HƯỚNG DẪN
function createStepTitle(title) {
  return createElement("strong", "journey-step-title", title);
}

// 45. GẮN CHỈ SỐ CHẶNG
function setStepLegIndex(item, legIndex) {
  if (Number.isInteger(legIndex) && legIndex >= 0) {
    item.dataset.legIndex = String(legIndex);
  }
}

// 46. CHUẨN BỊ CHẶNG ĐƯỜNG BỘ
function createRoadLeg(
  result,
  leg,
  from,
  to,
  legIndex,
  allowTotalFallback = false,
) {
  return {
    type: "travel",

    vehicle: result.vehicle,

    from,

    to,

    legIndex,

    distance: getFirstValidNumber(
      leg?.totalDistance,
      leg?.distance,
      allowTotalFallback ? result.totalDistance : undefined,
    ),

    time: getFirstValidNumber(
      leg?.totalTrafficTime,
      leg?.trafficTime,
      leg?.totalTime,
      leg?.time,
      allowTotalFallback ? getTotalTime(result) : undefined,
    ),

    isDistanceEstimated: leg?.isDistanceEstimated === true,
  };
}

// 47. LẤY CÁC CHẶNG ĐƯỜNG BỘ
function getRoadLegs(result, points) {
  const legs = [];

  const sourceLegs = Array.isArray(result.legs) ? result.legs : [];

  const legCount = points.length - 1;

  const hasMatchingLegs = sourceLegs.length === legCount;

  for (let index = 0; index < legCount; index++) {
    const leg = hasMatchingLegs
      ? sourceLegs[index]
      : sourceLegs.find((item) => item?.legIndex === index);

    legs.push(
      createRoadLeg(
        result,

        leg,

        points[index],

        points[index + 1],

        index,

        legCount === 1,
      ),
    );
  }

  return legs;
}

// 48. KIỂM TRA CHẶNG KHÔNG DI CHUYỂN
function isZeroMovement(step) {
  return getStepDistance(step) === 0 && getStepTime(step) === 0;
}

// 49. TẠO CHẶNG ĐƯỜNG BỘ
function createRoadTravelStep(step, language, showLegLabel = false) {
  const texts = getTexts(language);

  const vehicle = supportedVehicles.has(step.vehicle) ? step.vehicle : "travel";

  const { item, content, header } = createStepContainer("travel", vehicle);

  setStepLegIndex(item, step.legIndex);

  if (showLegLabel) {
    header.appendChild(createLegLabel(step.legIndex, language));
  }

  const title = isZeroMovement(step)
    ? texts.noMovement
    : getTravelTitle(vehicle, language);

  header.appendChild(createStepTitle(title));

  content.append(
    createMovementInformation(step.from, step.to, language),

    createStepMetrics(step, language),
  );

  if (step.isDistanceEstimated) {
    content.appendChild(createStepWarning(texts.estimatedStep));
  }

  return item;
}

// 50. TẠO DANH SÁCH ĐƯỜNG BỘ
function createRoadTimeline(result, language) {
  const timeline = createElement("ol", "journey-timeline");

  const points = getJourneyPoints(result);

  const legs = getRoadLegs(result, points);

  timeline.appendChild(createJourneyPoint(points[0], language));

  for (let index = 0; index < legs.length; index++) {
    const leg = legs[index];

    timeline.appendChild(createRoadTravelStep(leg, language, legs.length > 1));

    timeline.appendChild(createJourneyPoint(points[index + 1], language));
  }

  return timeline;
}

// 51. TẠO NHÃN TUYẾN XE BUÝT
function createBusRouteBadge(step, language) {
  const texts = getTexts(language);

  const routeNumber = getRouteNumber(step);

  if (!routeNumber) {
    return null;
  }

  const badge = createElement(
    "span",
    "journey-route-badge",
    `${texts.route} ${routeNumber}`,
  );

  badge.dataset.routeNumber = routeNumber;

  return badge;
}

// 52. TẠO TÊN TUYẾN XE BUÝT
function createBusRouteName(step) {
  const routeName = getValidText(step.routeName);

  if (!routeName) {
    return null;
  }

  return createElement("div", "journey-bus-route-name", routeName);
}

// 53. LẤY TIÊU ĐỀ HƯỚNG DẪN XE BUÝT
function getBusStepTitle(step, language) {
  const texts = getTexts(language);

  const titles = {
    walk: texts.walk,
    board: texts.board,
    ride: texts.ride,
    alight: texts.alight,
    transfer: texts.transfer,
    stop: texts.stop,
  };

  return titles[step.type] || texts.travel;
}

// 54. TẠO THÔNG TIN CHỜ XE
function createWaitingInformation(step, language) {
  const time = getStepTime(step);

  if (!isValidNumber(time)) {
    return null;
  }

  const texts = getTexts(language);

  const container = createElement("div", "journey-waiting-information");

  const label = createElement("span", "journey-waiting-label", texts.waiting);

  const value = createElement(
    "strong",
    "journey-waiting-value",
    formatDuration(time, language),
  );

  container.append(label, value);

  return container;
}

// 55. TẠO THÔNG TIN SỐ TRẠM
function createBusStopCount(step, language) {
  if (!Number.isInteger(step.stopCount) || step.stopCount <= 0) {
    return null;
  }

  const texts = getTexts(language);

  return createElement(
    "span",
    "journey-bus-stop-count",
    `${formatNumber(step.stopCount, language)} ${texts.stopCount}`,
  );
}

// 56. KIỂM TRA ĐOẠN XE BUÝT ƯỚC TÍNH
function isEstimatedBusStep(step) {
  return (
    step.type === "ride" &&
    (step.isDistanceEstimated === true ||
      step.geometrySource === "fallback" ||
      step.geometrySource === "mixed")
  );
}

// 57. TẠO HƯỚNG DẪN ĐI BỘ
function createWalkingStep(step, language) {
  const texts = getTexts(language);

  const type = step.type === "transfer" ? "transfer" : "walk";

  const { item, content, header } = createStepContainer(type);

  setStepLegIndex(item, step.legIndex);

  header.appendChild(createStepTitle(getBusStepTitle(step, language)));

  content.append(
    createMovementInformation(step.from, step.to, language),

    createStepMetrics(step, language),
  );

  if (step.isDistanceEstimated) {
    content.appendChild(createStepWarning(texts.estimatedStep));
  }

  return item;
}

// 58. TẠO HƯỚNG DẪN LÊN XE
function createBoardingStep(step, language) {
  const texts = getTexts(language);

  const { item, content, header } = createStepContainer("board");

  setStepLegIndex(item, step.legIndex);

  header.appendChild(createStepTitle(texts.board));

  const routeBadge = createBusRouteBadge(step, language);

  if (routeBadge) {
    header.appendChild(routeBadge);
  }

  const station = step.from || step.to;

  content.appendChild(
    createElement(
      "div",
      "journey-station-name",
      `${texts.station}: ${getPlaceName(station, language)}`,
    ),
  );

  const routeName = createBusRouteName(step);

  if (routeName) {
    content.appendChild(routeName);
  }

  const waitingInformation = createWaitingInformation(step, language);

  if (waitingInformation) {
    content.appendChild(waitingInformation);
  }

  return item;
}

// 59. TẠO HƯỚNG DẪN ĐI XE BUÝT
function createBusRideStep(step, language) {
  const texts = getTexts(language);

  const { item, content, header } = createStepContainer("ride");

  setStepLegIndex(item, step.legIndex);

  header.appendChild(createStepTitle(texts.ride));

  const routeBadge = createBusRouteBadge(step, language);

  if (routeBadge) {
    header.appendChild(routeBadge);
  }

  const routeName = createBusRouteName(step);

  if (routeName) {
    content.appendChild(routeName);
  }

  content.appendChild(createMovementInformation(step.from, step.to, language));

  const metrics = createStepMetrics(step, language);

  const stopCount = createBusStopCount(step, language);

  if (stopCount) {
    metrics.appendChild(stopCount);
  }

  content.appendChild(metrics);

  if (isEstimatedBusStep(step)) {
    item.dataset.estimated = "true";

    content.appendChild(createStepWarning(texts.estimatedStep));
  }

  return item;
}

// 60. TẠO HƯỚNG DẪN XUỐNG XE
function createAlightingStep(step, language) {
  const texts = getTexts(language);

  const { item, content, header } = createStepContainer("alight");

  setStepLegIndex(item, step.legIndex);

  header.appendChild(createStepTitle(texts.alight));

  const routeBadge = createBusRouteBadge(step, language);

  if (routeBadge) {
    header.appendChild(routeBadge);
  }

  const station = step.to || step.from;

  content.appendChild(
    createElement(
      "div",
      "journey-station-name",
      `${texts.station}: ${getPlaceName(station, language)}`,
    ),
  );

  return item;
}

// 61. LẤY ĐIỂM DỪNG TỪ HƯỚNG DẪN
function getIntermediatePointFromStep(step, points, fallbackIndex) {
  const intermediatePoints = points.slice(1, -1);

  // Ưu tiên đối chiếu ID.

  if (step.stopId !== undefined) {
    const matchedPoint = intermediatePoints.find(
      (point) => point.id === step.stopId,
    );

    if (matchedPoint) {
      return matchedPoint;
    }
  }

  // Mỗi điểm dừng nằm sau một chặng tương ứng.
  if (Number.isInteger(step.legIndex) && intermediatePoints[step.legIndex]) {
    return intermediatePoints[step.legIndex];
  }

  if (intermediatePoints[fallbackIndex]) {
    return intermediatePoints[fallbackIndex];
  }

  return normalizeJourneyPoint(
    {
      name: step.name || step.to || step.from,

      address: step.address,

      category: step.category,
    },

    "intermediate",

    fallbackIndex + 1,
  );
}

// 62. TẠO HƯỚNG DẪN GHÉ ĐỊA ĐIỂM
function createIntermediateVisitStep(point, language) {
  const texts = getTexts(language);

  const item = createJourneyPoint(point, language);

  item.classList.add("journey-visit-step");

  const content = item.querySelector(".journey-step-content");

  content.appendChild(
    createElement("span", "journey-visit-note", texts.stopDuration),
  );

  return item;
}

// 63. CHUẨN HÓA HƯỚNG DẪN XE BUÝT
function getBusJourneySteps(result) {
  if (Array.isArray(result.steps) && result.steps.length > 0) {
    return result.steps.filter((step) => step && typeof step === "object");
  }

  // Phương án dự phòng khi kết quả chỉ có dữ liệu từng chặng.
  if (!Array.isArray(result.legs)) {
    return [];
  }

  const points = getJourneyPoints(result);

  const steps = [];

  result.legs.forEach((leg, index) => {
    if (Array.isArray(leg?.steps)) {
      for (const step of leg.steps) {
        if (!step || step.type === "stop") {
          continue;
        }

        steps.push({
          ...step,
          legIndex: index,
        });
      }
    }

    // Chèn điểm dừng giữa các chặng.
    if (
      index < result.legs.length - 1 &&
      points[index + 1]?.type === "intermediate"
    ) {
      const point = points[index + 1];

      steps.push({
        type: "stop",

        stopId: point.id,

        name: point.name,

        legIndex: index,
      });
    }
  });

  return steps;
}

// 64. TẠO HƯỚNG DẪN XE BUÝT
function createBusJourneyStep(step, language) {
  switch (step.type) {
    case "walk":

    case "transfer":
      return createWalkingStep(step, language);

    case "board":
      return createBoardingStep(step, language);

    case "ride":
      return createBusRideStep(step, language);

    case "alight":
      return createAlightingStep(step, language);

    default:
      return null;
  }
}

// 65. TẠO DANH SÁCH XE BUÝT
function createBusTimeline(result, language) {
  const texts = getTexts(language);

  const timeline = createElement("ol", "journey-timeline journey-bus-timeline");

  const points = getJourneyPoints(result);

  const steps = getBusJourneySteps(result);

  const hasMultipleLegs = getJourneyLegCount(result) > 1;

  timeline.appendChild(createJourneyPoint(points[0], language));

  let previousLegIndex = null;

  let intermediateIndex = 0;

  for (const step of steps) {
    // Hiển thị điểm ghé trung gian.
    if (step.type === "stop") {
      const point = getIntermediatePointFromStep(
        step,
        points,
        intermediateIndex,
      );

      const visitStep = createIntermediateVisitStep(point, language);

      timeline.appendChild(visitStep);

      intermediateIndex++;

      continue;
    }

    // Bỏ qua đoạn đi bộ bằng 0.
    if (
      (step.type === "walk" || step.type === "transfer") &&
      isZeroMovement(step)
    ) {
      continue;
    }

    const item = createBusJourneyStep(step, language);

    if (!item) {
      continue;
    }

    const legIndex = Number.isInteger(step.legIndex) ? step.legIndex : 0;

    // Chỉ hiển thị nhãn chặng ở đầu mỗi chặng mới.
    if (hasMultipleLegs && legIndex !== previousLegIndex) {
      const header = item.querySelector(".journey-step-header");

      header.prepend(createLegLabel(legIndex, language));
    }

    previousLegIndex = legIndex;

    timeline.appendChild(item);
  }

  // Xử lý kết quả không cần di chuyển hoặc chưa có hướng dẫn chi tiết.
  if (steps.length === 0) {
    const { item, header } = createStepContainer("travel", "travel");

    const noMovement = result.totalDistance === 0 && getTotalTime(result) === 0;

    header.appendChild(
      createStepTitle(noMovement ? texts.noMovement : texts.noDetails),
    );

    timeline.appendChild(item);
  }

  timeline.appendChild(createJourneyPoint(points[points.length - 1], language));

  return timeline;
}

// 66. ĐÁNH SỐ HƯỚNG DẪN
function assignJourneyStepIndexes(timeline) {
  const items = timeline.querySelectorAll(".journey-step");

  items.forEach((item, index) => {
    item.dataset.stepIndex = String(index);
  });

  return items.length;
}

// 67. TẠO DANH SÁCH HÀNH TRÌNH
function createJourneyTimeline(result, language) {
  const timeline =
    result.vehicle === "bus"
      ? createBusTimeline(result, language)
      : createRoadTimeline(result, language);

  assignJourneyStepIndexes(timeline);

  return timeline;
}

// 68. KIỂM TRA HÌNH HỌC ƯỚC TÍNH
function hasEstimatedBusGeometry(result) {
  if (result.vehicle !== "bus") {
    return false;
  }

  if (
    isValidNumber(result.summary?.fallbackRideCount) &&
    result.summary.fallbackRideCount > 0
  ) {
    return true;
  }

  return getBusJourneySteps(result).some(isEstimatedBusStep);
}

// 69. THU THẬP GHI CHÚ HÀNH TRÌNH
function getJourneyNotes(result, language) {
  const texts = getTexts(language);

  const notes = new Set();

  if (result.vehicle === "bus") {
    notes.add(texts.estimatedBusTime);

    if (hasEstimatedBusGeometry(result)) {
      notes.add(texts.estimatedGeometry);
    }
  } else {
    notes.add(texts.estimatedTime);

    if (
      result.vehicle === "car" ||
      result.vehicle === "motorcycle" ||
      result.vehicle === "bicycle"
    ) {
      notes.add(texts.simulatedTraffic);
    }
  }

  if (getIntermediateStopCount(result) > 0) {
    notes.add(texts.stopDuration);
  }

  const hasEstimatedLocation = getJourneyPoints(result).some(
    (point) =>
      point.isLocationEstimated === true || point.isCenterCoordinate === true,
  );

  if (hasEstimatedLocation) {
    notes.add(texts.estimatedLocation);
  }

  return Array.from(notes);
}

// 70. TẠO GHI CHÚ HÀNH TRÌNH
function createJourneyNotes(result, language) {
  const notes = getJourneyNotes(result, language);

  const container = createElement("div", "journey-notes");

  const list = createElement("ul", "journey-note-list");

  for (const note of notes) {
    list.appendChild(createElement("li", "journey-note", note));
  }

  container.appendChild(list);

  return container;
}

// 71. KIỂM TRA KẾT QUẢ HÀNH TRÌNH
function isValidJourneyResult(result) {
  return (
    result &&
    typeof result === "object" &&
    isValidNumber(result.totalDistance) &&
    isValidNumber(getTotalTime(result))
  );
}

// 72. KIỂM TRA KHUNG HIỂN THỊ
function isValidContainer(container) {
  return container instanceof HTMLElement;
}

// 73. TẠO TIÊU ĐỀ HÀNH TRÌNH
function createJourneyHeader(result, language) {
  const texts = getTexts(language);

  const header = createElement("div", "journey-header");

  const heading = createElement("h3", "journey-title", texts.title);

  const icon = createJourneyIcon(result.vehicle, "journey-header-icon");

  header.append(heading, icon);

  return header;
}

// 74. TẠO NÚT MỞ CHI TIẾT
function createDetailsToggle(language, isExpanded) {
  const texts = getTexts(language);

  const button = createElement("button", "journey-details-toggle");

  button.type = "button";

  const label = createElement(
    "span",
    "journey-toggle-label",

    isExpanded ? texts.hideDetails : texts.showDetails,
  );

  const arrow = createElement("span", "journey-toggle-arrow", "⌄");

  arrow.setAttribute("aria-hidden", "true");

  button.setAttribute("aria-expanded", String(isExpanded));

  button.append(label, arrow);

  return button;
}

// 75. TẠO NỘI DUNG CHI TIẾT
function createJourneyDetailsContent(result, language) {
  const content = createElement("div", "journey-details-content");

  const summary =
    result.vehicle === "bus"
      ? createBusSummary(result, language)
      : createRoadSummary(result, language);

  if (summary.childElementCount > 0) {
    content.appendChild(summary);
  }

  const geometryInformation = createGeometryInformation(result, language);

  if (geometryInformation) {
    content.appendChild(geometryInformation);
  }

  const timeline = createJourneyTimeline(result, language);

  content.append(
    timeline,

    createJourneyNotes(result, language),
  );

  return content;
}

// 76. TẠO KHUNG TRẠNG THÁI GPS
function createNavigationInformation(language) {
  const texts = getTexts(language);

  const container = createElement("div", "journey-navigation-information");

  container.hidden = true;

  const heading = createElement("div", "journey-navigation-heading");

  const indicator = createElement("span", "journey-navigation-indicator");

  indicator.setAttribute("aria-hidden", "true");

  const title = createElement(
    "strong",
    "journey-navigation-title",
    texts.navigationActive,
  );

  title.setAttribute("role", "status");

  heading.append(indicator, title);

  const summary = createElement(
    "div",
    "journey-summary journey-navigation-summary",
  );

  summary.append(
    createSummaryItem(texts.remainingDistance, "—", "remaining-distance"),

    createSummaryItem(texts.remainingTime, "—", "remaining-time"),
  );

  container.append(heading, summary);

  return container;
}

// 77. TẠO TRẠNG THÁI HIỂN THỊ
function createJourneyState(result, language, isExpanded) {
  return {
    result,

    language,

    isExpanded,

    overview: null,

    toggleButton: null,

    detailsContent: null,

    detailsRendered: false,

    navigationInformation: null,

    stepElements: [],

    navigation: {
      active: false,

      arrived: false,

      currentStepIndex: null,

      remainingDistance: null,

      remainingTime: null,
    },
  };
}

// 78. LẤY TRẠNG THÁI HIỆN TẠI
function getJourneyState(container) {
  if (!isValidContainer(container)) {
    return null;
  }

  return journeyStates.get(container) || null;
}

// 79. TẠO NỘI DUNG KHI CẦN
// Chỉ tạo timeline và thống kê chi tiết khi người dùng mở.
// Giúp giảm số lượng phần tử DOM trong lần hiển thị ban đầu.
function ensureJourneyDetails(state) {
  if (state.detailsRendered) {
    return;
  }

  const content = createJourneyDetailsContent(state.result, state.language);

  state.detailsContent.replaceChildren(...Array.from(content.childNodes));

  state.stepElements = Array.from(
    state.detailsContent.querySelectorAll(".journey-step"),
  );

  state.detailsRendered = true;

  applyNavigationStepStates(state);
}

// 80. CẬP NHẬT TRẠNG THÁI ĐÓNG MỞ
function updateExpandedState(state, expanded) {
  const texts = getTexts(state.language);

  state.isExpanded = Boolean(expanded);

  if (state.isExpanded) {
    ensureJourneyDetails(state);
  }

  state.detailsContent.hidden = !state.isExpanded;

  state.overview.classList.toggle("is-expanded", state.isExpanded);

  state.toggleButton.setAttribute("aria-expanded", String(state.isExpanded));

  const label = state.toggleButton.querySelector(".journey-toggle-label");

  if (label) {
    label.textContent = state.isExpanded
      ? texts.hideDetails
      : texts.showDetails;
  }
}

// 81. TẠO KHUNG TỔNG QUAN
function createJourneyOverview(state) {
  const result = state.result;

  const language = state.language;

  const overview = createElement("section", "journey-overview");

  overview.dataset.vehicle = supportedVehicles.has(result.vehicle)
    ? result.vehicle
    : "unknown";

  overview.dataset.weight = result.weight === "time" ? "time" : "distance";

  overview.setAttribute("aria-label", getTexts(language).title);

  const header = createJourneyHeader(result, language);

  const metadata = createJourneyMetadata(result, language);

  const summary = createJourneySummary(result, language);

  const navigationInformation = createNavigationInformation(language);

  const toggleButton = createDetailsToggle(language, state.isExpanded);

  const detailsContent = createElement("div", "journey-details-content");

  detailsContent.hidden = true;

  state.overview = overview;

  state.toggleButton = toggleButton;

  state.detailsContent = detailsContent;

  state.navigationInformation = navigationInformation;

  toggleButton.addEventListener(
    "click",

    () => {
      updateExpandedState(state, !state.isExpanded);
    },
  );

  overview.append(
    header,

    metadata,

    summary,

    navigationInformation,

    toggleButton,

    detailsContent,
  );

  updateExpandedState(state, state.isExpanded);

  return overview;
}

// 82. XÓA CHI TIẾT HÀNH TRÌNH
export function clearJourneyDetails(container) {
  if (!isValidContainer(container)) {
    return;
  }

  const state = getJourneyState(container);

  if (state) {
    state.stepElements.length = 0;

    state.result = null;

    state.overview = null;

    state.toggleButton = null;

    state.detailsContent = null;

    state.navigationInformation = null;
  }

  container.replaceChildren();

  journeyStates.delete(container);
}

// 83. HIỂN THỊ CHI TIẾT HÀNH TRÌNH
export function displayJourneyDetails(
  container,
  result,
  language = "vi",
  options = {},
) {
  if (!isValidContainer(container)) {
    return null;
  }

  if (!isValidJourneyResult(result)) {
    clearJourneyDetails(container);

    console.warn("PochiMap - Kết quả hành trình không hợp lệ.");

    return null;
  }

  const normalizedLanguage = getLanguage(language);

  const previousState = getJourneyState(container);

  // Giữ trạng thái đóng mở khi cập nhật kết quả hành trình.
  const isExpanded =
    typeof options.expanded === "boolean"
      ? options.expanded
      : (previousState?.isExpanded ?? false);

  // Không tạo lại giao diện nếu kết quả và ngôn ngữ không đổi.
  if (
    previousState &&
    previousState.result === result &&
    previousState.language === normalizedLanguage &&
    previousState.overview?.parentNode === container &&
    options.force !== true
  ) {
    updateExpandedState(previousState, isExpanded);

    return previousState.overview;
  }

  const state = createJourneyState(result, normalizedLanguage, isExpanded);

  // Chỉ giữ trạng thái GPS khi vẫn sử dụng cùng một hành trình.
  if (
    previousState?.result === result &&
    options.preserveNavigation !== false
  ) {
    state.navigation = {
      ...previousState.navigation,
    };
  }

  const overview = createJourneyOverview(state);

  container.replaceChildren(overview);

  journeyStates.set(container, state);

  updateNavigationInformation(state);

  applyNavigationStepStates(state);

  return overview;
}

// 84. MỞ CHI TIẾT HÀNH TRÌNH
export function expandJourneyDetails(container) {
  const state = getJourneyState(container);

  if (!state) {
    return false;
  }

  updateExpandedState(state, true);

  return true;
}

// 85. THU GỌN CHI TIẾT HÀNH TRÌNH
export function collapseJourneyDetails(container) {
  const state = getJourneyState(container);

  if (!state) {
    return false;
  }

  updateExpandedState(state, false);

  return true;
}

// 86. KIỂM TRA TRẠNG THÁI ĐÓNG MỞ
export function isJourneyDetailsExpanded(container) {
  const state = getJourneyState(container);

  return Boolean(state?.isExpanded);
}

// 87. CẬP NHẬT NGÔN NGỮ
export function refreshJourneyLanguage(container, language = getLanguage()) {
  const state = getJourneyState(container);

  if (!state) {
    return null;
  }

  return displayJourneyDetails(
    container,

    state.result,

    language,

    {
      expanded: state.isExpanded,

      preserveNavigation: true,
    },
  );
}

// 88. LẤY CHỈ SỐ HƯỚNG DẪN
function normalizeStepIndex(value) {
  return Number.isInteger(value) && value >= 0 ? value : null;
}

// 89. CẬP NHẬT TRẠNG THÁI HƯỚNG DẪN
function applyNavigationStepStates(state) {
  if (!state.detailsRendered) {
    return;
  }

  const navigation = state.navigation;

  const currentIndex = navigation.currentStepIndex;

  const texts = getTexts(state.language);

  for (let index = 0; index < state.stepElements.length; index++) {
    const item = state.stepElements[index];

    let status = "";

    if (navigation.arrived) {
      status = "completed";
    } else if (navigation.active && currentIndex !== null) {
      if (index < currentIndex) {
        status = "completed";
      } else if (index === currentIndex) {
        status = "current";
      } else {
        status = "upcoming";
      }
    }

    item.classList.toggle("is-completed", status === "completed");

    item.classList.toggle("is-current", status === "current");

    item.classList.toggle("is-upcoming", status === "upcoming");

    if (status) {
      item.dataset.navigationStatus = status;
    } else {
      delete item.dataset.navigationStatus;
    }

    if (status === "current") {
      item.setAttribute("aria-current", "step");
    } else {
      item.removeAttribute("aria-current");
    }

    updateStepStatusLabel(item, status, texts);
  }
}

// 90. TẠO NHÃN TRẠNG THÁI HƯỚNG DẪN
function updateStepStatusLabel(item, status, texts) {
  let label = item.querySelector(".journey-step-status");

  const labels = {
    completed: texts.completedStep,

    current: texts.currentStep,

    upcoming: texts.upcomingStep,
  };

  if (!status) {
    label?.remove();

    return;
  }

  const text = labels[status];

  if (!text) {
    return;
  }

  if (!label) {
    label = createElement("span", "journey-step-status");

    const content = item.querySelector(".journey-step-content");

    content?.appendChild(label);
  }

  if (label.textContent !== text) {
    label.textContent = text;
  }

  label.dataset.status = status;
}

// 91. CẬP NHẬT GIÁ TRỊ THỐNG KÊ
function updateMetricValue(container, metric, value) {
  const element = container.querySelector(
    `[data-metric="${metric}"] .journey-summary-value`,
  );

  if (element && element.textContent !== value) {
    element.textContent = value;
  }
}

// 92. CẬP NHẬT THÔNG TIN GPS
function updateNavigationInformation(state) {
  const container = state.navigationInformation;

  if (!container) {
    return;
  }

  const navigation = state.navigation;

  const texts = getTexts(state.language);

  container.hidden = !navigation.active && !navigation.arrived;

  container.classList.toggle("is-arrived", navigation.arrived);

  const title = container.querySelector(".journey-navigation-title");

  const titleText = navigation.arrived ? texts.arrived : texts.navigationActive;

  if (title && title.textContent !== titleText) {
    title.textContent = titleText;
  }

  updateMetricValue(
    container,

    "remaining-distance",

    formatDistance(navigation.remainingDistance, state.language),
  );

  updateMetricValue(
    container,

    "remaining-time",

    formatDuration(navigation.remainingTime, state.language),
  );
}

// 93. CUỘN ĐẾN HƯỚNG DẪN HIỆN TẠI
function scrollToCurrentStep(state) {
  if (!state.isExpanded || !state.detailsRendered) {
    return;
  }

  const index = state.navigation.currentStepIndex;

  if (index === null) {
    return;
  }

  const item = state.stepElements[index];

  if (!item) {
    return;
  }

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  item.scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",

    block: "nearest",

    inline: "nearest",
  });
}

// 94. BẮT ĐẦU HIỂN THỊ DẪN ĐƯỜNG
export function startJourneyNavigation(container, options = {}) {
  const state = getJourneyState(container);

  if (!state) {
    return false;
  }

  state.navigation = {
    active: true,

    arrived: false,

    currentStepIndex: normalizeStepIndex(options.currentStepIndex),

    remainingDistance: state.result.totalDistance,

    remainingTime: getTotalTime(state.result),
  };

  if (options.expand === true) {
    updateExpandedState(state, true);
  }

  updateNavigationInformation(state);

  applyNavigationStepStates(state);

  return true;
}

// 95. CẬP NHẬT TIẾN ĐỘ DẪN ĐƯỜNG
export function updateJourneyNavigation(container, updates = {}) {
  const state = getJourneyState(container);

  if (!state || !state.navigation.active) {
    return false;
  }

  const navigation = state.navigation;

  const previousIndex = navigation.currentStepIndex;

  if (isValidNumber(updates.remainingDistance)) {
    navigation.remainingDistance = updates.remainingDistance;
  }

  if (isValidNumber(updates.remainingTime)) {
    navigation.remainingTime = updates.remainingTime;
  }

  if (Object.hasOwn(updates, "currentStepIndex")) {
    navigation.currentStepIndex = normalizeStepIndex(updates.currentStepIndex);
  }

  // Chỉ cập nhật các số liệu GPS thay vì tạo lại toàn bộ DOM.
  updateNavigationInformation(state);

  // Chỉ cập nhật timeline khi chỉ số hướng dẫn thay đổi.
  if (previousIndex !== navigation.currentStepIndex) {
    applyNavigationStepStates(state);

    if (updates.scrollToStep === true) {
      scrollToCurrentStep(state);
    }
  }

  return true;
}

// 96. HOÀN THÀNH DẪN ĐƯỜNG
export function completeJourneyNavigation(container) {
  const state = getJourneyState(container);

  if (!state) {
    return false;
  }

  state.navigation.active = false;

  state.navigation.arrived = true;

  state.navigation.remainingDistance = 0;

  state.navigation.remainingTime = 0;

  state.navigation.currentStepIndex = null;

  updateNavigationInformation(state);

  applyNavigationStepStates(state);

  return true;
}

// 97. DỪNG HIỂN THỊ DẪN ĐƯỜNG
export function stopJourneyNavigation(container) {
  const state = getJourneyState(container);

  if (!state) {
    return false;
  }

  state.navigation = {
    active: false,

    arrived: false,

    currentStepIndex: null,

    remainingDistance: null,

    remainingTime: null,
  };

  updateNavigationInformation(state);

  applyNavigationStepStates(state);

  return true;
}

// 98. LẤY TRẠNG THÁI DẪN ĐƯỜNG
export function getJourneyNavigationState(container) {
  const state = getJourneyState(container);

  if (!state) {
    return null;
  }

  return {
    ...state.navigation,
  };
}

// 99. LẤY DANH SÁCH HƯỚNG DẪN
export function getJourneyDisplaySteps(container) {
  const state = getJourneyState(container);

  if (!state) {
    return [];
  }

  ensureJourneyDetails(state);

  return state.stepElements.map((item, index) => ({
    index,

    type: item.dataset.type || "unknown",

    legIndex:
      item.dataset.legIndex !== undefined
        ? Number(item.dataset.legIndex)
        : null,

    pointIndex:
      item.dataset.pointIndex !== undefined
        ? Number(item.dataset.pointIndex)
        : null,

    title: item.querySelector(".journey-step-title")?.textContent || "",
  }));
}

// 100. THỐNG KÊ HIỂN THỊ HÀNH TRÌNH
export function getJourneyDisplayStats(container) {
  const state = getJourneyState(container);

  if (!state) {
    return {
      hasJourney: false,

      isExpanded: false,

      detailsRendered: false,

      stepCount: 0,

      domElementCount: 0,

      navigationActive: false,
    };
  }

  return {
    hasJourney: true,

    vehicle: state.result.vehicle,

    language: state.language,

    isExpanded: state.isExpanded,

    detailsRendered: state.detailsRendered,

    stepCount: state.stepElements.length,

    domElementCount: state.overview.querySelectorAll("*").length + 1,

    navigationActive: state.navigation.active,

    arrived: state.navigation.arrived,
  };
}