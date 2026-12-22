// POCHIMAP - GPS NAVIGATION
// Module hỗ trợ dẫn đường
import { calculateDistance } from "../data/osmGraph.js";
import { updateUserLocation } from "./map.js";
import { setNavigationRotation } from "./map.js";

// 1. CẤU HÌNH GPS
const GPS_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 5000,
};

// Độ chính xác GPS tối đa được sử dụng để xác định tiến độ.
const MAX_GPS_ACCURACY = 50;

// Khoảng cách di chuyển tối thiểu để xác định hướng.
const MIN_HEADING_DISTANCE = 8;

// Khoảng thời gian tối thiểu giữa hai lần cập nhật tiến độ.
const MIN_UPDATE_INTERVAL = 1000;

// 2. CẤU HÌNH TUYẾN ĐƯỜNG
// Đơn vị khoảng cách: mét.
const MIN_OFF_ROUTE_DISTANCE = 35;

const MAX_OFF_ROUTE_DISTANCE = 100;

const OFF_ROUTE_CONFIRMATIONS = 3;

const REROUTE_COOLDOWN = 20000;

const ARRIVAL_DISTANCE = 25;

const STOP_ARRIVAL_DISTANCE = 30;

const ARRIVAL_CONFIRMATIONS = 2;

const TURN_NOTICE_DISTANCE = 100;

const TURN_IMMEDIATE_DISTANCE = 25;

const MIN_TURN_ANGLE = 30;

const SHARP_TURN_ANGLE = 120;

const U_TURN_ANGLE = 160;

// 3. PHƯƠNG TIỆN HỖ TRỢ
const supportedVehicles = new Set([
  "motorcycle",
  "car",
  "bicycle",
  "walking",
  "bus",
]);

// 4. CHẾ ĐỘ TÌM ĐƯỜNG
const supportedWeights = new Set(["distance", "time", "trafficTime"]);

// 5. CÁC SỰ KIỆN DẪN ĐƯỜNG
const NAVIGATION_CHANGE_EVENT = "pochimap:navigationchange";

const NAVIGATION_POSITION_EVENT = "pochimap:navigationposition";

const NAVIGATION_INSTRUCTION_EVENT = "pochimap:navigationinstruction";

const NAVIGATION_REROUTE_EVENT = "pochimap:navigationreroute";

const NAVIGATION_STOP_EVENT = "pochimap:navigationstop";

const NAVIGATION_ARRIVAL_EVENT = "pochimap:navigationarrival";

const NAVIGATION_ERROR_EVENT = "pochimap:navigationerror";

// 6. NỘI DUNG SONG NGỮ
const navigationTexts = {
  vi: {
    navigation: "Dẫn đường",

    start: "Bắt đầu dẫn đường",

    stop: "Kết thúc dẫn đường",

    pause: "Tạm dừng",

    resume: "Tiếp tục dẫn đường",

    waitingGPS: "Pochi đang xác định vị trí của bạn...",

    gpsReady: "Đã xác định vị trí.",

    gpsWeak: "Tín hiệu GPS chưa đủ chính xác.",

    gpsUnavailable: "Không thể xác định vị trí hiện tại.",

    gpsUnsupported: "Thiết bị không hỗ trợ định vị GPS.",

    gpsDenied: "Bạn chưa cấp quyền truy cập vị trí.",

    gpsTimeout: "Định vị mất quá nhiều thời gian.",

    secureContextRequired: "Chức năng GPS yêu cầu kết nối an toàn HTTPS.",

    routeRequired: "Bạn hãy tìm đường trước khi bắt đầu dẫn đường nhé!",

    invalidRoute: "Tuyến đường hiện tại không hợp lệ.",

    continueStraight: "Tiếp tục đi thẳng",

    turnLeft: "Rẽ trái",

    turnRight: "Rẽ phải",

    slightLeft: "Chếch sang trái",

    slightRight: "Chếch sang phải",

    sharpLeft: "Rẽ gấp sang trái",

    sharpRight: "Rẽ gấp sang phải",

    uTurn: "Quay đầu theo tuyến đường nếu được phép",

    followRoute: "Tiếp tục đi theo tuyến đường",

    approachTurn: "Chuẩn bị chuyển hướng",

    offRoute: "Bạn đang đi lệch tuyến đường.",

    rerouting: "Pochi đang tìm lại đường cho bạn...",

    rerouteSuccess: "Đã cập nhật tuyến đường mới.",

    rerouteFailed: "Chưa thể tìm lại tuyến đường.",

    remainingDistance: "Khoảng cách còn lại",

    remainingTime: "Thời gian còn lại",

    estimatedTime: "Thời gian dự kiến",

    nextStop: "Điểm dừng tiếp theo",

    stopReached: "Bạn đã đến điểm dừng.",

    continueJourney: "Tiếp tục hành trình",

    approachingDestination: "Bạn sắp đến điểm đến.",

    arrived: "Bạn đã đến nơi rồi!",

    journeyCompleted: "Pochi chúc bạn có một ngày vui vẻ!",

    navigationStopped: "Đã kết thúc dẫn đường.",

    navigationPaused: "Đã tạm dừng dẫn đường.",

    navigationResumed: "Đã tiếp tục dẫn đường.",

    followLocation: "Theo dõi vị trí",

    unknownError: "Đã xảy ra lỗi khi dẫn đường.",
  },

  en: {
    navigation: "Navigation",

    start: "Start navigation",

    stop: "End navigation",

    pause: "Pause",

    resume: "Resume navigation",

    waitingGPS: "Pochi is finding your location...",

    gpsReady: "Your location has been found.",

    gpsWeak: "GPS accuracy is currently low.",

    gpsUnavailable: "Unable to determine your current location.",

    gpsUnsupported: "Your device does not support geolocation.",

    gpsDenied: "Location access has not been granted.",

    gpsTimeout: "The location request timed out.",

    secureContextRequired: "GPS requires a secure HTTPS connection.",

    routeRequired: "Please find a route before starting navigation!",

    invalidRoute: "The current route is invalid.",

    continueStraight: "Continue straight",

    turnLeft: "Turn left",

    turnRight: "Turn right",

    slightLeft: "Bear left",

    slightRight: "Bear right",

    sharpLeft: "Turn sharply left",

    sharpRight: "Turn sharply right",

    uTurn: "Make a U-turn along the route if permitted",

    followRoute: "Continue following the route",

    approachTurn: "Prepare to turn",

    offRoute: "You are moving away from the route.",

    rerouting: "Pochi is finding a new route for you...",

    rerouteSuccess: "Your route has been updated.",

    rerouteFailed: "Unable to find a new route.",

    remainingDistance: "Remaining distance",

    remainingTime: "Remaining time",

    estimatedTime: "Estimated time",

    nextStop: "Next stop",

    stopReached: "You have reached your stop.",

    continueJourney: "Continue your journey",

    approachingDestination: "You are approaching your destination.",

    arrived: "You have arrived!",

    journeyCompleted: "Pochi wishes you a wonderful day!",

    navigationStopped: "Navigation has ended.",

    navigationPaused: "Navigation has been paused.",

    navigationResumed: "Navigation has resumed.",

    followLocation: "Follow location",

    unknownError: "A navigation error occurred.",
  },
};

// 7. TRẠNG THÁI MẶC ĐỊNH
function createNavigationState() {
  return {
    status: "idle",

    active: false,

    paused: false,

    arrived: false,

    vehicle: "motorcycle",

    weight: "distance",

    followLocation: true,

    position: null,

    previousPosition: null,

    heading: null,

    speed: null,

    accuracy: null,

    totalDistance: 0,

    totalTime: 0,

    traveledDistance: 0,

    remainingDistance: 0,

    remainingTime: 0,

    distanceToRoute: null,

    routeProgress: 0,

    currentSegmentIndex: -1,

    currentLegIndex: 0,

    currentStepIndex: 0,

    nextStopIndex: 0,

    completedStops: [],

    instruction: null,

    offRoute: false,

    rerouting: false,

    startedAt: null,

    updatedAt: null,

    arrivedAt: null,

    errorCode: null,

    message: "",
  };
}

// 8. TRẠNG THÁI MODULE
let navigationState = createNavigationState();

let navigationRoute = null;

let navigationWatchId = null;

let navigationSessionId = 0;

let lastPositionUpdate = 0;

let lastRerouteTime = 0;

let offRouteCount = 0;

let arrivalCount = 0;

let stopArrivalCount = 0;

let rerouteRequestId = 0;

let rerouteHandler = null;

let rerouteController = null;

let navigationEventController = null;

let navigationElements = {};

let isNavigationInitialized = false;

// 9. LẤY NGÔN NGỮ HIỆN TẠI
function getCurrentLanguage() {
  return document.documentElement.lang === "en" ? "en" : "vi";
}

// 10. LẤY NỘI DUNG SONG NGỮ
function getTexts(language = getCurrentLanguage()) {
  return navigationTexts[language === "en" ? "en" : "vi"];
}

// 11. GIỚI HẠN GIÁ TRỊ
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// 12. CHUYỂN ĐỘ SANG RADIAN
function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

// 13. CHUYỂN RADIAN SANG ĐỘ
function toDegrees(radians) {
  return (radians * 180) / Math.PI;
}

// 14. KIỂM TRA TỌA ĐỘ
function isValidCoordinates(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

// 15. CHUẨN HÓA TỌA ĐỘ
function normalizeCoordinate(value) {
  if (!value) {
    return null;
  }

  const latitude = Array.isArray(value)
    ? value[0]
    : (value.latitude ?? value.lat);

  const longitude = Array.isArray(value)
    ? value[1]
    : (value.longitude ?? value.lon ?? value.lng);

  if (!isValidCoordinates(latitude, longitude)) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

// 16. TÍNH KHOẢNG CÁCH
function getCoordinateDistance(first, second) {
  const start = normalizeCoordinate(first);

  const end = normalizeCoordinate(second);

  if (!start || !end) {
    return Infinity;
  }

  return calculateDistance(
    start.latitude,
    start.longitude,
    end.latitude,
    end.longitude,
  );
}

// 17. CHUẨN HÓA GÓC
function normalizeHeading(value) {
  if (!Number.isFinite(value)) {
    return null;
  }

  return ((value % 360) + 360) % 360;
}

// 18. TÍNH HƯỚNG GIỮA HAI ĐIỂM
export function calculateBearing(first, second) {
  const start = normalizeCoordinate(first);

  const end = normalizeCoordinate(second);

  if (!start || !end) {
    return null;
  }

  if (getCoordinateDistance(start, end) < 0.01) {
    return null;
  }

  const latitude1 = toRadians(start.latitude);

  const latitude2 = toRadians(end.latitude);

  const longitudeDifference = toRadians(end.longitude - start.longitude);

  const y = Math.sin(longitudeDifference) * Math.cos(latitude2);

  const x =
    Math.cos(latitude1) * Math.sin(latitude2) -
    Math.sin(latitude1) * Math.cos(latitude2) * Math.cos(longitudeDifference);

  return normalizeHeading(toDegrees(Math.atan2(y, x)));
}

// 19. TÍNH ĐỘ THAY ĐỔI HƯỚNG
export function calculateTurnAngle(previousHeading, nextHeading) {
  const previous = normalizeHeading(previousHeading);

  const next = normalizeHeading(nextHeading);

  if (previous === null || next === null) {
    return null;
  }

  return ((next - previous + 540) % 360) - 180;
}

// 20. CHUẨN HÓA VỊ TRÍ GPS
function normalizeGPSPosition(position) {
  const coordinates = position?.coords;

  if (!coordinates) {
    return null;
  }

  const latitude = coordinates.latitude;

  const longitude = coordinates.longitude;

  if (!isValidCoordinates(latitude, longitude)) {
    return null;
  }

  const accuracy =
    Number.isFinite(coordinates.accuracy) && coordinates.accuracy >= 0
      ? coordinates.accuracy
      : null;

  const speed =
    Number.isFinite(coordinates.speed) && coordinates.speed >= 0
      ? coordinates.speed
      : null;

  const heading =
    Number.isFinite(coordinates.heading) &&
    coordinates.heading >= 0 &&
    coordinates.heading < 360
      ? coordinates.heading
      : null;

  const timestamp =
    Number.isFinite(position.timestamp) && position.timestamp > 0
      ? position.timestamp
      : Date.now();

  return {
    latitude,

    longitude,

    accuracy,

    speed,

    heading,

    timestamp,
  };
}

// 21. KIỂM TRA ĐỘ CHÍNH XÁC GPS
function isAccurateGPSPosition(position) {
  return Boolean(
    position &&
    Number.isFinite(position.accuracy) &&
    position.accuracy <= MAX_GPS_ACCURACY,
  );
}

// 22. KIỂM TRA VỊ TRÍ GPS MỚI
function isFreshGPSPosition(position) {
  if (!position) {
    return false;
  }

  const age = Date.now() - position.timestamp;

  return age >= -1000 && age <= 15000;
}

// 23. XÁC ĐỊNH HƯỚNG DI CHUYỂN
function resolveMovementHeading(position, previousPosition) {
  if (!position) {
    return navigationState.heading;
  }

  // Ưu tiên hướng GPS khi người dùng đang di chuyển.
  if (
    Number.isFinite(position.heading) &&
    Number.isFinite(position.speed) &&
    position.speed >= 1 &&
    isAccurateGPSPosition(position)
  ) {
    return normalizeHeading(position.heading);
  }

  if (
    !previousPosition ||
    !isAccurateGPSPosition(position) ||
    !isAccurateGPSPosition(previousPosition)
  ) {
    return navigationState.heading;
  }

  const distance = getCoordinateDistance(previousPosition, position);

  const requiredDistance = Math.max(
    MIN_HEADING_DISTANCE,

    (position.accuracy + previousPosition.accuracy) / 2,
  );

  if (distance < requiredDistance) {
    return navigationState.heading;
  }

  return (
    calculateBearing(previousPosition, position) ?? navigationState.heading
  );
}

// 24. XÁC ĐỊNH TỐC ĐỘ DI CHUYỂN
function resolveMovementSpeed(position, previousPosition) {
  if (!position) {
    return null;
  }

  // GPS cung cấp tốc độ theo m/s.
  if (Number.isFinite(position.speed) && position.speed >= 0) {
    return position.speed;
  }

  if (
    !previousPosition ||
    !isAccurateGPSPosition(position) ||
    !isAccurateGPSPosition(previousPosition)
  ) {
    return null;
  }

  const elapsedTime = (position.timestamp - previousPosition.timestamp) / 1000;

  if (elapsedTime < 1 || elapsedTime > 30) {
    return null;
  }

  const distance = getCoordinateDistance(previousPosition, position);

  const uncertainty = Math.max(position.accuracy, previousPosition.accuracy);

  if (distance <= uncertainty) {
    return null;
  }

  const speed = distance / elapsedTime;

  // Loại bỏ tốc độ bất thường do GPS nhảy vị trí.
  return Number.isFinite(speed) && speed <= 60 ? speed : null;
}

// 25. KIỂM TRA PHƯƠNG TIỆN
function normalizeVehicle(vehicle) {
  return supportedVehicles.has(vehicle) ? vehicle : "motorcycle";
}

// 26. KIỂM TRA TRỌNG SỐ
function normalizeWeight(weight) {
  return supportedWeights.has(weight) ? weight : "distance";
}

// 27. SAO CHÉP VỊ TRÍ
function clonePosition(position) {
  return position ? { ...position } : null;
}

// 28. LẤY TRẠNG THÁI DẪN ĐƯỜNG
export function getNavigationState() {
  return {
    ...navigationState,

    position: clonePosition(navigationState.position),

    previousPosition: clonePosition(navigationState.previousPosition),

    completedStops: [...navigationState.completedStops],

    instruction: navigationState.instruction
      ? {
          ...navigationState.instruction,
        }
      : null,
  };
}

// 29. KIỂM TRA ĐANG DẪN ĐƯỜNG
export function isNavigationActive() {
  return navigationState.active;
}

// 30. KIỂM TRA ĐANG TẠM DỪNG
export function isNavigationPaused() {
  return navigationState.paused;
}

// 31. KIỂM TRA ĐÃ ĐẾN ĐÍCH
export function hasNavigationArrived() {
  return navigationState.arrived;
}

// 32. KIỂM TRA ĐANG TÌM LẠI ĐƯỜNG
export function isNavigationRerouting() {
  return navigationState.rerouting;
}

// 33. KIỂM TRA ĐANG THEO DÕI GPS
export function isGPSWatching() {
  return navigationWatchId !== null;
}

// 34. KIỂM TRA THIẾT BỊ HỖ TRỢ GPS
export function isGeolocationSupported() {
  return Boolean(
    navigator.geolocation &&
    typeof navigator.geolocation.watchPosition === "function",
  );
}

// 35. KIỂM TRA KẾT NỐI AN TOÀN
function isSecureNavigationContext() {
  return window.isSecureContext === true;
}

// 36. KIỂM TRA KHẢ NĂNG DẪN ĐƯỜNG
export function getNavigationAvailability() {
  const texts = getTexts();

  if (!isSecureNavigationContext()) {
    return {
      available: false,

      code: "insecure-context",

      message: texts.secureContextRequired,
    };
  }

  if (!isGeolocationSupported()) {
    return {
      available: false,

      code: "gps-unsupported",

      message: texts.gpsUnsupported,
    };
  }

  return {
    available: true,

    code: null,

    message: "",
  };
}

// 37. KIỂM TRA QUYỀN GPS
export async function getLocationPermission() {
  if (!isGeolocationSupported()) {
    return "unsupported";
  }

  if (!navigator.permissions?.query) {
    return "unknown";
  }

  try {
    const result = await navigator.permissions.query({
      name: "geolocation",
    });

    return result.state;
  } catch {
    return "unknown";
  }
}

// 38. XỬ LÝ THÔNG BÁO LỖI GPS
function getNavigationErrorMessage(code, language = getCurrentLanguage()) {
  const texts = getTexts(language);

  switch (code) {
    case 1:
    case "permission-denied":
      return texts.gpsDenied;

    case 2:
    case "position-unavailable":
      return texts.gpsUnavailable;

    case 3:
    case "timeout":
      return texts.gpsTimeout;

    case "gps-unsupported":
      return texts.gpsUnsupported;

    case "insecure-context":
      return texts.secureContextRequired;

    case "route-required":
      return texts.routeRequired;

    case "invalid-route":
      return texts.invalidRoute;

    case "reroute-failed":
      return texts.rerouteFailed;

    default:
      return texts.unknownError;
  }
}

// 39. PHÁT SỰ KIỆN DẪN ĐƯỜNG
function dispatchNavigationEvent(eventName, detail = {}) {
  document.dispatchEvent(
    new CustomEvent(
      eventName,

      {
        detail: {
          ...detail,

          state: getNavigationState(),
        },
      },
    ),
  );
}

// 40. CẬP NHẬT TRẠNG THÁI
let navigationRotationEnabled = false;

function updateNavigationState(updates, source = "navigation", notify = true) {
  navigationState = {
    ...navigationState,
    ...updates,
    updatedAt: Date.now(),
  };

  // Đồng bộ chế độ xoay với trạng thái dẫn đường
  const shouldRotate =
    navigationState.active &&
    !navigationState.paused &&
    !navigationState.arrived &&
    navigationState.followLocation;

  if (shouldRotate !== navigationRotationEnabled) {
    navigationRotationEnabled = shouldRotate;
    setNavigationRotation(shouldRotate);
  }

  if (notify) {
    dispatchNavigationEvent(NAVIGATION_CHANGE_EVENT, { source });
  }
}

// 41. PHÁT SỰ KIỆN LỖI
function dispatchNavigationError(code, source = "navigation") {
  const message = getNavigationErrorMessage(code);

  updateNavigationState(
    {
      errorCode: code,

      message,
    },

    source,
  );

  dispatchNavigationEvent(
    NAVIGATION_ERROR_EVENT,

    {
      code,

      message,

      source,
    },
  );
}

// 42. ĐĂNG KÝ THEO DÕI SỰ KIỆN
function subscribeNavigationEvent(eventName, callback) {
  if (typeof callback !== "function") {
    return () => {};
  }

  const handler = (event) => {
    callback(event.detail);
  };

  document.addEventListener(
    eventName,

    handler,
  );

  return () => {
    document.removeEventListener(
      eventName,

      handler,
    );
  };
}

// 43. THEO DÕI TRẠNG THÁI
export function subscribeNavigationChange(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_CHANGE_EVENT,

    callback,
  );
}

// 44. THEO DÕI VỊ TRÍ
export function subscribeNavigationPosition(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_POSITION_EVENT,

    callback,
  );
}

// 45. THEO DÕI HƯỚNG DẪN
export function subscribeNavigationInstruction(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_INSTRUCTION_EVENT,

    callback,
  );
}

// 46. THEO DÕI TÌM LẠI ĐƯỜNG
export function subscribeNavigationReroute(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_REROUTE_EVENT,

    callback,
  );
}

// 47. THEO DÕI ĐIỂM DỪNG
export function subscribeNavigationStop(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_STOP_EVENT,

    callback,
  );
}

// 48. THEO DÕI ĐẾN ĐÍCH
export function subscribeNavigationArrival(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_ARRIVAL_EVENT,

    callback,
  );
}

// 49. THEO DÕI LỖI
export function subscribeNavigationError(callback) {
  return subscribeNavigationEvent(
    NAVIGATION_ERROR_EVENT,

    callback,
  );
}

// 50. TẠO PHIÊN DẪN ĐƯỜNG
function createNavigationSession() {
  navigationSessionId++;

  rerouteRequestId++;

  if (rerouteController) {
    rerouteController.abort();

    rerouteController = null;
  }

  lastPositionUpdate = 0;

  lastRerouteTime = 0;

  offRouteCount = 0;

  arrivalCount = 0;

  stopArrivalCount = 0;

  return navigationSessionId;
}

// 51. KIỂM TRA PHIÊN DẪN ĐƯỜNG
function isCurrentNavigationSession(sessionId) {
  return sessionId === navigationSessionId && navigationState.active;
}

// 52. DỪNG THEO DÕI GPS
function clearNavigationWatch() {
  if (navigationWatchId === null) {
    return;
  }

  navigator.geolocation?.clearWatch(navigationWatchId);

  navigationWatchId = null;
}

// 53. ĐĂNG KÝ HÀM TÌM LẠI ĐƯỜNG
export function registerRerouteHandler(handler) {
  rerouteHandler = typeof handler === "function" ? handler : null;

  return Boolean(rerouteHandler);
}

// 54. ĐỊNH DẠNG KHOẢNG CÁCH
export function formatNavigationDistance(
  distance,
  language = getCurrentLanguage(),
) {
  if (!Number.isFinite(distance) || distance < 0) {
    return "—";
  }

  const locale = language === "en" ? "en-GB" : "vi-VN";

  if (distance < 1000) {
    const value = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 0,
    }).format(distance);

    return `${value} m`;
  }

  const value = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(distance / 1000);

  return `${value} km`;
}

// 55. ĐỊNH DẠNG THỜI GIAN
export function formatNavigationTime(seconds, language = getCurrentLanguage()) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "—";
  }

  const isEnglish = language === "en";

  if (seconds === 0) {
    return isEnglish ? "0 min" : "0 phút";
  }

  if (seconds < 60) {
    return isEnglish ? "Less than 1 min" : "Dưới 1 phút";
  }

  const totalMinutes = Math.ceil(seconds / 60);

  const hours = Math.floor(totalMinutes / 60);

  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return isEnglish ? `${minutes} min` : `${minutes} phút`;
  }

  const hourText = isEnglish ? `${hours} h` : `${hours} giờ`;

  if (minutes === 0) {
    return hourText;
  }

  const minuteText = isEnglish ? `${minutes} min` : `${minutes} phút`;

  return `${hourText} ${minuteText}`;
}

// 56. ĐỊNH DẠNG TỐC ĐỘ
export function formatNavigationSpeed(speed, language = getCurrentLanguage()) {
  if (!Number.isFinite(speed) || speed < 0) {
    return "—";
  }

  const kilometersPerHour = speed * 3.6;

  const value = new Intl.NumberFormat(
    language === "en" ? "en-GB" : "vi-VN",

    {
      maximumFractionDigits: 0,
    },
  ).format(kilometersPerHour);

  return `${value} km/h`;
}

// 57. CẤU HÌNH PHÂN TÍCH TUYẾN
const EARTH_RADIUS = 6371000;

const MIN_SEGMENT_LENGTH = 0.1;

const TURN_LOOK_DISTANCE = 20;

const MIN_TURN_SPACING = 25;

const BACKWARD_TOLERANCE = 30;

const FORWARD_SEARCH_DISTANCE = 250;

const GLOBAL_SEARCH_DISTANCE = 100;

// 58. CHUẨN HÓA DANH SÁCH TỌA ĐỘ
function normalizeRouteCoordinates(coordinates) {
  if (!Array.isArray(coordinates)) {
    return [];
  }

  const result = [];

  for (const value of coordinates) {
    const coordinate = normalizeCoordinate(value);

    if (!coordinate) {
      continue;
    }

    const previous = result[result.length - 1];

    if (
      previous &&
      getCoordinateDistance(previous, coordinate) < MIN_SEGMENT_LENGTH
    ) {
      continue;
    }

    result.push(coordinate);
  }

  return result;
}

// 59. TÌM ĐỈNH TRONG ĐỒ THỊ
function createVertexLookup(graph) {
  const lookup = new Map();

  if (!Array.isArray(graph?.vertices)) {
    return lookup;
  }

  for (const vertex of graph.vertices) {
    const coordinate = normalizeCoordinate(vertex);

    if (vertex.id != null && coordinate) {
      lookup.set(String(vertex.id), coordinate);
    }
  }

  return lookup;
}

// 60. LẤY TỌA ĐỘ CỦA ĐỈNH
function getVertexCoordinate(vertexId, vertexLookup) {
  if (typeof vertexId === "object") {
    return normalizeCoordinate(vertexId);
  }

  return vertexLookup.get(String(vertexId)) || null;
}

// 61. LẤY HÌNH HỌC CỦA CẠNH
function getEdgeCoordinates(edge, vertexLookup) {
  const start = getVertexCoordinate(edge.from, vertexLookup);

  const end = getVertexCoordinate(edge.to, vertexLookup);

  let coordinates = normalizeRouteCoordinates(edge.coordinates);

  if (coordinates.length < 2) {
    coordinates = normalizeRouteCoordinates([start, end]);

    return coordinates;
  }

  // Kiểm tra hướng của hình học để phù hợp chiều đi của cạnh.
  if (start && end) {
    const first = coordinates[0];

    const last = coordinates[coordinates.length - 1];

    const forwardDistance =
      getCoordinateDistance(start, first) + getCoordinateDistance(end, last);

    const reverseDistance =
      getCoordinateDistance(start, last) + getCoordinateDistance(end, first);

    if (reverseDistance < forwardDistance) {
      coordinates.reverse();
    }
  }

  return coordinates;
}

// 62. LẤY KHOẢNG CÁCH CỦA CẠNH
function getEdgeDistance(edge, geometryDistance) {
  if (Number.isFinite(edge.distance) && edge.distance >= 0) {
    return edge.distance;
  }

  return geometryDistance;
}

// 63. LẤY THỜI GIAN CỦA CẠNH
function getEdgeTime(edge) {
  const time = edge.trafficTime ?? edge.time;

  return Number.isFinite(time) && time >= 0 ? time : 0;
}

// 64. TÍNH CHIỀU DÀI HÌNH HỌC
function calculateGeometryDistance(coordinates) {
  let distance = 0;

  for (let index = 1; index < coordinates.length; index++) {
    distance += getCoordinateDistance(
      coordinates[index - 1],

      coordinates[index],
    );
  }

  return distance;
}

// 65. XÁC ĐỊNH LOẠI DI CHUYỂN
function getNavigationSegmentType(edge, vehicle) {
  if (edge.type === "walk" || edge.type === "walking") {
    return "walking";
  }

  if (edge.type === "transfer") {
    return "transfer";
  }

  if (edge.type === "ride") {
    return "bus";
  }

  if (edge.type === "board") {
    return "board";
  }

  if (edge.type === "alight") {
    return "alight";
  }

  return vehicle;
}

// 66. TẠO ĐOẠN ĐƯỜNG DẪN ĐƯỜNG
function createNavigationSegment(start, end, metadata = {}) {
  const geometryDistance = getCoordinateDistance(start, end);

  if (
    !Number.isFinite(geometryDistance) ||
    geometryDistance < MIN_SEGMENT_LENGTH
  ) {
    return null;
  }

  return {
    index: metadata.index ?? 0,

    start: {
      ...start,
    },

    end: {
      ...end,
    },

    geometryDistance,

    distance: metadata.distance ?? geometryDistance,

    time: metadata.time ?? 0,

    startDistance: 0,

    endDistance: 0,

    startTime: 0,

    endTime: 0,

    bearing: calculateBearing(start, end),

    type: metadata.type || "motorcycle",

    legIndex: metadata.legIndex ?? 0,

    edgeIndex: metadata.edgeIndex ?? -1,

    roadName: metadata.roadName || "",

    roadId: metadata.roadId ?? null,

    routeId: metadata.routeId ?? null,

    routeNumber: metadata.routeNumber || "",

    isEstimated: metadata.isEstimated === true,
  };
}

// 67. CHIA CẠNH THÀNH CÁC ĐOẠN
function createSegmentsFromEdge(edge, edgeIndex, vertexLookup, vehicle) {
  const coordinates = getEdgeCoordinates(edge, vertexLookup);

  if (coordinates.length < 2) {
    return [];
  }

  const geometryDistance = calculateGeometryDistance(coordinates);

  if (
    !Number.isFinite(geometryDistance) ||
    geometryDistance < MIN_SEGMENT_LENGTH
  ) {
    return [];
  }

  const edgeDistance = getEdgeDistance(edge, geometryDistance);

  const edgeTime = getEdgeTime(edge);

  const segments = [];

  for (let index = 1; index < coordinates.length; index++) {
    const start = coordinates[index - 1];

    const end = coordinates[index];

    const distance = getCoordinateDistance(start, end);

    const ratio = distance / geometryDistance;

    const segment = createNavigationSegment(
      start,
      end,

      {
        distance: edgeDistance * ratio,

        time: edgeTime * ratio,

        type: getNavigationSegmentType(edge, vehicle),

        legIndex: edge.legIndex ?? 0,

        edgeIndex,

        roadName: edge.roadName,

        roadId: edge.roadId,

        routeId: edge.routeId,

        routeNumber: edge.routeNumber,

        isEstimated:
          edge.isDistanceEstimated === true ||
          edge.geometrySource === "fallback",
      },
    );

    if (segment) {
      segments.push(segment);
    }
  }

  return segments;
}

// 68. TẠO ĐOẠN TỪ DANH SÁCH CẠNH
function buildSegmentsFromEdges(result, graph, vehicle) {
  const edges = result?.pathEdges;

  if (!Array.isArray(edges)) {
    return [];
  }

  const vertexLookup = createVertexLookup(graph);

  const segments = [];

  let pendingTime = 0;

  for (let index = 0; index < edges.length; index++) {
    const edge = edges[index];

    // Lên và xuống xe không phải đoạn đường để chiếu GPS.
    if (edge.type === "board" || edge.type === "alight") {
      pendingTime += getEdgeTime(edge);

      continue;
    }

    const edgeSegments = createSegmentsFromEdge(
      edge,

      index,

      vertexLookup,

      vehicle,
    );

    if (edgeSegments.length === 0) {
      pendingTime += getEdgeTime(edge);

      continue;
    }

    // Giữ thời gian chờ xe buýt trong tổng thời gian ước tính.
    if (pendingTime > 0) {
      edgeSegments[0].time += pendingTime;

      pendingTime = 0;
    }

    for (const segment of edgeSegments) {
      segments.push(segment);
    }
  }

  if (pendingTime > 0 && segments.length > 0) {
    segments[segments.length - 1].time += pendingTime;
  }

  return segments;
}

// 69. TẠO ĐOẠN TỪ ĐƯỜNG HIỂN THỊ
function buildSegmentsFromCoordinates(coordinates, result, vehicle) {
  const points = normalizeRouteCoordinates(coordinates);

  if (points.length < 2) {
    return [];
  }

  const geometryDistance = calculateGeometryDistance(points);

  if (!Number.isFinite(geometryDistance) || geometryDistance <= 0) {
    return [];
  }

  const totalDistance =
    Number.isFinite(result?.totalDistance) && result.totalDistance > 0
      ? result.totalDistance
      : geometryDistance;

  const routeTime = result?.totalTrafficTime ?? result?.totalTime;

  const totalTime =
    Number.isFinite(routeTime) && routeTime >= 0 ? routeTime : 0;

  const segments = [];

  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];

    const end = points[index];

    const distance = getCoordinateDistance(start, end);

    const ratio = distance / geometryDistance;

    const segment = createNavigationSegment(
      start,
      end,

      {
        distance: totalDistance * ratio,

        time: totalTime * ratio,

        type: vehicle,

        isEstimated: true,
      },
    );

    if (segment) {
      segments.push(segment);
    }
  }

  return segments;
}

// 70. TÍNH KHOẢNG CÁCH TÍCH LŨY
function assignSegmentProgress(segments) {
  let totalDistance = 0;

  let totalTime = 0;

  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];

    segment.index = index;

    segment.startDistance = totalDistance;

    segment.startTime = totalTime;

    totalDistance += segment.distance;

    totalTime += segment.time;

    segment.endDistance = totalDistance;

    segment.endTime = totalTime;
  }

  return {
    totalDistance,

    totalTime,
  };
}

// 71. CHUYỂN TỌA ĐỘ SANG MẶT PHẲNG
function projectCoordinate(coordinate, origin) {
  const referenceLatitude = toRadians(origin.latitude);

  return {
    x:
      EARTH_RADIUS *
      toRadians(coordinate.longitude - origin.longitude) *
      Math.cos(referenceLatitude),

    y: EARTH_RADIUS * toRadians(coordinate.latitude - origin.latitude),
  };
}

// 72. CHIẾU GPS LÊN ĐOẠN ĐƯỜNG
export function projectPositionToSegment(position, segment) {
  const point = normalizeCoordinate(position);

  const start = normalizeCoordinate(segment?.start);

  const end = normalizeCoordinate(segment?.end);

  if (!point || !start || !end) {
    return null;
  }

  const projectedPoint = projectCoordinate(point, start);

  const projectedEnd = projectCoordinate(end, start);

  const lengthSquared = projectedEnd.x ** 2 + projectedEnd.y ** 2;

  if (lengthSquared <= 0) {
    return null;
  }

  const ratio = clamp(
    (projectedPoint.x * projectedEnd.x + projectedPoint.y * projectedEnd.y) /
      lengthSquared,

    0,

    1,
  );

  const snappedCoordinate = {
    latitude: start.latitude + (end.latitude - start.latitude) * ratio,

    longitude: start.longitude + (end.longitude - start.longitude) * ratio,
  };

  const distanceToRoute = getCoordinateDistance(
    point,

    snappedCoordinate,
  );

  return {
    coordinate: snappedCoordinate,

    ratio,

    distanceToRoute,

    segmentIndex: segment.index,

    legIndex: segment.legIndex,

    distanceAlongRoute: segment.startDistance + segment.distance * ratio,

    timeAlongRoute: segment.startTime + segment.time * ratio,

    bearing: segment.bearing,

    type: segment.type,

    isEstimated: segment.isEstimated,
  };
}

// 73. TÍNH ĐIỂM PHÙ HỢP GPS
function calculateProjectionScore(projection, options = {}) {
  let score = projection.distanceToRoute;

  const previousDistance = options.previousDistance;

  if (Number.isFinite(previousDistance)) {
    const difference = projection.distanceAlongRoute - previousDistance;

    // Hạn chế nhảy sang đoạn đường phía sau do GPS bị nhiễu.
    if (difference < -BACKWARD_TOLERANCE) {
      score += Math.min(
        100,

        Math.abs(difference) * 0.2,
      );
    }

    // Hạn chế nhảy sang đoạn đường ở xa phía trước tại giao lộ.
    if (difference > FORWARD_SEARCH_DISTANCE) {
      score += Math.min(
        100,

        difference * 0.1,
      );
    }
  }

  const heading = options.heading;

  if (Number.isFinite(heading) && Number.isFinite(projection.bearing)) {
    const difference = Math.abs(
      calculateTurnAngle(
        heading,

        projection.bearing,
      ),
    );

    score += (difference / 180) * 15;
  }

  return score;
}

// 74. TÌM ĐOẠN THEO KHOẢNG CÁCH
function findSegmentIndexAtDistance(segments, distance) {
  if (segments.length === 0) {
    return -1;
  }

  let left = 0;

  let right = segments.length - 1;

  while (left < right) {
    const middle = Math.floor((left + right) / 2);

    if (segments[middle].endDistance < distance) {
      left = middle + 1;
    } else {
      right = middle;
    }
  }

  return left;
}

// 75. TÌM VỊ TRÍ GẦN TUYẾN NHẤT
function findBestProjection(
  position,
  segments,
  startIndex,
  endIndex,
  options = {},
) {
  let best = null;

  let bestScore = Infinity;

  const first = Math.max(0, startIndex);

  const last = Math.min(
    segments.length - 1,

    endIndex,
  );

  for (let index = first; index <= last; index++) {
    const segment = segments[index];

    const projection = projectPositionToSegment(
      position,

      segment,
    );

    if (!projection) {
      continue;
    }

    const score = calculateProjectionScore(
      projection,

      options,
    );

    if (score < bestScore) {
      bestScore = score;

      best = {
        ...projection,

        score,
      };
    }
  }

  return best;
}

// 76. TÌM VỊ TRÍ GPS TRÊN TUYẾN
export function findPositionOnRoute(
  position,
  route = navigationRoute,
  options = {},
) {
  const coordinate = normalizeCoordinate(position);

  const segments = route?.segments;

  if (!coordinate || !Array.isArray(segments) || segments.length === 0) {
    return null;
  }

  const previousDistance = options.previousDistance;

  // Lần định vị đầu tiên: tìm trên toàn bộ tuyến.
  if (!Number.isFinite(previousDistance)) {
    return findBestProjection(
      coordinate,

      segments,

      0,

      segments.length - 1,

      options,
    );
  }

  // Các lần tiếp theo: ưu tiên khu vực đang di chuyển.
  const startDistance = Math.max(
    0,

    previousDistance - BACKWARD_TOLERANCE,
  );

  const endDistance = Math.min(
    route.totalDistance,

    previousDistance + FORWARD_SEARCH_DISTANCE,
  );

  const startIndex = findSegmentIndexAtDistance(
    segments,

    startDistance,
  );

  const endIndex = findSegmentIndexAtDistance(
    segments,

    endDistance,
  );

  const localProjection = findBestProjection(
    coordinate,

    segments,

    startIndex,

    endIndex,

    options,
  );

  if (
    localProjection &&
    localProjection.distanceToRoute <= GLOBAL_SEARCH_DISTANCE
  ) {
    return localProjection;
  }

  // Tìm toàn tuyến khi không còn phù hợp với khu vực hiện tại.
  return findBestProjection(
    coordinate,

    segments,

    0,

    segments.length - 1,

    options,
  );
}

// 77. LẤY TỌA ĐỘ DỌC TUYẾN
function getCoordinateAtDistance(segments, distance) {
  const index = findSegmentIndexAtDistance(
    segments,

    distance,
  );

  if (index < 0) {
    return null;
  }

  const segment = segments[index];

  const ratio =
    segment.distance > 0
      ? clamp(
          (distance - segment.startDistance) / segment.distance,

          0,

          1,
        )
      : 0;

  return {
    latitude:
      segment.start.latitude +
      (segment.end.latitude - segment.start.latitude) * ratio,

    longitude:
      segment.start.longitude +
      (segment.end.longitude - segment.start.longitude) * ratio,
  };
}

// 78. XÁC ĐỊNH LOẠI CHUYỂN HƯỚNG
export function classifyTurn(angle) {
  if (!Number.isFinite(angle)) {
    return "continueStraight";
  }

  const absoluteAngle = Math.abs(angle);

  if (absoluteAngle < MIN_TURN_ANGLE) {
    return "continueStraight";
  }

  if (absoluteAngle >= U_TURN_ANGLE) {
    return "uTurn";
  }

  if (absoluteAngle >= SHARP_TURN_ANGLE) {
    return angle > 0 ? "sharpRight" : "sharpLeft";
  }

  if (absoluteAngle < 60) {
    return angle > 0 ? "slightRight" : "slightLeft";
  }

  return angle > 0 ? "turnRight" : "turnLeft";
}

// 79. KIỂM TRA ĐOẠN CÓ THỂ CHỈ RẼ
function canCreateTurnInstruction(previous, next) {
  if (!previous || !next) {
    return false;
  }

  // Không hướng dẫn người dùng điều khiển xe buýt.
  if (
    previous.type === "bus" ||
    next.type === "bus" ||
    previous.type !== next.type
  ) {
    return false;
  }

  if (previous.legIndex !== next.legIndex) {
    return false;
  }

  // Không tạo chỉ dẫn rẽ tại khoảng trống giữa hai đoạn.
  return (
    getCoordinateDistance(
      previous.end,

      next.start,
    ) <= 5
  );
}

// 80. TÍNH GÓC RẼ ỔN ĐỊNH
function calculateSmoothedTurnAngle(segments, index) {
  const previous = segments[index - 1];

  const next = segments[index];

  if (!canCreateTurnInstruction(previous, next)) {
    return null;
  }

  const directAngle = calculateTurnAngle(
    previous.bearing,

    next.bearing,
  );

  const turnDistance = next.startDistance;

  const first = getCoordinateAtDistance(
    segments,

    Math.max(
      0,

      turnDistance - TURN_LOOK_DISTANCE,
    ),
  );

  const last = getCoordinateAtDistance(
    segments,

    Math.min(
      segments[segments.length - 1].endDistance,

      turnDistance + TURN_LOOK_DISTANCE,
    ),
  );

  const middle = next.start;

  if (!first || !last) {
    return directAngle;
  }

  const incomingBearing = calculateBearing(
    first,

    middle,
  );

  const outgoingBearing = calculateBearing(
    middle,

    last,
  );

  const smoothedAngle = calculateTurnAngle(
    incomingBearing,

    outgoingBearing,
  );

  return smoothedAngle ?? directAngle;
}

// 81. TẠO HƯỚNG DẪN RẼ
function buildTurnInstructions(segments) {
  const instructions = [];

  for (let index = 1; index < segments.length; index++) {
    const previous = segments[index - 1];

    const next = segments[index];

    if (
      !canCreateTurnInstruction(
        previous,

        next,
      )
    ) {
      continue;
    }

    const angle = calculateSmoothedTurnAngle(
      segments,

      index,
    );

    const type = classifyTurn(angle);

    if (type === "continueStraight") {
      continue;
    }

    const instruction = {
      id: `turn-${index}`,

      type,

      angle,

      coordinate: {
        ...next.start,
      },

      distanceAlongRoute: next.startDistance,

      segmentIndex: index,

      legIndex: next.legIndex,

      roadName: next.roadName,

      previousRoadName: previous.roadName,
    };

    const lastInstruction = instructions[instructions.length - 1];

    // Gộp các chỉ dẫn cùng hướng nằm quá gần nhau trên đường cong.
    if (
      lastInstruction &&
      lastInstruction.legIndex === instruction.legIndex &&
      Math.sign(lastInstruction.angle) === Math.sign(angle) &&
      instruction.distanceAlongRoute - lastInstruction.distanceAlongRoute <
        MIN_TURN_SPACING
    ) {
      if (Math.abs(angle) > Math.abs(lastInstruction.angle)) {
        instructions[instructions.length - 1] = instruction;
      }

      continue;
    }

    instructions.push(instruction);
  }

  return instructions;
}

// 82. CHUẨN HÓA ĐIỂM HÀNH TRÌNH
function normalizeJourneyPoint(point, type, index) {
  const coordinate = normalizeCoordinate(
    point?.location || point?.coordinates || point,
  );

  if (!coordinate) {
    return null;
  }

  return {
    id: point?.id ?? `${type}-${index}`,

    type,

    index,

    name: String(point?.name || point?.label || point?.address || ""),

    ...coordinate,

    distanceAlongRoute: null,
  };
}

// 83. LẤY CÁC ĐIỂM HÀNH TRÌNH
function collectNavigationPoints(result, segments, options = {}) {
  const journeyPoints = result?.journeyPoints;

  const hasJourneyPoints =
    Array.isArray(journeyPoints) && journeyPoints.length >= 2;

  const rawStart =
    options.start ||
    (hasJourneyPoints ? journeyPoints[0] : result?.start) ||
    segments[0].start;

  const rawEnd =
    options.end ||
    (hasJourneyPoints
      ? journeyPoints[journeyPoints.length - 1]
      : result?.end) ||
    segments[segments.length - 1].end;

  const rawStops =
    options.intermediateStops ||
    result?.intermediateStops ||
    (hasJourneyPoints ? journeyPoints.slice(1, -1) : []);

  const start = normalizeJourneyPoint(
    rawStart,

    "start",

    0,
  );

  const end = normalizeJourneyPoint(
    rawEnd,

    "end",

    0,
  );

  const stops = [];

  if (Array.isArray(rawStops)) {
    for (let index = 0; index < rawStops.length; index++) {
      const stop = normalizeJourneyPoint(
        rawStops[index],

        "stop",

        index,
      );

      if (!stop) {
        return null;
      }

      stops.push(stop);
    }
  }

  if (!start || !end) {
    return null;
  }

  return {
    start,

    end,

    stops,
  };
}

// 84. XÁC ĐỊNH VỊ TRÍ ĐIỂM DỪNG
function assignJourneyPointProgress(points, route) {
  const segments = route.segments;

  points.start.distanceAlongRoute = 0;

  points.end.distanceAlongRoute = route.totalDistance;

  let previousDistance = 0;

  for (const stop of points.stops) {
    // Ưu tiên điểm cuối chặng tương ứng với điểm dừng.
    const legSegments = segments.filter(
      (segment) => segment.legIndex === stop.index,
    );

    const lastLegSegment = legSegments[legSegments.length - 1];

    if (
      lastLegSegment &&
      getCoordinateDistance(
        stop,

        lastLegSegment.end,
      ) <= 300 &&
      lastLegSegment.endDistance >= previousDistance
    ) {
      stop.distanceAlongRoute = lastLegSegment.endDistance;
    } else {
      const startIndex = findSegmentIndexAtDistance(
        segments,

        previousDistance,
      );

      const projection = findBestProjection(
        stop,

        segments,

        startIndex,

        segments.length - 1,
      );

      if (!projection) {
        return false;
      }

      stop.distanceAlongRoute = Math.max(
        previousDistance,

        projection.distanceAlongRoute,
      );
    }

    previousDistance = stop.distanceAlongRoute;
  }

  return true;
}

// 85. KIỂM TRA TÍNH LIÊN TỤC
function inspectRouteContinuity(segments) {
  let gapCount = 0;

  let largestGap = 0;

  for (let index = 1; index < segments.length; index++) {
    const gap = getCoordinateDistance(
      segments[index - 1].end,

      segments[index].start,
    );

    if (gap > 5) {
      gapCount++;

      largestGap = Math.max(
        largestGap,

        gap,
      );
    }
  }

  return {
    continuous: gapCount === 0,

    gapCount,

    largestGap,
  };
}

// 86. TẠO TUYẾN DẪN ĐƯỜNG
export function buildNavigationRoute(result, options = {}) {
  if (!result) {
    return null;
  }

  const vehicle = normalizeVehicle(options.vehicle || result.vehicle);

  const weight = normalizeWeight(options.weight || result.weight);

  const graph = options.graph || result.graph;

  let segments = buildSegmentsFromEdges(
    result,

    graph,

    vehicle,
  );

  let geometrySource = "path-edges";

  if (segments.length === 0 && vehicle !== "bus") {
    segments = buildSegmentsFromCoordinates(
      options.coordinates || result.coordinates,

      result,

      vehicle,
    );

    geometrySource = "coordinates";
  }

  if (segments.length === 0) {
    return null;
  }

  const continuity = inspectRouteContinuity(segments);

  // Không dẫn đường qua khoảng trống hình học lớn hoặc tuyến bị đứt.
  if (continuity.largestGap > 100) {
    return null;
  }

  const totals = assignSegmentProgress(segments);

  if (!Number.isFinite(totals.totalDistance) || totals.totalDistance <= 0) {
    return null;
  }

  const points = collectNavigationPoints(
    result,

    segments,

    options,
  );

  if (!points) {
    return null;
  }

  const route = {
    vehicle,

    weight,

    segments,

    totalDistance: totals.totalDistance,

    totalTime: totals.totalTime,

    start: points.start,

    end: points.end,

    stops: points.stops,

    instructions: buildTurnInstructions(segments),

    geometrySource,

    continuity,

    isEstimated:
      geometrySource === "coordinates" ||
      !continuity.continuous ||
      segments.some((segment) => segment.isEstimated),

    createdAt: Date.now(),
  };

  if (
    !assignJourneyPointProgress(
      points,

      route,
    )
  ) {
    return null;
  }

  return route;
}

// 87. LẤY HƯỚNG DẪN TIẾP THEO
function findNextTurnInstruction(route, traveledDistance, legIndex) {
  if (!route) {
    return null;
  }

  for (const instruction of route.instructions) {
    if (instruction.legIndex !== legIndex) {
      continue;
    }

    if (instruction.distanceAlongRoute >= traveledDistance) {
      return instruction;
    }
  }

  return null;
}

// 88. LẤY BIỂU TƯỢNG CHỈ DẪN
export function getInstructionSymbol(type) {
  const symbols = {
    continueStraight: "↑",

    followRoute: "↑",

    turnLeft: "←",

    turnRight: "→",

    slightLeft: "↖",

    slightRight: "↗",

    sharpLeft: "↰",

    sharpRight: "↱",

    uTurn: "↶",

    approachingDestination: "◎",

    arrived: "✓",

    nextStop: "●",

    stopReached: "✓",

    bus: "▣",
  };

  return symbols[type] || "↑";
}

// 89. TẠO NỘI DUNG HƯỚNG DẪN
function formatInstructionText(instruction, language = getCurrentLanguage()) {
  if (!instruction) {
    return "";
  }

  const texts = getTexts(language);

  const isEnglish = language === "en";

  if (instruction.type === "bus") {
    const routeNumber = instruction.routeNumber;

    return routeNumber
      ? isEnglish
        ? `Continue on bus ${routeNumber}`
        : `Tiếp tục đi xe buýt ${routeNumber}`
      : texts.followRoute;
  }

  const action = texts[instruction.type] || texts.followRoute;

  const distance = instruction.distance;

  if (
    !Number.isFinite(distance) ||
    distance <= TURN_IMMEDIATE_DISTANCE ||
    instruction.type === "approachingDestination" ||
    instruction.type === "arrived"
  ) {
    return action;
  }

  if (
    instruction.type === "continueStraight" ||
    instruction.type === "followRoute"
  ) {
    return action;
  }

  const distanceText = formatNavigationDistance(
    distance,

    language,
  );

  return isEnglish
    ? `In ${distanceText}, ${action.toLowerCase()}`
    : `Sau ${distanceText}, ${action.toLowerCase()}`;
}

// 90. TẠO HƯỚNG DẪN HIỆN TẠI
function createCurrentInstruction(route, projection, options = {}) {
  if (!route || !projection) {
    return null;
  }

  const traveledDistance = projection.distanceAlongRoute;

  const remainingDistance = Math.max(
    0,

    route.totalDistance - traveledDistance,
  );

  const segment = route.segments[projection.segmentIndex];

  const nextStop = route.stops[options.nextStopIndex ?? 0];

  let instruction = null;

  if (
    nextStop &&
    nextStop.distanceAlongRoute - traveledDistance <= TURN_NOTICE_DISTANCE &&
    nextStop.distanceAlongRoute - traveledDistance >= 0
  ) {
    instruction = {
      id: `stop-${nextStop.index}`,

      type: "nextStop",

      name: nextStop.name,

      distance: nextStop.distanceAlongRoute - traveledDistance,
    };
  } else if (!nextStop && remainingDistance <= TURN_NOTICE_DISTANCE) {
    instruction = {
      id: "destination",

      type: "approachingDestination",

      distance: remainingDistance,

      name: route.end.name,
    };
  } else if (segment?.type === "bus") {
    instruction = {
      id: `bus-${segment.routeId}`,

      type: "bus",

      routeNumber: segment.routeNumber,

      distance: null,
    };
  } else {
    const nextTurn = findNextTurnInstruction(
      route,

      traveledDistance,

      projection.legIndex,
    );

    const distanceToTurn = nextTurn
      ? nextTurn.distanceAlongRoute - traveledDistance
      : Infinity;

    if (nextTurn && distanceToTurn <= TURN_NOTICE_DISTANCE) {
      instruction = {
        ...nextTurn,

        distance: distanceToTurn,

        immediate: distanceToTurn <= TURN_IMMEDIATE_DISTANCE,
      };
    } else {
      instruction = {
        id: `straight-${projection.legIndex}`,

        type: "continueStraight",

        distance: Number.isFinite(distanceToTurn)
          ? distanceToTurn
          : remainingDistance,

        roadName: segment?.roadName || "",
      };
    }
  }

  return {
    ...instruction,

    symbol: getInstructionSymbol(instruction.type),

    text: formatInstructionText(instruction),
  };
}

// 91. TÍNH TIẾN ĐỘ HÀNH TRÌNH
export function calculateRouteProgress(projection, route = navigationRoute) {
  if (!projection || !route) {
    return null;
  }

  const traveledDistance = clamp(
    projection.distanceAlongRoute,

    0,

    route.totalDistance,
  );

  const elapsedRouteTime = clamp(
    projection.timeAlongRoute,

    0,

    route.totalTime,
  );

  return {
    traveledDistance,

    remainingDistance: Math.max(
      0,

      route.totalDistance - traveledDistance,
    ),

    remainingTime: Math.max(
      0,

      route.totalTime - elapsedRouteTime,
    ),

    routeProgress:
      route.totalDistance > 0
        ? clamp(
            traveledDistance / route.totalDistance,

            0,

            1,
          )
        : 0,

    distanceToRoute: projection.distanceToRoute,

    currentSegmentIndex: projection.segmentIndex,

    currentLegIndex: projection.legIndex,
  };
}

// 92. LẤY ĐIỂM DỪNG TIẾP THEO
export function getNextNavigationStop() {
  const stop = navigationRoute?.stops[navigationState.nextStopIndex];

  return stop ? { ...stop } : null;
}

// 93. LẤY ĐÍCH ĐẾN
export function getNavigationDestination() {
  const destination = navigationRoute?.end;

  return destination ? { ...destination } : null;
}

// 94. LẤY CÁC ĐIỂM CHƯA ĐẾN
export function getRemainingNavigationStops() {
  if (!navigationRoute) {
    return [];
  }

  return navigationRoute.stops

    .slice(navigationState.nextStopIndex)

    .map((stop) => ({ ...stop }));
}

// 95. LẤY THÔNG TIN TUYẾN
export function getNavigationRouteInfo() {
  if (!navigationRoute) {
    return null;
  }

  return {
    vehicle: navigationRoute.vehicle,

    weight: navigationRoute.weight,

    totalDistance: navigationRoute.totalDistance,

    totalTime: navigationRoute.totalTime,

    segmentCount: navigationRoute.segments.length,

    instructionCount: navigationRoute.instructions.length,

    stopCount: navigationRoute.stops.length,

    geometrySource: navigationRoute.geometrySource,

    continuity: {
      ...navigationRoute.continuity,
    },

    isEstimated: navigationRoute.isEstimated,

    start: {
      ...navigationRoute.start,
    },

    end: {
      ...navigationRoute.end,
    },
  };
}

// 96. LẤY DANH SÁCH CHỈ DẪN
export function getNavigationInstructions() {
  if (!navigationRoute) {
    return [];
  }

  return navigationRoute.instructions.map((instruction) => ({
    ...instruction,

    coordinate: {
      ...instruction.coordinate,
    },

    symbol: getInstructionSymbol(instruction.type),

    text: formatInstructionText(instruction),
  }));
}

// 97. TRẠNG THÁI THEO DÕI GPS
let lastAccuratePosition = null;

let lastAcceptedTimestamp = 0;

let lastRouteProjection = null;

let gpsWatchGeneration = 0;

let lastInstructionKey = "";

let navigationStartedFromGPS = false;

// 98. ĐẶT LẠI TRẠNG THÁI GPS
function resetGPSProgress() {
  lastAccuratePosition = null;
  lastAcceptedTimestamp = 0;
  lastRouteProjection = null;
  lastPositionUpdate = 0;
  lastInstructionKey = "";

  offRouteCount = 0;
  arrivalCount = 0;
  stopArrivalCount = 0;
}

// 99. TẠO KẾT QUẢ DẪN ĐƯỜNG
function createNavigationResult(success, options = {}) {
  return {
    success,

    code: options.code || null,

    message: options.message || "",

    state: getNavigationState(),
  };
}

// 100. KIỂM TRA PHIÊN GPS
function isCurrentGPSWatch(sessionId, generation) {
  return (
    isCurrentNavigationSession(sessionId) &&
    generation === gpsWatchGeneration &&
    !navigationState.paused
  );
}

// 101. DỪNG PHIÊN GPS HIỆN TẠI
function stopGPSWatching() {
  gpsWatchGeneration++;

  clearNavigationWatch();
}

// 102. KIỂM TRA GPS NHẢY VỊ TRÍ
function isUnexpectedGPSJump(position, previousPosition) {
  if (!position || !previousPosition) {
    return false;
  }

  const elapsedTime = (position.timestamp - previousPosition.timestamp) / 1000;

  if (elapsedTime <= 0 || elapsedTime > 30) {
    return false;
  }

  const distance = getCoordinateDistance(previousPosition, position);

  const uncertainty =
    (previousPosition.accuracy || 0) + (position.accuracy || 0);

  const adjustedDistance = Math.max(0, distance - uncertainty);

  const estimatedSpeed = adjustedDistance / elapsedTime;

  const speedLimits = {
    walking: 12,
    bicycle: 25,
    motorcycle: 60,
    car: 75,
    bus: 60,
  };

  const speedLimit = speedLimits[navigationState.vehicle] || 60;

  return estimatedSpeed > speedLimit;
}

// 103. KIỂM TRA VỊ TRÍ GPS
function validateGPSPosition(position) {
  if (!position) {
    return {
      valid: false,
      reason: "invalid-position",
    };
  }

  if (!isFreshGPSPosition(position)) {
    return {
      valid: false,
      reason: "outdated-position",
    };
  }

  if (position.timestamp <= lastAcceptedTimestamp) {
    return {
      valid: false,
      reason: "duplicate-position",
    };
  }

  if (!isAccurateGPSPosition(position)) {
    return {
      valid: false,
      reason: "weak-accuracy",
    };
  }

  if (isUnexpectedGPSJump(position, lastAccuratePosition)) {
    return {
      valid: false,
      reason: "unexpected-jump",
    };
  }

  return {
    valid: true,
    reason: null,
  };
}

// 104. CẬP NHẬT VỊ TRÍ TRÊN BẢN ĐỒ
function updateNavigationMapPosition(position, options = {}) {
  if (!position) {
    return false;
  }

  try {
    const follow = options.follow ?? navigationState.followLocation;

    updateUserLocation(position.latitude, position.longitude, {
      follow,
      accuracy: position.accuracy,
      heading: navigationState.heading,
      speed: navigationState.speed,

      // Cho phép xoay bản đồ khi đang dẫn đường
      rotateMap: navigationState.active && !navigationState.paused && follow,

      ...(Number.isFinite(options.zoom) ? { zoom: options.zoom } : {}),
    });

    return true;
  } catch (error) {
    console.warn("PochiMap - Không thể cập nhật vị trí:", error);

    return false;
  }
}

// 105. XỬ LÝ TÍN HIỆU GPS YẾU
function handleWeakGPSPosition(position) {
  // Không cập nhật tiến độ khi vị trí thiếu chính xác.
  offRouteCount = 0;
  arrivalCount = 0;
  stopArrivalCount = 0;

  updateNavigationState(
    {
      status: navigationState.rerouting ? "rerouting" : "gps-weak",

      accuracy: position?.accuracy ?? null,

      message: getTexts().gpsWeak,
    },

    "gps-weak",
  );

  dispatchNavigationEvent(
    NAVIGATION_POSITION_EVENT,

    {
      position: clonePosition(position),

      accepted: false,

      reason: "weak-accuracy",
    },
  );
}

// 106. CẬP NHẬT HƯỚNG VÀ TỐC ĐỘ
function updateMovementInformation(position) {
  const previousPosition = lastAccuratePosition;

  const heading = resolveMovementHeading(position, previousPosition);

  const speed = resolveMovementSpeed(position, previousPosition);

  updateNavigationState(
    {
      previousPosition: clonePosition(previousPosition),

      position: clonePosition(position),

      heading,

      speed,

      accuracy: position.accuracy,

      errorCode: null,
    },

    "gps-position",

    false,
  );

  lastAccuratePosition = clonePosition(position);

  lastAcceptedTimestamp = position.timestamp;
}

// 107. KIỂM TRA CHU KỲ CẬP NHẬT
function shouldUpdateRouteProgress() {
  const now = Date.now();

  if (
    lastPositionUpdate !== 0 &&
    now - lastPositionUpdate < MIN_UPDATE_INTERVAL
  ) {
    return false;
  }

  lastPositionUpdate = now;

  return true;
}

// 108. TÌM VỊ TRÍ TRÊN TUYẾN
function resolveRouteProjection(position) {
  if (!navigationRoute) {
    return null;
  }

  const previousDistance = lastRouteProjection
    ? lastRouteProjection.distanceAlongRoute
    : undefined;

  return findPositionOnRoute(
    position,

    navigationRoute,

    {
      previousDistance,

      heading: navigationState.heading,
    },
  );
}

// 109. GIỚI HẠN TIẾN ĐỘ BẤT THƯỜNG
function stabilizeRouteProjection(projection) {
  if (!projection) {
    return null;
  }

  if (!lastRouteProjection) {
    return projection;
  }

  const previousDistance = lastRouteProjection.distanceAlongRoute;

  const currentDistance = projection.distanceAlongRoute;

  const difference = currentDistance - previousDistance;

  // Không cho sai số GPS nhỏ làm tiến độ lùi liên tục.
  if (difference < 0 && Math.abs(difference) <= BACKWARD_TOLERANCE) {
    return {
      ...lastRouteProjection,

      distanceToRoute: projection.distanceToRoute,
    };
  }

  // Cho phép tiến độ giảm nếu người dùng thực sự quay lại.
  return projection;
}

// 110. TÍNH NGƯỠNG LỆCH TUYẾN
function getOffRouteThreshold(position) {
  const accuracy = Number.isFinite(position?.accuracy)
    ? position.accuracy
    : MAX_GPS_ACCURACY;

  return clamp(
    accuracy * 1.5 + 15,

    MIN_OFF_ROUTE_DISTANCE,

    MAX_OFF_ROUTE_DISTANCE,
  );
}

// 111. KIỂM TRA VỊ TRÍ BÁM TUYẾN
function isPositionNearRoute(position, projection) {
  if (!position || !projection) {
    return false;
  }

  return projection.distanceToRoute <= getOffRouteThreshold(position);
}

// 112. TẠO KHÓA HƯỚNG DẪN
function getInstructionKey(instruction) {
  if (!instruction) {
    return "";
  }

  return JSON.stringify([
    instruction.id,

    instruction.type,

    instruction.immediate === true,

    instruction.roadName || "",

    instruction.routeNumber || "",
  ]);
}

// 113. CẬP NHẬT HƯỚNG DẪN
function updateNavigationInstruction(instruction) {
  const key = getInstructionKey(instruction);

  const changed = key !== lastInstructionKey;

  updateNavigationState(
    {
      instruction,
    },

    "instruction",

    false,
  );

  if (!changed) {
    return;
  }

  lastInstructionKey = key;

  dispatchNavigationEvent(
    NAVIGATION_INSTRUCTION_EVENT,

    {
      instruction: instruction ? { ...instruction } : null,
    },
  );
}

// 114. LẤY TIẾN ĐỘ HIỆN TẠI
export function getCurrentRouteProgress() {
  return {
    traveledDistance: navigationState.traveledDistance,

    remainingDistance: navigationState.remainingDistance,

    remainingTime: navigationState.remainingTime,

    routeProgress: navigationState.routeProgress,

    distanceToRoute: navigationState.distanceToRoute,

    currentSegmentIndex: navigationState.currentSegmentIndex,

    currentLegIndex: navigationState.currentLegIndex,

    nextStopIndex: navigationState.nextStopIndex,
  };
}

// 115. CẬP NHẬT TIẾN ĐỘ HÀNH TRÌNH
function applyRouteProgress(projection) {
  const progress = calculateRouteProgress(
    projection,

    navigationRoute,
  );

  if (!progress) {
    return false;
  }

  lastRouteProjection = projection;

  updateNavigationState(
    {
      ...progress,

      status: "navigating",

      offRoute: false,

      errorCode: null,

      message: "",
    },

    "route-progress",

    false,
  );

  return true;
}

// 116. XỬ LÝ TIẾN ĐỘ TỪ GPS
function processNavigationProgress(position) {
  if (!navigationRoute || !navigationState.active || navigationState.paused) {
    return false;
  }

  if (navigationState.rerouting) {
    return false;
  }

  const sessionId = navigationSessionId;

  const projection = resolveRouteProjection(position);

  if (!projection) {
    return false;
  }

  const nearRoute = isPositionNearRoute(
    position,

    projection,
  );

  // Phần 4 sẽ xử lý xác nhận lệch tuyến và tìm lại đường.
  processOffRouteDetection(
    position,

    projection,
  );

  if (!isCurrentNavigationSession(sessionId) || navigationState.rerouting) {
    return false;
  }

  if (!nearRoute) {
    arrivalCount = 0;
    stopArrivalCount = 0;

    updateNavigationState(
      {
        distanceToRoute: projection.distanceToRoute,
      },

      "route-distance",
    );

    return false;
  }

  const stableProjection = stabilizeRouteProjection(projection);

  if (!applyRouteProgress(stableProjection)) {
    return false;
  }

  // Phần 4 sẽ kiểm tra các điểm dừng và điểm đến.
  processJourneyStopArrival(
    position,

    stableProjection,
  );

  if (!isCurrentNavigationSession(sessionId)) {
    return false;
  }

  processDestinationArrival(
    position,

    stableProjection,
  );

  if (!isCurrentNavigationSession(sessionId)) {
    return true;
  }

  const instruction = createCurrentInstruction(
    navigationRoute,

    stableProjection,

    {
      nextStopIndex: navigationState.nextStopIndex,
    },
  );

  updateNavigationInstruction(instruction);

  dispatchNavigationEvent(
    NAVIGATION_CHANGE_EVENT,

    {
      source: "route-progress",
    },
  );

  return true;
}

// 117. XỬ LÝ VỊ TRÍ GPS NHẬN ĐƯỢC
function handleNavigationGPSPosition(rawPosition, sessionId, generation) {
  if (!isCurrentGPSWatch(sessionId, generation)) {
    return;
  }

  const position = normalizeGPSPosition(rawPosition);

  const validation = validateGPSPosition(position);

  if (!validation.valid) {
    if (validation.reason === "weak-accuracy") {
      handleWeakGPSPosition(position);
    } else if (validation.reason === "unexpected-jump") {
      offRouteCount = 0;
      arrivalCount = 0;
      stopArrivalCount = 0;

      dispatchNavigationEvent(
        NAVIGATION_POSITION_EVENT,

        {
          accepted: false,

          reason: validation.reason,
        },
      );
    }

    return;
  }

  const firstPosition = lastAccuratePosition === null;

  updateMovementInformation(position);

  updateNavigationMapPosition(
    position,

    {
      follow: navigationState.followLocation,

      ...(firstPosition && navigationState.followLocation ? { zoom: 18 } : {}),
    },
  );

  if (!isCurrentGPSWatch(sessionId, generation)) {
    return;
  }

  if (firstPosition) {
    updateNavigationState(
      {
        status: "navigating",

        message: getTexts().gpsReady,
      },

      "gps-ready",
    );
  }

  if (shouldUpdateRouteProgress()) {
    processNavigationProgress(position);
  }

  if (!isCurrentGPSWatch(sessionId, generation)) {
    return;
  }

  dispatchNavigationEvent(
    NAVIGATION_POSITION_EVENT,

    {
      position: clonePosition(position),

      accepted: true,

      heading: navigationState.heading,

      speed: navigationState.speed,
    },
  );
}

// 118. XỬ LÝ LỖI THEO DÕI GPS
function handleNavigationGPSError(error, sessionId, generation) {
  if (!isCurrentGPSWatch(sessionId, generation)) {
    return;
  }

  const code = error?.code || "gps-error";

  offRouteCount = 0;
  arrivalCount = 0;
  stopArrivalCount = 0;

  // Người dùng từ chối quyền GPS: dừng theo dõi vị trí.
  if (code === 1) {
    stopGPSWatching();

    rerouteRequestId++;

    rerouteController?.abort();

    rerouteController = null;

    updateNavigationState(
      {
        status: "gps-error",

        paused: true,

        rerouting: false,

        speed: null,

        accuracy: null,
      },

      "gps-denied",
    );
  } else {
    // Lỗi tạm thời: giữ phiên GPS để chờ tín hiệu tiếp theo.
    updateNavigationState(
      {
        status: navigationState.rerouting ? "rerouting" : "gps-error",

        speed: null,

        accuracy: null,
      },

      "gps-error",

      false,
    );
  }

  dispatchNavigationError(
    code,

    "gps",
  );
}

// 119. BẮT ĐẦU THEO DÕI GPS
function startGPSWatching() {
  const availability = getNavigationAvailability();

  if (!availability.available) {
    return availability;
  }

  if (!navigationState.active || navigationState.paused) {
    return {
      available: false,

      code: "inactive-navigation",

      message: getTexts().unknownError,
    };
  }

  stopGPSWatching();

  const sessionId = navigationSessionId;

  const generation = gpsWatchGeneration;

  try {
    navigationWatchId = navigator.geolocation.watchPosition(
      (position) => {
        handleNavigationGPSPosition(
          position,

          sessionId,

          generation,
        );
      },

      (error) => {
        handleNavigationGPSError(
          error,

          sessionId,

          generation,
        );
      },

      GPS_OPTIONS,
    );

    return {
      available: true,

      code: null,

      message: "",
    };
  } catch (error) {
    navigationWatchId = null;

    return {
      available: false,

      code: "gps-error",

      message: error?.message || getTexts().gpsUnavailable,
    };
  }
}

// 120. KIỂM TRA TUYẾN DẪN ĐƯỜNG
function validateNavigationRoute(route) {
  if (!route || !Array.isArray(route.segments) || route.segments.length === 0) {
    return false;
  }

  return (
    Number.isFinite(route.totalDistance) &&
    route.totalDistance > 0 &&
    Number.isFinite(route.totalTime) &&
    route.totalTime >= 0 &&
    Boolean(route.start) &&
    Boolean(route.end)
  );
}

// 121. THIẾT LẬP TUYẾN DẪN ĐƯỜNG
export function setNavigationRoute(result, options = {}) {
  // Không thay tuyến đang dẫn từ một yêu cầu tìm đường khác.
  if (navigationState.active) {
    return createNavigationResult(
      false,

      {
        code: "navigation-active",
      },
    );
  }

  const route = buildNavigationRoute(
    result,

    options,
  );

  if (!validateNavigationRoute(route)) {
    return createNavigationResult(
      false,

      {
        code: "invalid-route",

        message: getTexts().invalidRoute,
      },
    );
  }

  navigationRoute = route;

  resetGPSProgress();

  navigationState = createNavigationState();

  updateNavigationState(
    {
      status: "ready",

      vehicle: route.vehicle,

      weight: route.weight,

      totalDistance: route.totalDistance,

      totalTime: route.totalTime,

      remainingDistance: route.totalDistance,

      remainingTime: route.totalTime,
    },

    "route-ready",
  );

  return createNavigationResult(true);
}

// 122. KIỂM TRA CÓ TUYẾN ĐƯỜNG
export function hasNavigationRoute() {
  return validateNavigationRoute(navigationRoute);
}

// 123. BẮT ĐẦU DẪN ĐƯỜNG
export function startNavigation(result = null, options = {}) {
  if (navigationState.active) {
    return createNavigationResult(
      false,

      {
        code: "navigation-active",
      },
    );
  }

  const availability = getNavigationAvailability();

  if (!availability.available) {
    dispatchNavigationError(
      availability.code,

      "start",
    );

    return createNavigationResult(
      false,

      availability,
    );
  }

  if (result) {
    const routeResult = setNavigationRoute(
      result,

      options,
    );

    if (!routeResult.success) {
      return routeResult;
    }
  }

  if (!hasNavigationRoute()) {
    dispatchNavigationError(
      "route-required",

      "start",
    );

    return createNavigationResult(
      false,

      {
        code: "route-required",

        message: getTexts().routeRequired,
      },
    );
  }

  stopGPSWatching();

  createNavigationSession();

  resetGPSProgress();

  navigationStartedFromGPS = options.startedFromGPS === true;

  navigationState = createNavigationState();

  updateNavigationState(
    {
      status: "waiting-gps",

      active: true,

      paused: false,

      vehicle: navigationRoute.vehicle,

      weight: navigationRoute.weight,

      followLocation: options.followLocation !== false,

      totalDistance: navigationRoute.totalDistance,

      totalTime: navigationRoute.totalTime,

      remainingDistance: navigationRoute.totalDistance,

      remainingTime: navigationRoute.totalTime,

      startedAt: Date.now(),

      message: getTexts().waitingGPS,
    },

    "start",
  );

  const watchResult = startGPSWatching();

  if (!watchResult.available) {
    stopGPSWatching();

    createNavigationSession();

    updateNavigationState(
      {
        status: "error",

        active: false,

        paused: false,

        errorCode: watchResult.code,

        message: watchResult.message,
      },

      "start-error",
    );

    dispatchNavigationError(
      watchResult.code,

      "start",
    );

    return createNavigationResult(
      false,

      watchResult,
    );
  }

  return createNavigationResult(
    true,

    {
      message: getTexts().waitingGPS,
    },
  );
}

// 124. TẠM DỪNG DẪN ĐƯỜNG
export function pauseNavigation() {
  if (!navigationState.active || navigationState.paused) {
    return false;
  }

  stopGPSWatching();

  // Hủy yêu cầu tìm lại đường nếu đang thực hiện.
  rerouteRequestId++;

  rerouteController?.abort();

  rerouteController = null;

  offRouteCount = 0;
  arrivalCount = 0;
  stopArrivalCount = 0;

  updateNavigationState(
    {
      status: "paused",

      paused: true,

      rerouting: false,

      offRoute: false,

      speed: null,

      message: getTexts().navigationPaused,
    },

    "pause",
  );

  return true;
}

// 125. TIẾP TỤC DẪN ĐƯỜNG
export function resumeNavigation() {
  if (!navigationState.active || !navigationState.paused) {
    return false;
  }

  const availability = getNavigationAvailability();

  if (!availability.available) {
    dispatchNavigationError(
      availability.code,

      "resume",
    );

    return false;
  }

  // Giữ tiến độ hành trình nhưng bỏ dữ liệu GPS cũ.
  lastAccuratePosition = null;

  lastAcceptedTimestamp = 0;

  lastPositionUpdate = 0;

  lastInstructionKey = "";

  offRouteCount = 0;
  arrivalCount = 0;
  stopArrivalCount = 0;

  updateNavigationState(
    {
      status: "waiting-gps",

      paused: false,

      previousPosition: null,

      heading: null,

      speed: null,

      accuracy: null,

      errorCode: null,

      message: getTexts().waitingGPS,
    },

    "resume",
  );

  const result = startGPSWatching();

  if (!result.available) {
    updateNavigationState(
      {
        status: "gps-error",

        paused: true,
      },

      "resume-error",

      false,
    );

    dispatchNavigationError(
      result.code,

      "resume",
    );

    return false;
  }

  return true;
}

// 126. CHUYỂN TẠM DỪNG / TIẾP TỤC
export function toggleNavigationPause() {
  if (!navigationState.active) {
    return false;
  }

  return navigationState.paused ? resumeNavigation() : pauseNavigation();
}

// 127. KẾT THÚC DẪN ĐƯỜNG
export function stopNavigation(options = {}) {
  const wasActive = navigationState.active;

  stopGPSWatching();

  createNavigationSession();

  resetGPSProgress();

  navigationStartedFromGPS = false;

  if (options.clearRoute === true) {
    navigationRoute = null;
  }

  navigationState = createNavigationState();

  if (navigationRoute) {
    navigationState.vehicle = navigationRoute.vehicle;

    navigationState.weight = navigationRoute.weight;

    navigationState.totalDistance = navigationRoute.totalDistance;

    navigationState.totalTime = navigationRoute.totalTime;

    navigationState.remainingDistance = navigationRoute.totalDistance;

    navigationState.remainingTime = navigationRoute.totalTime;
  }

  updateNavigationState(
    {
      status: navigationRoute ? "ready" : "idle",

      message: wasActive ? getTexts().navigationStopped : "",
    },

    options.source || "stop",
  );

  return wasActive;
}

// 128. XÓA TUYẾN DẪN ĐƯỜNG
export function clearNavigationRoute() {
  stopNavigation({
    clearRoute: true,

    source: "clear-route",
  });

  return true;
}

// 129. BẬT / TẮT BÁM VỊ TRÍ
export function setNavigationFollowLocation(enabled) {
  const followLocation = enabled === true;

  updateNavigationState(
    {
      followLocation,
    },

    "follow-location",
  );

  if (
    followLocation &&
    navigationState.active &&
    !navigationState.paused &&
    isFreshGPSPosition(navigationState.position)
  ) {
    updateNavigationMapPosition(
      navigationState.position,

      {
        follow: true,
      },
    );
  }

  return followLocation;
}

// 130. CHUYỂN CHẾ ĐỘ BÁM VỊ TRÍ
export function toggleNavigationFollowLocation() {
  return setNavigationFollowLocation(!navigationState.followLocation);
}

// 131. ĐƯA BẢN ĐỒ VỀ VỊ TRÍ GPS
export function focusNavigationLocation() {
  if (
    !navigationState.active ||
    navigationState.paused ||
    !isFreshGPSPosition(navigationState.position)
  ) {
    return false;
  }

  updateNavigationState(
    {
      followLocation: true,
    },

    "focus-location",
  );

  return updateNavigationMapPosition(
    navigationState.position,

    {
      follow: true,

      zoom: 18,
    },
  );
}

// 132. LẤY VỊ TRÍ DẪN ĐƯỜNG
export function getNavigationPosition() {
  return clonePosition(navigationState.position);
}

// 133. LẤY HƯỚNG DI CHUYỂN
export function getNavigationHeading() {
  return navigationState.heading;
}

// 134. LẤY TỐC ĐỘ DI CHUYỂN
export function getNavigationSpeed() {
  return navigationState.speed;
}

// 135. LẤY ĐỘ CHÍNH XÁC GPS
export function getNavigationAccuracy() {
  return navigationState.accuracy;
}

// 136. LẤY CHỈ DẪN HIỆN TẠI
export function getCurrentNavigationInstruction() {
  const instruction = navigationState.instruction;

  if (!instruction) {
    return null;
  }

  return {
    ...instruction,

    ...(instruction.coordinate
      ? {
          coordinate: {
            ...instruction.coordinate,
          },
        }
      : {}),

    text: formatInstructionText(instruction),
  };
}

// 137. TÍNH PHẦN TRĂM TIẾN ĐỘ
export function getNavigationPercentage() {
  return clamp(
    Math.round(navigationState.routeProgress * 100),

    0,

    100,
  );
}

// 138. TÍNH THỜI ĐIỂM ĐẾN DỰ KIẾN
export function getEstimatedArrivalTime() {
  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.offRoute ||
    navigationState.rerouting ||
    navigationState.status !== "navigating" ||
    !isFreshGPSPosition(navigationState.position)
  ) {
    return null;
  }

  const remainingTime = navigationState.remainingTime;

  if (!Number.isFinite(remainingTime) || remainingTime < 0) {
    return null;
  }

  return Date.now() + remainingTime * 1000;
}

// 139. ĐỊNH DẠNG GIỜ ĐẾN DỰ KIẾN
export function formatEstimatedArrivalTime(language = getCurrentLanguage()) {
  const timestamp = getEstimatedArrivalTime();

  if (timestamp === null) {
    return "—";
  }

  try {
    return new Intl.DateTimeFormat(
      language === "en" ? "en-GB" : "vi-VN",

      {
        hour: "2-digit",

        minute: "2-digit",

        hour12: false,
      },
    ).format(new Date(timestamp));
  } catch {
    return "—";
  }
}

// 140. LẤY THÔNG TIN HÀNH TRÌNH
export function getNavigationSummary(language = getCurrentLanguage()) {
  return {
    active: navigationState.active,

    paused: navigationState.paused,

    arrived: navigationState.arrived,

    vehicle: navigationState.vehicle,

    weight: navigationState.weight,

    distance: formatNavigationDistance(
      navigationState.remainingDistance,

      language,
    ),

    time: formatNavigationTime(
      navigationState.remainingTime,

      language,
    ),

    speed: formatNavigationSpeed(
      navigationState.speed,

      language,
    ),

    arrivalTime: formatEstimatedArrivalTime(language),

    percentage: getNavigationPercentage(),

    nextStop: getNextNavigationStop(),

    destination: getNavigationDestination(),

    instruction: getCurrentNavigationInstruction(),

    offRoute: navigationState.offRoute,

    rerouting: navigationState.rerouting,
  };
}

// 141. THỐNG KÊ THEO DÕI GPS
export function getNavigationGPSStats() {
  return {
    supported: isGeolocationSupported(),

    secureContext: isSecureNavigationContext(),

    watching: isGPSWatching(),

    active: navigationState.active,

    paused: navigationState.paused,

    status: navigationState.status,

    accuracy: navigationState.accuracy,

    heading: navigationState.heading,

    speed: navigationState.speed,

    hasAccuratePosition: lastAccuratePosition !== null,

    hasRouteProjection: lastRouteProjection !== null,

    startedFromGPS: navigationStartedFromGPS,

    lastPositionUpdate: lastPositionUpdate || null,

    updateInterval: MIN_UPDATE_INTERVAL,

    maxAccuracy: MAX_GPS_ACCURACY,
  };
}

// 142. CẤU HÌNH TÌM LẠI ĐƯỜNG
const MAX_REROUTE_ATTEMPTS = 3;

const REROUTE_RETRY_DELAY = 30000;

const MAX_ARRIVAL_ACCURACY = 25;

const STOP_PROGRESS_TOLERANCE = 60;

const DESTINATION_PROGRESS_TOLERANCE = 50;

const MISSED_STOP_DISTANCE = 100;

// 143. TRẠNG THÁI TÌM LẠI ĐƯỜNG
let rerouteAttempts = 0;

let rerouteSuccessCount = 0;

let rerouteFailureCount = 0;

let lastRerouteFailure = 0;

let rerouteStatsSessionId = -1;

// 144. ĐẶT LẠI THỐNG KÊ
function resetRerouteStatistics() {
  rerouteAttempts = 0;

  rerouteSuccessCount = 0;

  rerouteFailureCount = 0;

  lastRerouteFailure = 0;

  rerouteStatsSessionId = navigationSessionId;
}

function ensureRerouteStatistics() {
  if (rerouteStatsSessionId !== navigationSessionId) {
    resetRerouteStatistics();
  }
}

// 145. NỘI DUNG BỔ SUNG
Object.assign(navigationTexts.vi, {
  rerouteOffline: "Bạn đang ngoại tuyến. Chưa thể tìm lại đường.",

  rerouteUnavailable: "Chức năng tìm lại đường chưa sẵn sàng.",

  rerouteLimit: "Chưa thể tìm lại đường. Bạn hãy thử lại khi an toàn.",

  retryReroute: "Thử tìm lại đường",

  missedStop: "Bạn có thể đã đi qua điểm dừng.",

  returnToStop: "Tiếp tục hành trình qua điểm dừng chưa đến.",

  estimatedRoute: "Tuyến đường và thời gian chỉ mang tính ước tính.",

  busOffRoute: "Vị trí hiện tại có thể không khớp với tuyến xe buýt.",

  arrivalGPSWeak: "Đang xác nhận vị trí đến nơi...",

  safetyNotice: "Hãy tuân thủ biển báo và quy định giao thông.",
});

Object.assign(navigationTexts.en, {
  rerouteOffline: "You are offline. Unable to find a new route.",

  rerouteUnavailable: "Rerouting is not available yet.",

  rerouteLimit: "Unable to reroute. Please try again when safe.",

  retryReroute: "Retry rerouting",

  missedStop: "You may have passed your stop.",

  returnToStop: "Continue your journey through the remaining stop.",

  estimatedRoute: "Route and travel time are estimates only.",

  busOffRoute: "Your location may not match the bus route.",

  arrivalGPSWeak: "Confirming your arrival...",

  safetyNotice: "Follow traffic signs and regulations.",
});

// 146. KIỂM TRA KẾT NỐI MẠNG
function isNavigationOnline() {
  return navigator.onLine !== false;
}

// 147. KIỂM TRA ĐỘ CHÍNH XÁC KHI XÁC NHẬN ĐẾN NƠI
function isArrivalPositionAccurate(position) {
  return Boolean(
    position &&
    Number.isFinite(position.accuracy) &&
    position.accuracy <= MAX_ARRIVAL_ACCURACY &&
    isFreshGPSPosition(position),
  );
}

// 148. KIỂM TRA CÓ THỂ TÌM LẠI ĐƯỜNG
function canRequestReroute(options = {}) {
  ensureRerouteStatistics();

  const texts = getTexts();

  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.arrived
  ) {
    return {
      allowed: false,

      code: "inactive-navigation",

      message: "",
    };
  }

  if (navigationState.rerouting) {
    return {
      allowed: false,

      code: "reroute-in-progress",

      message: texts.rerouting,
    };
  }

  if (typeof rerouteHandler !== "function") {
    return {
      allowed: false,

      code: "reroute-unavailable",

      message: texts.rerouteUnavailable,
    };
  }

  if (!isNavigationOnline()) {
    return {
      allowed: false,

      code: "offline",

      message: texts.rerouteOffline,
    };
  }

  if (
    !isAccurateGPSPosition(navigationState.position) ||
    !isFreshGPSPosition(navigationState.position)
  ) {
    return {
      allowed: false,

      code: "gps-weak",

      message: texts.gpsWeak,
    };
  }

  // Không tự động tìm lại đường khi đang sử dụng xe buýt.
  // Hình học tuyến xe buýt có thể chỉ là dữ liệu ước tính.
  if (navigationState.vehicle === "bus" && options.manual !== true) {
    return {
      allowed: false,

      code: "bus-manual-only",

      message: texts.busOffRoute,
    };
  }

  const now = Date.now();

  if (lastRerouteTime > 0 && now - lastRerouteTime < REROUTE_COOLDOWN) {
    return {
      allowed: false,

      code: "reroute-cooldown",

      message: "",
    };
  }

  if (options.manual !== true && rerouteAttempts >= MAX_REROUTE_ATTEMPTS) {
    return {
      allowed: false,

      code: "reroute-limit",

      message: texts.rerouteLimit,
    };
  }

  if (
    options.manual !== true &&
    lastRerouteFailure > 0 &&
    now - lastRerouteFailure < REROUTE_RETRY_DELAY
  ) {
    return {
      allowed: false,

      code: "retry-delay",

      message: "",
    };
  }

  return {
    allowed: true,

    code: null,

    message: "",
  };
}

// 149. TẠO DỮ LIỆU TÌM LẠI ĐƯỜNG
function createRerouteRequest(position, reason, signal) {
  return {
    start: {
      latitude: position.latitude,

      longitude: position.longitude,

      name:
        getCurrentLanguage() === "en" ? "Current location" : "Vị trí hiện tại",
    },

    end: getNavigationDestination(),

    intermediateStops: getRemainingNavigationStops(),

    completedStops: navigationState.completedStops.map((stop) => ({ ...stop })),

    vehicle: navigationState.vehicle,

    weight: navigationState.weight,

    reason,

    signal,
  };
}

// 150. KIỂM TRA YÊU CẦU CÒN HỢP LỆ
function isCurrentRerouteRequest(sessionId, requestId, signal) {
  return (
    isCurrentNavigationSession(sessionId) &&
    requestId === rerouteRequestId &&
    !navigationState.paused &&
    !signal.aborted
  );
}

// 151. KIỂM TRA ĐIỂM HÀNH TRÌNH
function areNavigationPointsEqual(first, second) {
  if (!first || !second) {
    return false;
  }

  return getCoordinateDistance(first, second) <= 5;
}

// 152. KIỂM TRA TUYẾN MỚI
function validateReroutedJourney(route, request) {
  if (!validateNavigationRoute(route)) {
    return false;
  }

  if (route.vehicle !== request.vehicle || route.weight !== request.weight) {
    return false;
  }

  if (
    !areNavigationPointsEqual(
      route.end,

      request.end,
    )
  ) {
    return false;
  }

  if (route.stops.length !== request.intermediateStops.length) {
    return false;
  }

  // Đảm bảo không bỏ sót hoặc thay đổi thứ tự điểm dừng.
  for (let index = 0; index < route.stops.length; index++) {
    if (
      !areNavigationPointsEqual(
        route.stops[index],

        request.intermediateStops[index],
      )
    ) {
      return false;
    }
  }

  return true;
}

// 153. CHUẨN HÓA KẾT QUẢ TÌM LẠI ĐƯỜNG
function normalizeRerouteResponse(response, request) {
  if (!response || response.success === false) {
    return null;
  }

  const result = response.result || response;

  const options = {
    graph: response.graph || result.graph,

    coordinates: response.coordinates || result.coordinates,

    vehicle: request.vehicle,

    weight: request.weight,

    start: request.start,

    end: request.end,

    intermediateStops: request.intermediateStops,
  };

  const route = buildNavigationRoute(
    result,

    options,
  );

  if (
    !validateReroutedJourney(
      route,

      request,
    )
  ) {
    return null;
  }

  return {
    result,

    route,

    options,
  };
}

// 154. CẬP NHẬT TUYẾN DẪN ĐƯỜNG MỚI
function applyReroutedNavigation(route) {
  const completedStops = navigationState.completedStops.map((stop) => ({
    ...stop,
  }));

  navigationRoute = route;

  lastRouteProjection = null;

  lastInstructionKey = "";

  lastPositionUpdate = 0;

  offRouteCount = 0;

  arrivalCount = 0;

  stopArrivalCount = 0;

  updateNavigationState(
    {
      status: "navigating",

      totalDistance: route.totalDistance,

      totalTime: route.totalTime,

      traveledDistance: 0,

      remainingDistance: route.totalDistance,

      remainingTime: route.totalTime,

      routeProgress: 0,

      distanceToRoute: null,

      currentSegmentIndex: -1,

      currentLegIndex: 0,

      currentStepIndex: 0,

      nextStopIndex: 0,

      completedStops,

      instruction: null,

      offRoute: false,

      rerouting: false,

      errorCode: null,

      message: getTexts().rerouteSuccess,
    },

    "reroute-success",

    false,
  );
}

// 155. XỬ LÝ TÌM LẠI ĐƯỜNG THẤT BẠI
function handleRerouteFailure(error) {
  rerouteFailureCount++;

  lastRerouteFailure = Date.now();

  const message = getTexts().rerouteFailed;

  updateNavigationState(
    {
      status: "off-route",

      rerouting: false,

      offRoute: true,

      instruction: null,

      errorCode: "reroute-failed",

      message,
    },

    "reroute-failed",
  );

  dispatchNavigationEvent(
    NAVIGATION_REROUTE_EVENT,

    {
      phase: "failed",

      code: "reroute-failed",

      message,

      attempts: rerouteAttempts,
    },
  );

  dispatchNavigationEvent(
    NAVIGATION_ERROR_EVENT,

    {
      code: "reroute-failed",

      message,

      source: "reroute",
    },
  );

  console.warn(
    "PochiMap - Tìm lại đường thất bại:",

    error?.code || error?.name || "reroute-failed",
  );
}

// 156. YÊU CẦU DIJKSTRA TÌM LẠI ĐƯỜNG
export async function requestNavigationReroute(options = {}) {
  const availability = canRequestReroute(options);

  if (!availability.allowed) {
    return createNavigationResult(
      false,

      {
        code: availability.code,

        message: availability.message,
      },
    );
  }

  const position = clonePosition(navigationState.position);

  const sessionId = navigationSessionId;

  const requestId = ++rerouteRequestId;

  rerouteController?.abort();

  const controller = new AbortController();

  rerouteController = controller;

  const signal = controller.signal;

  const reason = options.reason || "off-route";

  const request = createRerouteRequest(
    position,

    reason,

    signal,
  );

  lastRerouteTime = Date.now();

  rerouteAttempts++;

  updateNavigationState(
    {
      status: "rerouting",

      rerouting: true,

      instruction: null,

      errorCode: null,

      message: getTexts().rerouting,
    },

    "reroute-start",
  );

  dispatchNavigationEvent(
    NAVIGATION_REROUTE_EVENT,

    {
      phase: "start",

      reason,

      requestId,
    },
  );

  try {
    if (
      !isCurrentRerouteRequest(
        sessionId,

        requestId,

        signal,
      )
    ) {
      return createNavigationResult(
        false,

        {
          code: "cancelled",
        },
      );
    }

    // Hàm này sẽ được đăng ký từ main.js.
    // main.js sử dụng Dijkstra để tính tuyến mới.
    const response = await rerouteHandler(request);

    if (
      !isCurrentRerouteRequest(
        sessionId,

        requestId,

        signal,
      )
    ) {
      return createNavigationResult(
        false,

        {
          code: "cancelled",
        },
      );
    }

    const normalized = normalizeRerouteResponse(
      response,

      request,
    );

    if (!normalized) {
      throw new Error("Invalid reroute result");
    }

    applyReroutedNavigation(normalized.route);

    rerouteSuccessCount++;

    rerouteAttempts = 0;

    lastRerouteFailure = 0;

    // Chỉ hiển thị tuyến mới sau khi kết quả được xác nhận.
    dispatchNavigationEvent(
      NAVIGATION_REROUTE_EVENT,

      {
        phase: "success",

        reason,

        requestId,

        result: normalized.result,

        options: normalized.options,

        routeInfo: getNavigationRouteInfo(),
      },
    );

    if (
      !isCurrentRerouteRequest(
        sessionId,

        requestId,

        signal,
      )
    ) {
      return createNavigationResult(
        false,

        {
          code: "cancelled",
        },
      );
    }

    dispatchNavigationEvent(
      NAVIGATION_CHANGE_EVENT,

      {
        source: "reroute-success",
      },
    );

    return createNavigationResult(
      true,

      {
        message: getTexts().rerouteSuccess,
      },
    );
  } catch (error) {
    if (
      !isCurrentRerouteRequest(
        sessionId,

        requestId,

        signal,
      )
    ) {
      return createNavigationResult(
        false,

        {
          code: "cancelled",
        },
      );
    }

    handleRerouteFailure(error);

    return createNavigationResult(
      false,

      {
        code: "reroute-failed",

        message: getTexts().rerouteFailed,
      },
    );
  } finally {
    if (rerouteController === controller) {
      rerouteController = null;
    }
  }
}

// 157. TÌM LẠI ĐƯỜNG THỦ CÔNG
export function retryNavigationReroute() {
  return requestNavigationReroute({
    manual: true,

    reason: "manual-retry",
  });
}

// 158. PHÁT HIỆN LỆCH TUYẾN
function processOffRouteDetection(position, projection) {
  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.rerouting ||
    !isAccurateGPSPosition(position)
  ) {
    return false;
  }

  ensureRerouteStatistics();

  const threshold = getOffRouteThreshold(position);

  const distanceToRoute = projection.distanceToRoute;

  if (distanceToRoute <= threshold) {
    offRouteCount = 0;

    if (navigationState.offRoute) {
      updateNavigationState(
        {
          status: "navigating",

          offRoute: false,

          errorCode: null,

          message: "",
        },

        "back-on-route",

        false,
      );

      rerouteAttempts = 0;
    }

    return false;
  }

  offRouteCount++;

  if (offRouteCount < OFF_ROUTE_CONFIRMATIONS) {
    return false;
  }

  const availability = canRequestReroute();

  updateNavigationState(
    {
      status: "off-route",

      offRoute: true,

      distanceToRoute,

      instruction: null,

      message: availability.message || getTexts().offRoute,
    },

    "off-route",
  );

  if (availability.allowed) {
    void requestNavigationReroute({
      reason: "off-route",
    });
  }

  return true;
}

// 159. KIỂM TRA ĐIỂM DỪNG
function isPositionAtJourneyStop(position, projection, stop) {
  if (!stop || !projection || !isArrivalPositionAccurate(position)) {
    return false;
  }

  const directDistance = getCoordinateDistance(
    position,

    stop,
  );

  const progressDistance = Math.abs(
    projection.distanceAlongRoute - stop.distanceAlongRoute,
  );

  return (
    directDistance <= STOP_ARRIVAL_DISTANCE &&
    progressDistance <= STOP_PROGRESS_TOLERANCE
  );
}

// 160. XÁC NHẬN ĐẾN ĐIỂM DỪNG
function completeNavigationStop(stop) {
  if (!stop) {
    return false;
  }

  const completedStop = {
    ...stop,

    completedAt: Date.now(),
  };

  const completedStops = [...navigationState.completedStops, completedStop];

  stopArrivalCount = 0;

  arrivalCount = 0;

  updateNavigationState(
    {
      completedStops,

      nextStopIndex: navigationState.nextStopIndex + 1,

      message: getTexts().stopReached,
    },

    "stop-reached",
  );

  dispatchNavigationEvent(
    NAVIGATION_STOP_EVENT,

    {
      phase: "reached",

      stop: completedStop,

      completedCount: completedStops.length,

      remainingCount: getRemainingNavigationStops().length,

      nextStop: getNextNavigationStop(),
    },
  );

  return true;
}

// 161. PHÁT HIỆN BỎ QUA ĐIỂM DỪNG
function hasPassedJourneyStop(projection, stop) {
  if (!projection || !stop) {
    return false;
  }

  return (
    projection.distanceAlongRoute >
    stop.distanceAlongRoute + MISSED_STOP_DISTANCE
  );
}

// 162. XỬ LÝ ĐIỂM DỪNG BỊ BỎ QUA
function handleMissedJourneyStop(stop) {
  updateNavigationState(
    {
      status: "off-route",

      offRoute: true,

      instruction: null,

      message: getTexts().missedStop,
    },

    "missed-stop",
  );

  const availability = canRequestReroute();

  if (availability.allowed) {
    void requestNavigationReroute({
      reason: "missed-stop",
    });
  }

  return false;
}

// 163. THEO DÕI ĐẾN ĐIỂM DỪNG
function processJourneyStopArrival(position, projection) {
  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.rerouting
  ) {
    return false;
  }

  const stop = getNextNavigationStop();

  if (!stop) {
    stopArrivalCount = 0;

    return false;
  }

  if (
    isPositionAtJourneyStop(
      position,

      projection,

      stop,
    )
  ) {
    stopArrivalCount++;

    if (stopArrivalCount >= ARRIVAL_CONFIRMATIONS) {
      return completeNavigationStop(stop);
    }

    return false;
  }

  stopArrivalCount = 0;

  if (
    isArrivalPositionAccurate(position) &&
    hasPassedJourneyStop(
      projection,

      stop,
    )
  ) {
    return handleMissedJourneyStop(stop);
  }

  return false;
}

// 164. KIỂM TRA ĐÃ QUA MỌI ĐIỂM DỪNG
export function areAllNavigationStopsCompleted() {
  if (!navigationRoute) {
    return false;
  }

  return navigationState.nextStopIndex >= navigationRoute.stops.length;
}

// 165. KIỂM TRA VỊ TRÍ ĐẾN ĐÍCH
function isPositionAtDestination(position, projection) {
  if (
    !navigationRoute ||
    !projection ||
    !isArrivalPositionAccurate(position) ||
    !areAllNavigationStopsCompleted()
  ) {
    return false;
  }

  const destination = navigationRoute.end;

  const directDistance = getCoordinateDistance(
    position,

    destination,
  );

  const remainingDistance = Math.max(
    0,

    navigationRoute.totalDistance - projection.distanceAlongRoute,
  );

  return (
    directDistance <= ARRIVAL_DISTANCE &&
    remainingDistance <= DESTINATION_PROGRESS_TOLERANCE
  );
}

// 166. TẠO THÔNG TIN HOÀN THÀNH
function createArrivalInformation(arrivedAt) {
  const startedAt = navigationState.startedAt;

  const elapsedTime = Number.isFinite(startedAt)
    ? Math.max(
        0,

        (arrivedAt - startedAt) / 1000,
      )
    : null;

  return {
    destination: getNavigationDestination(),

    completedStops: navigationState.completedStops.map((stop) => ({ ...stop })),

    vehicle: navigationState.vehicle,

    weight: navigationState.weight,

    elapsedTime,

    finalRouteDistance: navigationState.totalDistance,

    finalRouteEstimatedTime: navigationState.totalTime,

    rerouteCount: rerouteSuccessCount,

    startedAt,

    arrivedAt,
  };
}

// 167. HOÀN THÀNH HÀNH TRÌNH
function completeNavigationJourney() {
  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.arrived ||
    navigationState.rerouting ||
    !areAllNavigationStopsCompleted()
  ) {
    return false;
  }

  const arrivedAt = Date.now();

  const information = createArrivalInformation(arrivedAt);

  // Dừng GPS để tránh tiếp tục sử dụng pin sau khi đến nơi.
  stopGPSWatching();

  createNavigationSession();

  const instruction = {
    id: "arrived",

    type: "arrived",

    symbol: getInstructionSymbol("arrived"),

    text: getTexts().arrived,

    distance: 0,

    name: navigationRoute.end.name,
  };

  updateNavigationState(
    {
      status: "arrived",

      active: false,

      paused: false,

      arrived: true,

      rerouting: false,

      offRoute: false,

      followLocation: false,

      traveledDistance: navigationRoute.totalDistance,

      remainingDistance: 0,

      remainingTime: 0,

      routeProgress: 1,

      speed: null,

      instruction,

      arrivedAt,

      errorCode: null,

      message: getTexts().journeyCompleted,
    },

    "arrival",
  );

  dispatchNavigationEvent(
    NAVIGATION_ARRIVAL_EVENT,

    information,
  );

  return true;
}

// 168. THEO DÕI ĐẾN ĐÍCH
function processDestinationArrival(position, projection) {
  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.rerouting ||
    navigationState.offRoute
  ) {
    arrivalCount = 0;

    return false;
  }

  if (!areAllNavigationStopsCompleted()) {
    arrivalCount = 0;

    return false;
  }

  if (
    !isPositionAtDestination(
      position,

      projection,
    )
  ) {
    arrivalCount = 0;

    return false;
  }

  arrivalCount++;

  if (arrivalCount < ARRIVAL_CONFIRMATIONS) {
    updateNavigationState(
      {
        message: getTexts().arrivalGPSWeak,
      },

      "arrival-confirmation",

      false,
    );

    return false;
  }

  return completeNavigationJourney();
}

// 169. LẤY CÁC ĐIỂM DỪNG ĐÃ ĐẾN
export function getCompletedNavigationStops() {
  return navigationState.completedStops.map((stop) => ({ ...stop }));
}

// 170. THỐNG KÊ ĐIỂM DỪNG
export function getNavigationStopStats() {
  const completed = navigationState.completedStops.length;

  const remaining = getRemainingNavigationStops().length;

  return {
    total: completed + remaining,

    completed,

    remaining,

    nextStop: getNextNavigationStop(),

    allCompleted: areAllNavigationStopsCompleted(),
  };
}

// 171. LẤY TRẠNG THÁI LỆCH TUYẾN
export function getNavigationOffRouteInfo() {
  const position = navigationState.position;

  return {
    offRoute: navigationState.offRoute,

    distanceToRoute: navigationState.distanceToRoute,

    threshold: position ? getOffRouteThreshold(position) : null,

    confirmations: offRouteCount,

    requiredConfirmations: OFF_ROUTE_CONFIRMATIONS,

    rerouting: navigationState.rerouting,
  };
}

// 172. LẤY THỐNG KÊ TÌM LẠI ĐƯỜNG
export function getNavigationRerouteStats() {
  return {
    handlerRegistered: typeof rerouteHandler === "function",

    online: isNavigationOnline(),

    attempts: rerouteAttempts,

    successful: rerouteSuccessCount,

    failed: rerouteFailureCount,

    maxAutomaticAttempts: MAX_REROUTE_ATTEMPTS,

    lastRerouteTime: lastRerouteTime || null,

    lastFailureTime: lastRerouteFailure || null,

    cooldown: REROUTE_COOLDOWN,

    retryDelay: REROUTE_RETRY_DELAY,

    rerouting: navigationState.rerouting,
  };
}

// 173. LẤY TRẠNG THÁI HOÀN THÀNH
export function getNavigationArrivalInfo() {
  if (!navigationState.arrived || !navigationState.arrivedAt) {
    return null;
  }

  return createArrivalInformation(navigationState.arrivedAt);
}

// 174. KIỂM TRA CÓ THỂ THỬ LẠI
export function canRetryNavigationReroute() {
  return canRequestReroute({
    manual: true,
  }).allowed;
}

// 175. XỬ LÝ MẤT KẾT NỐI MẠNG
function handleNavigationOffline() {
  if (!navigationState.active) {
    return;
  }

  if (navigationState.rerouting) {
    rerouteRequestId++;

    rerouteController?.abort();

    rerouteController = null;

    updateNavigationState(
      {
        status: "off-route",

        rerouting: false,

        offRoute: true,

        message: getTexts().rerouteOffline,
      },

      "offline",
    );

    return;
  }

  // GPS vẫn có thể hoạt động khi không có Internet.
  // Giữ nguyên tuyến đã tải.
  if (navigationState.offRoute) {
    updateNavigationState(
      {
        message: getTexts().rerouteOffline,
      },

      "offline",
    );
  }
}

// 176. XỬ LÝ CÓ KẾT NỐI TRỞ LẠI
function handleNavigationOnline() {
  if (
    !navigationState.active ||
    navigationState.paused ||
    !navigationState.offRoute
  ) {
    return;
  }

  // Chờ vị trí GPS mới trước khi quyết định tìm lại đường.
  updateNavigationState(
    {
      message: getTexts().offRoute,
    },

    "online",
  );
}

// 177. ĐĂNG KÝ SỰ KIỆN KẾT NỐI
function bindNavigationNetworkEvents(signal) {
  window.addEventListener(
    "offline",

    handleNavigationOffline,

    { signal },
  );

  window.addEventListener(
    "online",

    handleNavigationOnline,

    { signal },
  );
}

// 178. TRẠNG THÁI GIAO DIỆN
let navigationUIController = null;

let navigationUIElements = {};

let navigationUIOptions = {};

let navigationUIInitialized = false;

let navigationUIRefreshTimer = null;

// 179. NỘI DUNG GIAO DIỆN
const navigationUITexts = {
  vi: {
    start: "Bắt đầu dẫn đường",

    pause: "Tạm dừng",

    resume: "Tiếp tục",

    stop: "Kết thúc",

    follow: "Bám vị trí",

    focus: "Về vị trí hiện tại",

    retry: "Tìm lại đường",

    distance: "Khoảng cách còn lại",

    time: "Thời gian còn lại",

    arrivalTime: "Dự kiến đến",

    speed: "Tốc độ",

    accuracy: "Độ chính xác GPS",

    progress: "Tiến độ hành trình",

    nextStop: "Điểm dừng tiếp theo",

    destination: "Điểm đến",

    completed: "Đã hoàn thành hành trình",

    ready: "Sẵn sàng dẫn đường",

    unavailable: "Chưa có tuyến đường",

    paused: "Đang tạm dừng",

    waiting: "Đang xác định vị trí...",

    navigating: "Đang dẫn đường",

    weak: "Tín hiệu GPS yếu",

    offRoute: "Bạn có thể đang lệch tuyến",

    rerouting: "Đang tìm lại đường...",

    error: "Không thể xác định vị trí",

    estimated: "Thông tin chỉ mang tính ước tính.",

    safety:
      "Hãy tuân thủ biển báo và không thao tác điện thoại khi đang lái xe.",
  },

  en: {
    start: "Start navigation",

    pause: "Pause",

    resume: "Resume",

    stop: "End navigation",

    follow: "Follow location",

    focus: "My current location",

    retry: "Find a new route",

    distance: "Remaining distance",

    time: "Remaining time",

    arrivalTime: "Estimated arrival",

    speed: "Speed",

    accuracy: "GPS accuracy",

    progress: "Journey progress",

    nextStop: "Next stop",

    destination: "Destination",

    completed: "Journey completed",

    ready: "Ready to navigate",

    unavailable: "No route available",

    paused: "Paused",

    waiting: "Finding your location...",

    navigating: "Navigating",

    weak: "Weak GPS signal",

    offRoute: "You may be off route",

    rerouting: "Finding a new route...",

    error: "Unable to determine location",

    estimated: "Information is estimated.",

    safety: "Follow traffic signs and do not operate your phone while driving.",
  },
};

// 180. LẤY NGÔN NGỮ GIAO DIỆN
function getNavigationUITexts(language = getCurrentLanguage()) {
  return navigationUITexts[language] || navigationUITexts.vi;
}

// 181. TÌM PHẦN TỬ HTML
function findNavigationUIElement(providedElement, selectors) {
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

// 182. THU THẬP PHẦN TỬ GIAO DIỆN
function collectNavigationUIElements(provided = {}) {
  const selectors = {
    panel: [
      "#navigation-panel",
      "#navigation-container",
      "[data-navigation-panel]",
    ],

    startButton: [
      "#start-navigation-button",
      "#start-navigation",
      "[data-navigation-action='start']",
    ],

    pauseButton: [
      "#pause-navigation-button",
      "#pause-navigation",
      "[data-navigation-action='pause']",
    ],

    stopButton: [
      "#stop-navigation-button",
      "#end-navigation-button",
      "#stop-navigation",
      "[data-navigation-action='stop']",
    ],

    followButton: [
      "#navigation-follow-button",
      "#follow-location-button",
      "[data-navigation-action='follow']",
    ],

    focusButton: [
      "#navigation-location-button",
      "[data-navigation-action='focus']",
    ],

    retryButton: [
      "#retry-navigation-button",
      "#reroute-button",
      "[data-navigation-action='retry']",
    ],

    instruction: [
      "#navigation-instruction",
      "#navigation-instruction-text",
      "[data-navigation-value='instruction']",
    ],

    instructionIcon: [
      "#navigation-instruction-icon",
      "[data-navigation-value='symbol']",
    ],

    roadName: ["#navigation-road-name", "[data-navigation-value='road']"],

    distance: [
      "#navigation-distance",
      "#navigation-remaining-distance",
      "[data-navigation-value='distance']",
    ],

    time: [
      "#navigation-time",
      "#navigation-remaining-time",
      "[data-navigation-value='time']",
    ],

    arrivalTime: [
      "#navigation-arrival-time",
      "[data-navigation-value='arrival-time']",
    ],

    speed: ["#navigation-speed", "[data-navigation-value='speed']"],

    accuracy: [
      "#navigation-accuracy",
      "#navigation-gps-accuracy",
      "[data-navigation-value='accuracy']",
    ],

    status: ["#navigation-status", "[data-navigation-value='status']"],

    message: ["#navigation-message", "[data-navigation-value='message']"],

    progressBar: [
      "#navigation-progress-bar",
      "[data-navigation-value='progress-bar']",
    ],

    progressText: [
      "#navigation-progress-text",
      "[data-navigation-value='progress']",
    ],

    nextStop: ["#navigation-next-stop", "[data-navigation-value='next-stop']"],

    destination: [
      "#navigation-destination",
      "[data-navigation-value='destination']",
    ],

    safety: ["#navigation-safety-notice", "[data-navigation-value='safety']"],

    journeyDetails: ["#journey-details-container"],
  };

  const elements = {};

  for (const [key, candidates] of Object.entries(selectors)) {
    elements[key] = findNavigationUIElement(
      provided[key],

      candidates,
    );
  }

  return elements;
}

// 183. CẬP NHẬT VĂN BẢN
function setNavigationUIText(element, value) {
  if (!element) {
    return;
  }

  const text = String(value ?? "");

  if (element.textContent !== text) {
    element.textContent = text;
  }
}

// 184. CẬP NHẬT NỘI DUNG NÚT
function setNavigationButtonText(button, value) {
  if (!button) {
    return;
  }

  const label = button.querySelector(
    "[data-button-label], .button-text, .button-label",
  );

  if (label) {
    setNavigationUIText(
      label,

      value,
    );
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

  button.setAttribute(
    "aria-label",

    value,
  );

  button.title = value;
}

// 185. HIỂN THỊ / ẨN PHẦN TỬ
function setNavigationUIVisible(element, visible) {
  if (!element) {
    return;
  }

  element.hidden = !visible;

  element.classList.toggle(
    "is-hidden",

    !visible,
  );
}

// 186. BẬT / TẮT NÚT
function setNavigationButtonEnabled(button, enabled) {
  if (!button) {
    return;
  }

  if ("disabled" in button) {
    button.disabled = !enabled;
  }

  button.setAttribute(
    "aria-disabled",

    String(!enabled),
  );
}

// 187. ĐỊNH DẠNG ĐỘ CHÍNH XÁC GPS
function formatNavigationAccuracy(accuracy) {
  if (!Number.isFinite(accuracy) || accuracy < 0) {
    return "—";
  }

  return `±${Math.round(accuracy)} m`;
}

// 188. LẤY NỘI DUNG TRẠNG THÁI
function getNavigationUIStatus(language = getCurrentLanguage()) {
  const texts = getNavigationUITexts(language);

  const statuses = {
    idle: texts.unavailable,

    ready: texts.ready,

    "waiting-gps": texts.waiting,

    navigating: texts.navigating,

    paused: texts.paused,

    "gps-weak": texts.weak,

    "gps-error": texts.error,

    "off-route": texts.offRoute,

    rerouting: texts.rerouting,

    arrived: texts.completed,

    error: texts.error,
  };

  return statuses[navigationState.status] || texts.ready;
}

// 189. CẬP NHẬT THANH TIẾN ĐỘ
function renderNavigationProgress() {
  const percentage = getNavigationPercentage();

  const progressBar = navigationUIElements.progressBar;

  if (progressBar) {
    if (progressBar.tagName === "PROGRESS") {
      progressBar.max = 100;

      progressBar.value = percentage;
    } else {
      progressBar.style.width = `${percentage}%`;

      progressBar.setAttribute(
        "role",

        "progressbar",
      );

      progressBar.setAttribute(
        "aria-valuemin",

        "0",
      );

      progressBar.setAttribute(
        "aria-valuemax",

        "100",
      );

      progressBar.setAttribute(
        "aria-valuenow",

        String(percentage),
      );
    }
  }

  setNavigationUIText(
    navigationUIElements.progressText,

    `${percentage}%`,
  );
}

// 190. CẬP NHẬT HƯỚNG DẪN
function renderNavigationInstruction() {
  const elements = navigationUIElements;

  const instruction = getCurrentNavigationInstruction();

  const status = navigationState.status;

  const canShowInstruction =
    (status === "navigating" || status === "arrived") &&
    !navigationState.offRoute &&
    !navigationState.rerouting &&
    !navigationState.paused;

  const visibleInstruction = canShowInstruction ? instruction : null;

  setNavigationUIText(
    elements.instruction,

    visibleInstruction?.text || getNavigationUIStatus(),
  );

  let symbol = visibleInstruction?.symbol || "↑";

  if (navigationState.offRoute || navigationState.rerouting) {
    symbol = "↻";
  } else if (navigationState.paused) {
    symbol = "Ⅱ";
  } else if (status === "gps-weak" || status === "gps-error") {
    symbol = "!";
  } else if (status === "waiting-gps") {
    symbol = "◎";
  }

  setNavigationUIText(
    elements.instructionIcon,

    symbol,
  );

  setNavigationUIText(
    elements.roadName,

    visibleInstruction?.roadName || "",
  );

  setNavigationUIVisible(
    elements.roadName,

    Boolean(visibleInstruction?.roadName),
  );
}

// 191. CẬP NHẬT THÔNG TIN GPS
function renderNavigationGPS() {
  const elements = navigationUIElements;

  const position = navigationState.position;

  const fresh =
    navigationState.active &&
    !navigationState.paused &&
    isFreshGPSPosition(position);

  setNavigationUIText(
    elements.speed,

    fresh ? formatNavigationSpeed(navigationState.speed) : "—",
  );

  setNavigationUIText(
    elements.accuracy,

    fresh ? formatNavigationAccuracy(navigationState.accuracy) : "—",
  );

  if (elements.accuracy) {
    elements.accuracy.dataset.gpsQuality = !fresh
      ? "unknown"
      : isAccurateGPSPosition(position)
        ? "good"
        : "weak";
  }
}

// 192. CẬP NHẬT THÔNG TIN HÀNH TRÌNH
function renderNavigationSummary() {
  const elements = navigationUIElements;

  const summary = getNavigationSummary();

  const texts = getNavigationUITexts();

  const reliable = !navigationState.offRoute && !navigationState.rerouting;

  setNavigationUIText(
    elements.distance,

    reliable ? summary.distance : "—",
  );

  setNavigationUIText(
    elements.time,

    reliable ? summary.time : "—",
  );

  setNavigationUIText(
    elements.arrivalTime,

    summary.arrivalTime,
  );

  setNavigationUIText(
    elements.nextStop,

    summary.nextStop
      ? `${texts.nextStop}: ${
          summary.nextStop.name || summary.nextStop.index + 1
        }`
      : "",
  );

  setNavigationUIVisible(
    elements.nextStop,

    Boolean(summary.nextStop),
  );

  setNavigationUIText(
    elements.destination,

    summary.destination
      ? `${texts.destination}: ${summary.destination.name || "—"}`
      : "",
  );

  renderNavigationProgress();

  renderNavigationGPS();
}

// 193. CẬP NHẬT CÁC NÚT ĐIỀU KHIỂN
function renderNavigationControls() {
  const elements = navigationUIElements;

  const texts = getNavigationUITexts();

  const active = navigationState.active;

  const paused = navigationState.paused;

  const arrived = navigationState.arrived;

  const rerouting = navigationState.rerouting;

  const hasRoute = hasNavigationRoute();

  setNavigationUIVisible(
    elements.startButton,

    !active && !arrived,
  );

  setNavigationButtonEnabled(
    elements.startButton,

    hasRoute && !active,
  );

  setNavigationButtonText(
    elements.startButton,

    texts.start,
  );

  setNavigationUIVisible(
    elements.pauseButton,

    active,
  );

  setNavigationButtonText(
    elements.pauseButton,

    paused ? texts.resume : texts.pause,
  );

  setNavigationUIVisible(
    elements.stopButton,

    active || arrived,
  );

  setNavigationButtonText(
    elements.stopButton,

    texts.stop,
  );

  setNavigationUIVisible(
    elements.followButton,

    active,
  );

  setNavigationButtonEnabled(
    elements.followButton,

    active && !paused,
  );

  setNavigationButtonText(
    elements.followButton,

    texts.follow,
  );

  if (elements.followButton) {
    elements.followButton.classList.toggle(
      "is-active",

      navigationState.followLocation,
    );

    elements.followButton.setAttribute(
      "aria-pressed",

      String(navigationState.followLocation),
    );
  }

  setNavigationUIVisible(
    elements.focusButton,

    active,
  );

  setNavigationButtonEnabled(
    elements.focusButton,

    active && !paused && isFreshGPSPosition(navigationState.position),
  );

  setNavigationButtonText(
    elements.focusButton,

    texts.focus,
  );

  setNavigationUIVisible(
    elements.retryButton,

    active && navigationState.offRoute && !rerouting,
  );

  setNavigationButtonEnabled(
    elements.retryButton,

    active && navigationState.offRoute && canRetryNavigationReroute(),
  );

  setNavigationButtonText(
    elements.retryButton,

    texts.retry,
  );
}

// 194. CẬP NHẬT TRẠNG THÁI
function renderNavigationStatus() {
  const elements = navigationUIElements;

  const texts = getNavigationUITexts();

  const status = navigationState.status;

  setNavigationUIText(
    elements.status,

    getNavigationUIStatus(),
  );

  setNavigationUIText(
    elements.message,

    navigationState.message || "",
  );

  setNavigationUIVisible(
    elements.message,

    Boolean(navigationState.message),
  );

  setNavigationUIText(
    elements.safety,

    texts.safety,
  );

  if (elements.panel) {
    elements.panel.dataset.navigationStatus = status;

    elements.panel.classList.toggle(
      "is-navigating",

      navigationState.active,
    );

    elements.panel.classList.toggle(
      "is-paused",

      navigationState.paused,
    );

    elements.panel.classList.toggle(
      "is-off-route",

      navigationState.offRoute,
    );

    elements.panel.classList.toggle(
      "is-rerouting",

      navigationState.rerouting,
    );

    elements.panel.classList.toggle(
      "is-arrived",

      navigationState.arrived,
    );

    elements.panel.setAttribute(
      "aria-busy",

      String(navigationState.rerouting || status === "waiting-gps"),
    );
  }
}

// 195. CẬP NHẬT CHI TIẾT HÀNH TRÌNH
function notifyNavigationJourneyUI(source) {
  const handler = navigationUIOptions.onJourneyUpdate;

  if (typeof handler !== "function") {
    return;
  }

  try {
    handler({
      source,

      state: getNavigationState(),

      summary: getNavigationSummary(),

      progress: getCurrentRouteProgress(),

      routeInfo: getNavigationRouteInfo(),

      completedStops: getCompletedNavigationStops(),

      remainingStops: getRemainingNavigationStops(),

      instruction: getCurrentNavigationInstruction(),
    });
  } catch (error) {
    console.warn(
      "PochiMap - Không thể cập nhật chi tiết hành trình:",

      error?.name || "UIError",
    );
  }
}

// 196. CẬP NHẬT TOÀN BỘ GIAO DIỆN
export function renderNavigationUI(options = {}) {
  if (!navigationUIInitialized) {
    return false;
  }

  const visible = navigationState.active || navigationState.arrived;

  setNavigationUIVisible(
    navigationUIElements.panel,

    visible,
  );

  renderNavigationControls();

  renderNavigationStatus();

  renderNavigationInstruction();

  renderNavigationSummary();

  if (options.notify !== false) {
    notifyNavigationJourneyUI(options.source || "render");
  }

  return true;
}

// 197. XỬ LÝ NÚT BẮT ĐẦU
async function handleNavigationStartButton() {
  if (navigationState.active) {
    return;
  }

  const handler = navigationUIOptions.onStartRequest;

  // main.js có thể kiểm tra vị trí xuất phát trước khi dẫn đường.
  if (typeof handler === "function") {
    try {
      await handler();
    } catch (error) {
      dispatchNavigationError(
        "start-error",

        "start-button",
      );
    }

    return;
  }

  startNavigation();
}

// 198. XỬ LÝ NÚT KẾT THÚC
function handleNavigationStopButton() {
  const handler = navigationUIOptions.onStopRequest;

  if (typeof handler === "function") {
    handler();

    return;
  }

  stopNavigation();
}

// 199. XỬ LÝ NÚT TÌM LẠI ĐƯỜNG
async function handleNavigationRetryButton() {
  if (!canRetryNavigationReroute()) {
    return;
  }

  await retryNavigationReroute();

  renderNavigationUI({
    source: "retry-button",
  });
}

// 200. ĐĂNG KÝ SỰ KIỆN NÚT
function bindNavigationUIButton(button, handler, signal) {
  if (!button) {
    return;
  }

  button.addEventListener(
    "click",

    (event) => {
      event.preventDefault();

      if (button.disabled || button.getAttribute("aria-disabled") === "true") {
        return;
      }

      handler(event);
    },

    { signal },
  );
}

// 201. KẾT NỐI CÁC NÚT
function bindNavigationUIControls(signal) {
  const elements = navigationUIElements;

  bindNavigationUIButton(
    elements.startButton,

    handleNavigationStartButton,

    signal,
  );

  bindNavigationUIButton(
    elements.pauseButton,

    toggleNavigationPause,

    signal,
  );

  bindNavigationUIButton(
    elements.stopButton,

    handleNavigationStopButton,

    signal,
  );

  bindNavigationUIButton(
    elements.followButton,

    toggleNavigationFollowLocation,

    signal,
  );

  bindNavigationUIButton(
    elements.focusButton,

    focusNavigationLocation,

    signal,
  );

  bindNavigationUIButton(
    elements.retryButton,

    handleNavigationRetryButton,

    signal,
  );
}

// 202. XỬ LÝ THAY ĐỔI TRẠNG THÁI
function handleNavigationUIChange(event) {
  renderNavigationUI({
    source: event.detail?.source || "navigation-change",
  });
}

// 203. XỬ LÝ THAY ĐỔI VỊ TRÍ
function handleNavigationUIPosition(event) {
  renderNavigationUI({
    source: "gps-position",

    notify: false,
  });
}

// 204. XỬ LÝ TÌM LẠI ĐƯỜNG
function handleNavigationUIReroute(event) {
  const detail = event.detail || {};

  const handler = navigationUIOptions.onReroute;

  if (typeof handler === "function") {
    handler(detail);
  }

  renderNavigationUI({
    source: `reroute-${detail.phase || "change"}`,
  });
}

// 205. XỬ LÝ ĐẾN ĐIỂM DỪNG
function handleNavigationUIStopReached(event) {
  const handler = navigationUIOptions.onStopReached;

  if (typeof handler === "function") {
    handler(event.detail || {});
  }

  renderNavigationUI({
    source: "stop-reached",
  });
}

// 206. XỬ LÝ HOÀN THÀNH HÀNH TRÌNH
function handleNavigationUIArrival(event) {
  const handler = navigationUIOptions.onArrival;

  if (typeof handler === "function") {
    handler(event.detail || {});
  }

  renderNavigationUI({
    source: "arrival",
  });
}

// 207. XỬ LÝ LỖI DẪN ĐƯỜNG
function handleNavigationUIError(event) {
  const handler = navigationUIOptions.onError;

  if (typeof handler === "function") {
    handler(event.detail || {});
  }

  renderNavigationUI({
    source: "navigation-error",
  });
}

// 208. ĐĂNG KÝ SỰ KIỆN MODULE
function bindNavigationUIEvents(signal) {
  const events = [
    [NAVIGATION_CHANGE_EVENT, handleNavigationUIChange],

    [NAVIGATION_POSITION_EVENT, handleNavigationUIPosition],

    [NAVIGATION_INSTRUCTION_EVENT, handleNavigationUIChange],

    [NAVIGATION_REROUTE_EVENT, handleNavigationUIReroute],

    [NAVIGATION_STOP_EVENT, handleNavigationUIStopReached],

    [NAVIGATION_ARRIVAL_EVENT, handleNavigationUIArrival],

    [NAVIGATION_ERROR_EVENT, handleNavigationUIError],
  ];

  for (const [eventName, handler] of events) {
    document.addEventListener(
      eventName,

      handler,

      { signal },
    );
  }
}

// 209. CẬP NHẬT NGÔN NGỮ
export function refreshNavigationUI(language = getCurrentLanguage()) {
  const texts = getNavigationUITexts(language);

  document.querySelectorAll("[data-navigation-text]").forEach((element) => {
    const key = element.dataset.navigationText;

    if (texts[key]) {
      setNavigationUIText(
        element,

        texts[key],
      );
    }
  });

  if (navigationState.instruction) {
    navigationState.instruction = {
      ...navigationState.instruction,

      text: formatInstructionText(
        navigationState.instruction,

        language,
      ),
    };
  }

  return renderNavigationUI({
    source: "language",

    notify: false,
  });
}

// 210. CẬP NHẬT KHI MỞ LẠI TRANG
function handleNavigationVisibility() {
  if (document.hidden) {
    return;
  }

  if (
    navigationState.active &&
    !navigationState.paused &&
    !navigationState.rerouting &&
    !isFreshGPSPosition(navigationState.position)
  ) {
    offRouteCount = 0;

    arrivalCount = 0;

    stopArrivalCount = 0;

    updateNavigationState(
      {
        status: "waiting-gps",

        speed: null,

        accuracy: null,

        message: getTexts().waitingGPS,
      },

      "visibility",
    );
  }

  renderNavigationUI({
    source: "visibility",
  });
}

// 211. KIỂM TRA GPS ĐỊNH KỲ
function refreshNavigationGPSStatus() {
  if (
    !navigationState.active ||
    navigationState.paused ||
    navigationState.rerouting ||
    document.hidden
  ) {
    return;
  }

  if (
    navigationState.status === "navigating" &&
    !isFreshGPSPosition(navigationState.position)
  ) {
    offRouteCount = 0;

    arrivalCount = 0;

    stopArrivalCount = 0;

    updateNavigationState(
      {
        status: "gps-weak",

        speed: null,

        accuracy: null,

        message: getTexts().gpsWeak,
      },

      "gps-stale",
    );
  }

  renderNavigationGPS();

  renderNavigationControls();

  setNavigationUIText(
    navigationUIElements.arrivalTime,

    formatEstimatedArrivalTime(),
  );
}

// 212. KHỞI TẠO BỘ KIỂM TRA GPS
function startNavigationUIRefresh() {
  stopNavigationUIRefresh();

  navigationUIRefreshTimer = window.setInterval(
    refreshNavigationGPSStatus,

    2000,
  );
}

// 213. DỪNG BỘ KIỂM TRA GPS
function stopNavigationUIRefresh() {
  if (navigationUIRefreshTimer !== null) {
    window.clearInterval(navigationUIRefreshTimer);

    navigationUIRefreshTimer = null;
  }
}

// 214. XỬ LÝ KHI RỜI TRANG
function handleNavigationPageHide() {
  if (navigationState.active && !navigationState.paused) {
    pauseNavigation();
  }

  stopNavigationUIRefresh();
}

// 215. XỬ LÝ KHI QUAY LẠI TRANG
function handleNavigationPageShow() {
  if (!navigationUIInitialized) {
    return;
  }

  startNavigationUIRefresh();

  renderNavigationUI({
    source: "page-show",
  });
}

// 216. ĐĂNG KÝ VÒNG ĐỜI TRANG
function bindNavigationPageEvents(signal) {
  document.addEventListener(
    "visibilitychange",

    handleNavigationVisibility,

    { signal },
  );

  window.addEventListener(
    "pagehide",

    handleNavigationPageHide,

    { signal },
  );

  window.addEventListener(
    "pageshow",

    handleNavigationPageShow,

    { signal },
  );
}

// 217. THIẾT LẬP HÀM TÌM LẠI ĐƯỜNG
export function configureNavigationReroute(handler) {
  if (navigationState.rerouting) {
    return false;
  }

  if (handler !== null && typeof handler !== "function") {
    return false;
  }

  rerouteHandler = handler;

  return true;
}

// 218. KHỞI TẠO GIAO DIỆN DẪN ĐƯỜNG
export function initNavigationUI(options = {}) {
  navigationUIController?.abort();

  stopNavigationUIRefresh();

  navigationUIOptions = {
    ...options,
  };

  navigationUIElements = collectNavigationUIElements(options.elements || {});

  navigationUIController = new AbortController();

  const signal = navigationUIController.signal;

  if (typeof options.onRerouteRequest === "function") {
    configureNavigationReroute(options.onRerouteRequest);
  }

  if (options.bindControls !== false) {
    bindNavigationUIControls(signal);
  }

  bindNavigationUIEvents(signal);

  bindNavigationNetworkEvents(signal);

  bindNavigationPageEvents(signal);

  navigationUIInitialized = true;

  startNavigationUIRefresh();

  refreshNavigationUI();

  return {
    success: true,

    hasPanel: Boolean(navigationUIElements.panel),

    hasStartButton: Boolean(navigationUIElements.startButton),

    missingElements: Object.entries(navigationUIElements)

      .filter(([key, element]) => !element)

      .map(([key]) => key),
  };
}

// 219. KIỂM TRA KHỞI TẠO
export function isNavigationUIInitialized() {
  return navigationUIInitialized;
}

// 220. LẤY THỐNG KÊ GIAO DIỆN
export function getNavigationUIStats() {
  const elements = Object.entries(navigationUIElements);

  return {
    initialized: navigationUIInitialized,

    totalElements: elements.length,

    connectedElements: elements.filter(([key, element]) => Boolean(element))
      .length,

    missingElements: elements

      .filter(([key, element]) => !element)

      .map(([key]) => key),

    refreshRunning: navigationUIRefreshTimer !== null,

    controlsBound:
      navigationUIInitialized && navigationUIOptions.bindControls !== false,

    rerouteHandlerRegistered: typeof rerouteHandler === "function",
  };
}

// 221. LẤY THỐNG KÊ MODULE
export function getNavigationModuleStats() {
  return {
    route: getNavigationRouteInfo(),

    gps: getNavigationGPSStats(),

    progress: getCurrentRouteProgress(),

    stops: getNavigationStopStats(),

    offRoute: getNavigationOffRouteInfo(),

    reroute: getNavigationRerouteStats(),

    ui: getNavigationUIStats(),
  };
}

// 222. HỦY GIAO DIỆN DẪN ĐƯỜNG
export function destroyNavigationUI() {
  navigationUIController?.abort();

  navigationUIController = null;

  stopNavigationUIRefresh();

  stopNavigation({
    clearRoute: true,

    source: "destroy",
  });

  setNavigationUIVisible(
    navigationUIElements.panel,

    false,
  );

  rerouteHandler = null;

  navigationUIElements = {};

  navigationUIOptions = {};

  navigationUIInitialized = false;
}

// THU GỌN VÀ MỞ RỘNG BẢNG DẪN ĐƯỜNG
const navigationCollapsePanel = document.getElementById("navigation-panel");

const navigationCollapseButton = document.getElementById(
  "toggle-navigation-panel",
);

if (navigationCollapsePanel && navigationCollapseButton) {
  navigationCollapseButton.addEventListener("click", () => {
    const collapsed = navigationCollapsePanel.classList.toggle("is-collapsed");

    const isEnglish = document.documentElement.lang === "en";

    const label = collapsed
      ? isEnglish
        ? "Expand navigation panel"
        : "Mở rộng bảng dẫn đường"
      : isEnglish
        ? "Collapse navigation panel"
        : "Thu gọn bảng dẫn đường";

    navigationCollapseButton.setAttribute("aria-expanded", String(!collapsed));

    navigationCollapseButton.setAttribute("aria-label", label);

    navigationCollapseButton.title = label;
  });
}
