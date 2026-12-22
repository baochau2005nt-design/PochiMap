import L from "leaflet";

// POCHIMAP - HIỂN THỊ HÀNH TRÌNH
// 1. ĐƯỜNG DẪN TÀI NGUYÊN
const ASSET_URL = import.meta.env.BASE_URL;

const MARKER_ICON_PATH = `${ASSET_URL}assets/icons/markers/`;

// 2. CẤU HÌNH HIỂN THỊ
const ROUTE_WEIGHT = 6;

const BUS_ROUTE_WEIGHT = 6;

const WALK_ROUTE_WEIGHT = 4;

const ROUTE_OPACITY = 0.9;

const MAX_ROUTE_ZOOM = 17;

const ROUTE_PADDING = 35;

// 3. QUẢN LÝ LỚP HÀNH TRÌNH
// Quản lý riêng các lớp hành trình của từng bản đồ.
const routeStates = new WeakMap();

// 4. MÀU SẮC GIAO THÔNG
// Giữ nguyên ý nghĩa màu giao thông khi chuyển đổi chủ đề giao diện.
const trafficColors = {
  free: "#4caf50",

  busy: "#ffc107",

  jam: "#ef5350",
};

// 5. MÀU SẮC PHƯƠNG TIỆN
const transportColors = {
  bus: "#6696d4",

  walk: "#85828c",

  transfer: "#a78bca",
};

// 6. MÀU SẮC THEO CHỦ ĐỀ
const themeColors = {
  pink: {
    route: "#e879a5",

    stop: "#df8eaf",
  },

  green: {
    route: "#479b70",

    stop: "#39845a",
  },

  blue: {
    route: "#518ed1",

    stop: "#447bb8",
  },

  yellow: {
    route: "#d6a53b",

    stop: "#bc8b26",
  },
};

// 7. LẤY CHỦ ĐỀ HIỆN TẠI
function getCurrentTheme() {
  const theme = document.documentElement.dataset.theme;

  return Object.hasOwn(
    themeColors,

    theme,
  )
    ? theme
    : "pink";
}

// 8. LẤY MÀU CHỦ ĐỀ
function getThemeColors() {
  return themeColors[getCurrentTheme()];
}

// 9. LẤY NGÔN NGỮ HIỆN TẠI
function getLanguage() {
  const language = document.documentElement.lang;

  return language === "en" ? "en" : "vi";
}

// 10. LẤY MÀU GIAO THÔNG
function getTrafficColor(trafficLevel) {
  if (
    Object.hasOwn(
      trafficColors,

      trafficLevel,
    )
  ) {
    return trafficColors[trafficLevel];
  }

  return getThemeColors().route;
}

// 11. KIỂM TRA TỌA ĐỘ
function isValidCoordinate(coordinate) {
  return (
    Array.isArray(coordinate) &&
    coordinate.length >= 2 &&
    Number.isFinite(coordinate[0]) &&
    Number.isFinite(coordinate[1]) &&
    Math.abs(coordinate[0]) <= 90 &&
    Math.abs(coordinate[1]) <= 180
  );
}

// 12. CHUYỂN ĐỔI TỌA ĐỘ ĐỈNH
function getVertexCoordinate(vertex) {
  if (!vertex) {
    return null;
  }

  const coordinate = [vertex.latitude, vertex.longitude];

  return isValidCoordinate(coordinate) ? coordinate : null;
}

// 13. SO SÁNH HAI TỌA ĐỘ
function isSameCoordinate(first, second) {
  return first && second && first[0] === second[0] && first[1] === second[1];
}

// 14. THÊM TỌA ĐỘ KHÔNG TRÙNG
function appendCoordinate(coordinates, coordinate) {
  if (!isValidCoordinate(coordinate)) {
    return;
  }

  const previous = coordinates[coordinates.length - 1];

  if (
    isSameCoordinate(
      previous,

      coordinate,
    )
  ) {
    return;
  }

  coordinates.push([coordinate[0], coordinate[1]]);
}

// 15. GHÉP DANH SÁCH TỌA ĐỘ
function appendCoordinates(target, source) {
  if (!Array.isArray(source)) {
    return;
  }

  for (const coordinate of source) {
    appendCoordinate(
      target,

      coordinate,
    );
  }
}

// 16. KIỂM TRA HÌNH HỌC CẠNH
function hasValidGeometry(edge) {
  return (
    Array.isArray(edge?.coordinates) &&
    edge.coordinates.length >= 2 &&
    edge.coordinates.every(isValidCoordinate)
  );
}

// 17. LẤY TỌA ĐỘ CỦA CẠNH
function getEdgeCoordinates(edge, vertexMap) {
  if (!edge) {
    return [];
  }

  // Ưu tiên hình học đường đi đã được chuẩn bị trước.
  if (hasValidGeometry(edge)) {
    const coordinates = [];

    appendCoordinates(
      coordinates,

      edge.coordinates,
    );

    return coordinates;
  }

  // Sử dụng tọa độ hai đỉnh nếu cạnh không có hình học.
  const from = getVertexCoordinate(vertexMap.get(edge.from));

  const to = getVertexCoordinate(vertexMap.get(edge.to));

  if (!from || !to) {
    return [];
  }

  if (isSameCoordinate(from, to)) {
    return [from];
  }

  return [from, to];
}

// 18. TẠO BẢNG TRA CỨU ĐỈNH
function createVertexMap(vertices) {
  const vertexMap = new Map();

  if (!Array.isArray(vertices)) {
    return vertexMap;
  }

  for (const vertex of vertices) {
    if (!vertex || vertex.id === undefined || vertex.id === null) {
      continue;
    }

    vertexMap.set(
      vertex.id,

      vertex,
    );
  }

  return vertexMap;
}

// 19. TẠO KHÓA TRA CỨU CẠNH
function getEdgeKey(from, to) {
  return JSON.stringify([from, to]);
}

// 20. TẠO BẢNG TRA CỨU CẠNH
function createEdgeMap(edges) {
  const edgeMap = new Map();

  if (!Array.isArray(edges)) {
    return edgeMap;
  }

  for (const edge of edges) {
    if (!edge) {
      continue;
    }

    const key = getEdgeKey(
      edge.from,

      edge.to,
    );

    // Giữ danh sách cạnh song song thay vì ghi đè cạnh trước.
    if (!edgeMap.has(key)) {
      edgeMap.set(
        key,

        [],
      );
    }

    edgeMap.get(key).push(edge);
  }

  return edgeMap;
}

// 21. LẤY CẠNH DỰ PHÒNG
function getFallbackEdge(edgeMap, from, to, weight = "distance") {
  const edges = edgeMap.get(getEdgeKey(from, to));

  if (!edges?.length) {
    return null;
  }

  let bestEdge = null;

  let bestWeight = Infinity;

  for (const edge of edges) {
    const value =
      weight === "time" ? (edge.trafficTime ?? edge.time) : edge.distance;

    if (!Number.isFinite(value) || value < 0) {
      continue;
    }

    if (value < bestWeight) {
      bestWeight = value;

      bestEdge = edge;
    }
  }

  return bestEdge;
}

// 22. KIỂM TRA CẠNH ĐÃ CHỌN
function isMatchingEdge(edge, from, to) {
  return edge && edge.from === from && edge.to === to;
}

// 23. TẠO NỘI DUNG POPUP
function createPopupContent(title, description = "") {
  const container = document.createElement("div");

  container.className = "pochi-route-popup";

  const heading = document.createElement("strong");

  heading.textContent = String(title ?? "");

  container.appendChild(heading);

  if (description) {
    const paragraph = document.createElement("p");

    paragraph.textContent = String(description);

    paragraph.style.margin = "5px 0 0";

    container.appendChild(paragraph);
  }

  return container;
}

// 24. TẠO TRẠNG THÁI HÀNH TRÌNH
function createRouteState(map) {
  // Tách đường đi và điểm đánh dấu để quản lý dễ dàng hơn.
  const lineGroup = L.layerGroup();

  const markerGroup = L.layerGroup();

  const rootGroup = L.layerGroup([lineGroup, markerGroup]);

  rootGroup.addTo(map);

  const state = {
    rootGroup,

    lineGroup,

    markerGroup,

    layers: [],

    coordinates: [],

    routeType: null,

    routeData: null,

    options: {},

    theme: getCurrentTheme(),

    language: getLanguage(),
  };

  routeStates.set(
    map,

    state,
  );

  return state;
}

// 25. LẤY TRẠNG THÁI HÀNH TRÌNH
function getRouteState(map) {
  if (!map) {
    return null;
  }

  let state = routeStates.get(map);

  if (!state) {
    state = createRouteState(map);
  }

  if (!map.hasLayer(state.rootGroup)) {
    state.rootGroup.addTo(map);
  }

  return state;
}

// 26. THÊM LỚP HÀNH TRÌNH
function addRouteLayer(map, layer, type = "line") {
  if (!map || !layer) {
    return null;
  }

  const state = getRouteState(map);

  if (type === "marker") {
    state.markerGroup.addLayer(layer);
  } else {
    state.lineGroup.addLayer(layer);
  }

  state.layers.push(layer);

  return layer;
}

// 27. LƯU TỌA ĐỘ HÀNH TRÌNH
function saveRouteCoordinates(map, coordinates) {
  const state = getRouteState(map);

  appendCoordinates(
    state.coordinates,

    coordinates,
  );
}

// 28. LẤY TỌA ĐỘ HÀNH TRÌNH
export function getDisplayedRouteCoordinates(map) {
  const state = routeStates.get(map);

  if (!state) {
    return [];
  }

  // Trả về bản sao để tránh thay đổi dữ liệu gốc.
  return state.coordinates.map((coordinate) => [coordinate[0], coordinate[1]]);
}

// 29. KIỂM TRA HÀNH TRÌNH
export function hasDisplayedRoute(map) {
  const state = routeStates.get(map);

  return Boolean(
    state && state.layers.length > 0 && map.hasLayer(state.rootGroup),
  );
}

// 30. THỐNG KÊ LỚP BẢN ĐỒ
export function getRouteLayerStats(map) {
  const state = routeStates.get(map);

  return {
    routeType: state?.routeType ?? null,

    totalLayers: state?.layers.length ?? 0,

    lineLayers: state?.lineGroup.getLayers().length ?? 0,

    markerLayers: state?.markerGroup.getLayers().length ?? 0,

    coordinateCount: state?.coordinates.length ?? 0,
  };
}

// 31. XÓA HÀNH TRÌNH
export function clearRoute(map) {
  if (!map) {
    return;
  }

  const state = routeStates.get(map);

  if (!state) {
    return;
  }

  // Chỉ xóa các lớp thuộc hành trình hiện tại.
  // Không ảnh hưởng bản đồ nền, GPS, điểm xuất phát, điểm đến và các địa điểm được chọn.
  if (map.hasLayer(state.rootGroup)) {
    map.removeLayer(state.rootGroup);
  }

  state.lineGroup.clearLayers();

  state.markerGroup.clearLayers();

  state.rootGroup.clearLayers();

  state.layers.length = 0;

  state.coordinates.length = 0;

  state.routeData = null;

  routeStates.delete(map);
}

// 32. XÁC ĐỊNH PHƯƠNG TIỆN
function getRouteVehicle(graph, options = {}) {
  const vehicle = options.vehicle || graph?.vehicle || "motorcycle";

  const supportedVehicles = ["motorcycle", "car", "bicycle", "walking", "bus"];

  return supportedVehicles.includes(vehicle) ? vehicle : "motorcycle";
}

// 33. TÊN PHƯƠNG TIỆN
function getVehicleName(vehicle, language) {
  const names = {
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

  const name = names[vehicle] || names.motorcycle;

  return language === "en" ? name.en : name.vi;
}

// 34. KIỂM TRA TRỌNG SỐ
function normalizeWeight(weight) {
  return weight === "time" ? "time" : "distance";
}

// 35. LẤY GIÁ TRỊ KHÔNG ÂM
function getNonNegativeValue(value) {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

// 36. ĐỊNH DẠNG KHOẢNG CÁCH
function formatDistance(distance) {
  const value = getNonNegativeValue(distance);

  if (value < 1000) {
    return `${Math.round(value)} m`;
  }

  return `${(value / 1000).toFixed(2)} km`;
}

// 37. ĐỊNH DẠNG THỜI GIAN
function formatDuration(seconds, language) {
  const value = getNonNegativeValue(seconds);

  const isEnglish = language === "en";

  if (value < 60) {
    return `${Math.round(value)} ${isEnglish ? "sec" : "giây"}`;
  }

  return `${(value / 60).toFixed(1)} ${isEnglish ? "min" : "phút"}`;
}

// 38. LẤY THỜI GIAN DI CHUYỂN
function getEdgeTravelTime(edge) {
  return getNonNegativeValue(edge?.trafficTime ?? edge?.time);
}

// 39. TÊN TÌNH TRẠNG GIAO THÔNG
function getTrafficName(trafficLevel, language) {
  const names = {
    free: {
      vi: "Thông thoáng",
      en: "Free-flowing",
    },

    busy: {
      vi: "Đông xe",
      en: "Busy traffic",
    },

    jam: {
      vi: "Ùn tắc",
      en: "Traffic congestion",
    },

    unknown: {
      vi: "Chưa xác định",
      en: "Unknown traffic",
    },
  };

  const name = names[trafficLevel] || names.unknown;

  return language === "en" ? name.en : name.vi;
}

// 40. KIỂU HIỂN THỊ ĐƯỜNG BỘ
function getRoadEdgeStyle(edge, vehicle, options = {}) {
  const baseStyle = {
    weight: ROUTE_WEIGHT,

    opacity: ROUTE_OPACITY,

    lineCap: "round",

    lineJoin: "round",

    interactive: true,

    smoothFactor: 1,
  };

  // Người đi bộ không sử dụng màu sắc mô phỏng ùn tắc.
  if (vehicle === "walking") {
    return {
      ...baseStyle,

      color: getThemeColors().route,

      weight: WALK_ROUTE_WEIGHT,

      dashArray: "3 7",
    };
  }

  // Xe đạp sử dụng màu chủ đề.
  if (vehicle === "bicycle") {
    return {
      ...baseStyle,

      color: getThemeColors().route,

      weight: 5,

      dashArray: null,
    };
  }

  // Cho phép tắt màu giao thông khi cần hiển thị tuyến đơn sắc.
  const showTraffic = options.showTraffic !== false;

  return {
    ...baseStyle,

    color: showTraffic
      ? getTrafficColor(edge?.trafficLevel)
      : getThemeColors().route,

    dashArray: null,
  };
}

// 41. KIỂM TRA HÌNH HỌC XE BUÝT
function hasRealBusGeometry(edge) {
  return (
    edge?.type === "ride" &&
    edge.geometrySource === "osm-route" &&
    !edge.isDistanceEstimated &&
    hasValidGeometry(edge)
  );
}

// 42. KIỂU HIỂN THỊ XE BUÝT
function getBusEdgeStyle(edge) {
  const baseStyle = {
    opacity: ROUTE_OPACITY,

    lineCap: "round",

    lineJoin: "round",

    interactive: true,

    smoothFactor: 1,
  };

  // Đoạn di chuyển bằng xe buýt.
  if (edge.type === "ride") {
    return {
      ...baseStyle,

      color: transportColors.bus,

      weight: BUS_ROUTE_WEIGHT,

      dashArray: hasRealBusGeometry(edge) ? null : "9 6",
    };
  }

  // Đoạn đi bộ chuyển tuyến.
  if (edge.type === "transfer") {
    return {
      ...baseStyle,

      color: transportColors.transfer,

      weight: WALK_ROUTE_WEIGHT,

      dashArray: "6 6",
    };
  }

  // Đoạn đi bộ thông thường.
  return {
    ...baseStyle,

    color: transportColors.walk,

    weight: WALK_ROUTE_WEIGHT,

    dashArray: "2 7",
  };
}

// 43. LẤY SỐ TUYẾN XE BUÝT
function getBusRouteNumber(edge) {
  // routeNumber là thuộc tính của busGraph.js mới.
  // routeRef được giữ làm phương án tương thích cũ.
  const routeNumber = edge?.routeNumber ?? edge?.routeRef ?? "";

  return String(routeNumber).trim();
}

// 44. LẤY TÊN TUYẾN XE BUÝT
function getBusRouteName(edge) {
  return String(edge?.routeName ?? "").trim();
}

// 45. TẠO KHÓA KIỂU HIỂN THỊ
function createStyleKey(style) {
  return JSON.stringify([
    style.color,

    style.weight,

    style.opacity,

    style.dashArray ?? null,

    style.lineCap,

    style.lineJoin,

    style.interactive,

    style.smoothFactor,
  ]);
}

// 46. TẠO ĐOẠN ĐƯỜNG HIỂN THỊ
function createDisplaySegment(edge, coordinates, style, vehicle, options = {}) {
  const type = options.type || edge?.type || "road";

  const isBusRide = type === "ride";

  const trafficLevel = edge?.trafficLevel ?? "unknown";

  const showTraffic =
    options.showTraffic !== false &&
    (vehicle === "motorcycle" || vehicle === "car");

  return {
    type,

    vehicle,

    style,

    styleKey: createStyleKey(style),

    coordinates: coordinates.map((coordinate) => [
      coordinate[0],

      coordinate[1],
    ]),

    distance: getNonNegativeValue(edge?.distance),

    time: getEdgeTravelTime(edge),

    edgeCount: 1,

    legIndex: edge?.legIndex ?? 0,

    routeId: edge?.routeId ?? null,

    routeNumber: getBusRouteNumber(edge),

    routeName: getBusRouteName(edge),

    roadNames: new Set(edge?.roadName ? [edge.roadName] : []),

    trafficLevel,

    showTraffic,

    isEstimated:
      options.isEstimated === true ||
      edge?.isDistanceEstimated === true ||
      (isBusRide && !hasRealBusGeometry(edge)),
  };
}

// 47. KIỂM TRA KHẢ NĂNG GỘP ĐOẠN
function canMergeDisplaySegments(previous, current) {
  if (!previous || !current) {
    return false;
  }

  // Không gộp các loại đường khác nhau.
  if (
    previous.type !== current.type ||
    previous.vehicle !== current.vehicle ||
    previous.styleKey !== current.styleKey
  ) {
    return false;
  }

  // Không gộp qua điểm dừng trung gian của hành trình.
  if (previous.legIndex !== current.legIndex) {
    return false;
  }

  // Không gộp các tuyến xe buýt khác nhau.
  if (
    previous.routeId !== current.routeId ||
    previous.routeNumber !== current.routeNumber
  ) {
    return false;
  }

  // Giữ riêng đoạn có hình học thực tế và đoạn ước tính.
  if (previous.isEstimated !== current.isEstimated) {
    return false;
  }

  // Không làm mất thông tin tình trạng giao thông.
  if (previous.showTraffic && previous.trafficLevel !== current.trafficLevel) {
    return false;
  }

  const previousEnd = previous.coordinates[previous.coordinates.length - 1];

  const currentStart = current.coordinates[0];

  // Chỉ gộp khi hai đoạn thực sự nối tiếp nhau về tọa độ.
  return isSameCoordinate(
    previousEnd,

    currentStart,
  );
}

// 48. GỘP HAI ĐOẠN ĐƯỜNG
function mergeDisplaySegments(previous, current) {
  appendCoordinates(
    previous.coordinates,

    current.coordinates,
  );

  previous.distance += current.distance;

  previous.time += current.time;

  previous.edgeCount += current.edgeCount;

  for (const roadName of current.roadNames) {
    previous.roadNames.add(roadName);
  }

  return previous;
}

// 49. THÊM ĐOẠN HIỂN THỊ
function appendDisplaySegment(segments, segment) {
  const previous = segments[segments.length - 1];

  if (
    canMergeDisplaySegments(
      previous,

      segment,
    )
  ) {
    mergeDisplaySegments(
      previous,

      segment,
    );

    return;
  }

  segments.push(segment);
}

// 50. TẠO THÔNG TIN TÊN ĐƯỜNG
function getRoadNamesText(segment, language) {
  const roadNames = Array.from(segment.roadNames);

  if (roadNames.length === 0) {
    return "";
  }

  const MAX_ROAD_NAMES = 3;

  const displayedNames = roadNames.slice(
    0,

    MAX_ROAD_NAMES,
  );

  let text = displayedNames.join(" → ");

  const remaining = roadNames.length - displayedNames.length;

  if (remaining > 0) {
    text +=
      language === "en"
        ? ` (+${remaining} more)`
        : ` (+${remaining} đường khác)`;
  }

  return text;
}

// 51. TẠO POPUP ĐƯỜNG BỘ
function createRoadSegmentPopup(segment, language) {
  const isEnglish = language === "en";

  const title = getVehicleName(
    segment.vehicle,

    language,
  );

  const details = [
    formatDistance(segment.distance),

    formatDuration(
      segment.time,

      language,
    ),
  ];

  const roadNames = getRoadNamesText(
    segment,

    language,
  );

  if (roadNames) {
    details.push(roadNames);
  }

  if (segment.showTraffic) {
    const trafficName = getTrafficName(
      segment.trafficLevel,

      language,
    );

    details.push(
      isEnglish ? `${trafficName} (simulated)` : `${trafficName} (mô phỏng)`,
    );
  }

  if (segment.isEstimated) {
    details.push(isEnglish ? "Estimated segment" : "Đoạn đường ước tính");
  }

  return createPopupContent(
    title,

    details.join(" · "),
  );
}

// 52. TẠO POPUP XE BUÝT
function createBusSegmentPopup(segment, language) {
  const isEnglish = language === "en";

  let title;

  if (segment.type === "ride") {
    const busName = isEnglish ? "Bus" : "Xe buýt";

    title = [busName, segment.routeNumber].filter(Boolean).join(" ");
  } else if (segment.type === "transfer") {
    title = isEnglish ? "Walking transfer" : "Đi bộ chuyển tuyến";
  } else {
    title = isEnglish ? "Walking" : "Đi bộ";
  }

  const details = [];

  if (segment.type === "ride" && segment.routeName) {
    details.push(segment.routeName);
  }

  details.push(
    formatDistance(segment.distance),

    formatDuration(
      segment.time,

      language,
    ),
  );

  if (segment.type === "ride") {
    details.push(
      isEnglish
        ? `${segment.edgeCount} stop-to-stop segments`
        : `${segment.edgeCount} đoạn giữa các trạm`,
    );
  }

  if (segment.isEstimated) {
    details.push(
      isEnglish ? "Estimated geometry" : "Hình học đường đi ước tính",
    );
  }

  return createPopupContent(
    title,

    details.join(" · "),
  );
}

// 53. TẠO POPUP CHO ĐOẠN ĐƯỜNG
function createSegmentPopup(segment, language) {
  if (
    segment.type === "ride" ||
    segment.type === "walk" ||
    segment.type === "transfer"
  ) {
    return createBusSegmentPopup(
      segment,

      language,
    );
  }

  return createRoadSegmentPopup(
    segment,

    language,
  );
}

// 54. VẼ CÁC ĐOẠN ĐƯỜNG
function renderDisplaySegments(map, segments, language, options = {}) {
  for (const segment of segments) {
    if (segment.coordinates.length < 2) {
      continue;
    }

    const style = {
      ...segment.style,

      interactive: options.showPopups !== false,
    };

    const routeLayer = L.polyline(
      segment.coordinates,

      style,
    );

    // Chỉ tạo nội dung popup khi người dùng mở popup.
    if (options.showPopups !== false) {
      routeLayer.bindPopup(() =>
        createSegmentPopup(
          segment,

          language,
        ),
      );
    }

    addRouteLayer(
      map,

      routeLayer,

      "line",
    );

    saveRouteCoordinates(
      map,

      segment.coordinates,
    );
  }
}

// 55. CHUẨN BỊ TUYẾN ĐƯỜNG BỘ
function prepareRoadSegments(graph, path, pathEdges, options = {}) {
  const vertexMap = createVertexMap(graph.vertices);

  const vehicle = getRouteVehicle(
    graph,

    options,
  );

  const weight = normalizeWeight(options.weight);

  const segments = [];

  let edgeMap = null;

  let selectedEdgeCount = 0;

  let fallbackEdgeCount = 0;

  let skippedEdgeCount = 0;

  let drawableEdgeCount = 0;

  let mergeBarrier = false;

  for (let i = 0; i < path.length - 1; i++) {
    const from = path[i];

    const to = path[i + 1];

    const selectedEdge = pathEdges?.[i];

    let edge;

    // Ưu tiên cạnh thực tế do thuật toán lựa chọn.
    if (
      isMatchingEdge(
        selectedEdge,

        from,

        to,
      )
    ) {
      edge = selectedEdge;

      selectedEdgeCount++;
    } else {
      // Chỉ tạo bảng cạnh khi thực sự cần dự phòng.
      if (!edgeMap) {
        edgeMap = createEdgeMap(graph.edges);
      }

      edge = getFallbackEdge(
        edgeMap,

        from,

        to,

        weight,
      );

      if (edge) {
        fallbackEdgeCount++;
      }
    }

    // Không tự vẽ đường nối nếu không tìm thấy cạnh hợp lệ.
    if (!edge) {
      skippedEdgeCount++;

      mergeBarrier = true;

      continue;
    }

    const coordinates = getEdgeCoordinates(
      edge,

      vertexMap,
    );

    if (coordinates.length < 2) {
      skippedEdgeCount++;

      mergeBarrier = true;

      continue;
    }

    const style = getRoadEdgeStyle(
      edge,

      vehicle,

      options,
    );

    const segment = createDisplaySegment(
      edge,

      coordinates,

      style,

      vehicle,

      {
        type: "road",

        showTraffic: options.showTraffic,
      },
    );

    drawableEdgeCount++;

    if (mergeBarrier) {
      segments.push(segment);

      mergeBarrier = false;
    } else {
      appendDisplaySegment(
        segments,

        segment,
      );
    }
  }

  return {
    segments,

    vehicle,

    vertexMap,

    selectedEdgeCount,

    fallbackEdgeCount,

    skippedEdgeCount,

    drawableEdgeCount,
  };
}

// 56. KIỂM TRA CẠNH XE BUÝT
function isDrawableBusEdge(edge) {
  return (
    edge &&
    (edge.type === "ride" || edge.type === "walk" || edge.type === "transfer")
  );
}

// 57. CHUẨN BỊ TUYẾN XE BUÝT
function prepareBusSegments(pathEdges, vertexMap) {
  const segments = [];

  let drawableEdgeCount = 0;

  let skippedEdgeCount = 0;

  let geometryEdgeCount = 0;

  let estimatedEdgeCount = 0;

  let mergeBarrier = false;

  for (const edge of pathEdges) {
    // Lên xe và xuống xe không tạo ra đoạn di chuyển.
    if (!isDrawableBusEdge(edge)) {
      mergeBarrier = true;

      continue;
    }

    const coordinates = getEdgeCoordinates(
      edge,

      vertexMap,
    );

    if (coordinates.length < 2) {
      skippedEdgeCount++;

      mergeBarrier = true;

      continue;
    }

    const style = getBusEdgeStyle(edge);

    const segment = createDisplaySegment(
      edge,

      coordinates,

      style,

      "bus",

      {
        type: edge.type,

        showTraffic: false,
      },
    );

    if (edge.type === "ride") {
      if (hasRealBusGeometry(edge)) {
        geometryEdgeCount++;
      } else {
        estimatedEdgeCount++;
      }
    }

    drawableEdgeCount++;

    if (mergeBarrier) {
      segments.push(segment);

      mergeBarrier = false;
    } else {
      appendDisplaySegment(
        segments,

        segment,
      );
    }
  }

  return {
    segments,

    drawableEdgeCount,

    skippedEdgeCount,

    geometryEdgeCount,

    estimatedEdgeCount,
  };
}

// 58. CĂN CHỈNH KHUNG NHÌN
function fitRouteBounds(map, coordinates, options = {}) {
  if (!map || !Array.isArray(coordinates) || options.fitBounds === false) {
    return;
  }

  const validCoordinates = coordinates.filter(isValidCoordinate);

  if (validCoordinates.length === 0) {
    return;
  }

  const bounds = L.latLngBounds(validCoordinates);

  if (!bounds.isValid()) {
    return;
  }

  const padding =
    Number.isFinite(options.padding) && options.padding >= 0
      ? options.padding
      : ROUTE_PADDING;

  const maxZoom = Number.isFinite(options.maxZoom)
    ? Math.min(
        options.maxZoom,

        map.getMaxZoom(),
      )
    : Math.min(
        MAX_ROUTE_ZOOM,

        map.getMaxZoom(),
      );

  map.fitBounds(bounds, {
    padding: [padding, padding],

    maxZoom,

    animate: false,
  });
}

// 59. THỐNG KÊ HIỆU SUẤT HIỂN THỊ
function logDisplayPerformance(routeType, preparedRoute, executionTime) {
  const originalCount = preparedRoute.drawableEdgeCount;

  const layerCount = preparedRoute.segments.length;

  const reduction =
    originalCount > 0 ? (1 - layerCount / originalCount) * 100 : 0;

  const statistics = {
    "Loại hành trình": routeType,

    "Số cạnh có thể hiển thị": originalCount,

    "Số cạnh không hiển thị": preparedRoute.skippedEdgeCount,

    "Số polyline sau khi gộp": layerCount,

    "Số polyline giảm được": originalCount - layerCount,

    "Tỷ lệ giảm polyline": `${reduction.toFixed(2)}%`,

    "Thời gian xử lý và tạo lớp": `${executionTime.toFixed(2)} ms`,
  };

  if (routeType === "bus") {
    statistics["Cạnh xe buýt có hình học OSM"] =
      preparedRoute.geometryEdgeCount;

    statistics["Cạnh xe buýt ước tính"] = preparedRoute.estimatedEdgeCount;
  } else {
    statistics["Cạnh do thuật toán lựa chọn"] = preparedRoute.selectedEdgeCount;

    statistics["Cạnh tra cứu dự phòng"] = preparedRoute.fallbackEdgeCount;
  }

  console.log("POCHIMAP - HIỆU SUẤT HIỂN THỊ TUYẾN ĐƯỜNG");

  console.table(statistics);
}

// 60. HIỂN THỊ TUYẾN ĐƯỜNG BỘ
export function displayRoute(map, graph, path, pathEdges = null, options = {}) {
  const startTime = performance.now();

  // Giữ nguyên cách gọi hàm cũ. options là tham số bổ sung.
  if (
    !map ||
    !Array.isArray(graph?.vertices) ||
    !Array.isArray(graph?.edges) ||
    !Array.isArray(path) ||
    path.length === 0
  ) {
    console.error("PochiMap - Dữ liệu đường đi không hợp lệ.");

    return null;
  }

  const language = options.language || getLanguage();

  // Chuẩn bị dữ liệu trước khi xóa hành trình đang hiển thị.
  const preparedRoute = prepareRoadSegments(
    graph,

    path,

    pathEdges,

    options,
  );

  if (path.length > 1 && preparedRoute.segments.length === 0) {
    console.error("PochiMap - Không có đoạn đường hợp lệ để hiển thị.");

    return null;
  }

  clearRoute(map);

  const state = getRouteState(map);

  state.routeType = "road";

  state.language = language;

  state.options = {
    ...options,
  };

  // Lưu dữ liệu để có thể cập nhật màu sắc và ngôn ngữ mà không cần chạy lại Dijkstra.
  state.routeData = {
    graph,

    path,

    pathEdges,
  };

  renderDisplaySegments(
    map,

    preparedRoute.segments,

    language,

    options,
  );

  // Hỗ trợ trường hợp điểm xuất phát và điểm đến trùng nhau.
  if (path.length === 1) {
    const coordinate = getVertexCoordinate(
      preparedRoute.vertexMap.get(path[0]),
    );

    if (coordinate) {
      saveRouteCoordinates(
        map,

        [coordinate],
      );
    }
  }

  // Mặc định không tự căn chỉnh bản đồ đường bộ để tương thích với cách xử lý trong main.js.
  if (options.fitBounds === true) {
    fitRouteBounds(
      map,

      state.coordinates,

      options,
    );
  }

  const executionTime = performance.now() - startTime;

  logDisplayPerformance(
    "road",

    preparedRoute,

    executionTime,
  );

  return state.layers;
}

// 61. CẤU HÌNH BIỂU TƯỢNG
const BUS_STOP_ICON_SIZE = 30;

const INTERMEDIATE_STOP_WIDTH = 38;

const INTERMEDIATE_STOP_HEIGHT = 46;

// 62. TẠO BIỂU TƯỢNG TRẠM XE BUÝT
function createBusStopIcon(type) {
  const iconStyles = {
    board: {
      symbol: "↑",
      color: transportColors.bus,
    },

    alight: {
      symbol: "↓",
      color: transportColors.bus,
    },

    transfer: {
      symbol: "↔",
      color: transportColors.transfer,
    },
  };

  const style = iconStyles[type] || iconStyles.board;

  const container = document.createElement("div");

  Object.assign(container.style, {
    width: `${BUS_STOP_ICON_SIZE}px`,

    height: `${BUS_STOP_ICON_SIZE}px`,

    boxSizing: "border-box",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    background: style.color,

    color: "#ffffff",

    border: "3px solid white",

    borderRadius: "50%",

    boxShadow: "0 2px 7px rgba(0, 0, 0, 0.18)",

    fontSize: "18px",

    fontWeight: "bold",
  });

  container.textContent = style.symbol;

  return L.divIcon({
    className: "pochi-bus-stop-icon",

    html: container,

    iconSize: [BUS_STOP_ICON_SIZE, BUS_STOP_ICON_SIZE],

    iconAnchor: [BUS_STOP_ICON_SIZE / 2, BUS_STOP_ICON_SIZE / 2],

    popupAnchor: [0, -17],
  });
}

// 63. TÊN HOẠT ĐỘNG XE BUÝT
function getBusActionName(type, language) {
  const names = {
    board: {
      vi: "Lên xe buýt",

      en: "Board bus",
    },

    alight: {
      vi: "Xuống xe buýt",

      en: "Get off the bus",
    },

    transfer: {
      vi: "Chuyển tuyến xe buýt",

      en: "Bus transfer",
    },
  };

  const name = names[type] || names.board;

  return language === "en" ? name.en : name.vi;
}

// 64. LẤY TÊN TRẠM XE BUÝT
function getBusStationName(vertex, language) {
  return vertex?.name || (language === "en" ? "Bus stop" : "Trạm xe buýt");
}

// 65. THU THẬP HOẠT ĐỘNG TẠI TRẠM
function collectBusStopActions(pathEdges, vertexMap) {
  const actions = new Map();

  for (const edge of pathEdges) {
    if (!edge || (edge.type !== "board" && edge.type !== "alight")) {
      continue;
    }

    const stationId = edge.type === "board" ? edge.from : edge.to;

    const vertex = vertexMap.get(stationId);

    const coordinate = getVertexCoordinate(vertex);

    if (!coordinate) {
      continue;
    }

    // Phân biệt cùng một trạm xuất hiện ở các chặng khác nhau.
    const legIndex = edge.legIndex ?? 0;

    const key = JSON.stringify([stationId, legIndex]);

    if (!actions.has(key)) {
      actions.set(key, {
        stationId,

        vertex,

        coordinate,

        legIndex,

        type: edge.type,

        types: new Set(),

        routeNumbers: new Set(),

        boardingRoutes: new Set(),

        alightingRoutes: new Set(),

        waitingTime: 0,
      });
    }

    const action = actions.get(key);

    action.types.add(edge.type);

    const routeNumber = getBusRouteNumber(edge);

    if (routeNumber) {
      action.routeNumbers.add(routeNumber);
    }

    if (edge.type === "board") {
      if (routeNumber) {
        action.boardingRoutes.add(routeNumber);
      }

      action.waitingTime += getEdgeTravelTime(edge);
    }

    if (edge.type === "alight" && routeNumber) {
      action.alightingRoutes.add(routeNumber);
    }

    // Lên và xuống xe tại cùng trạm trong cùng một chặng.
    if (action.types.has("board") && action.types.has("alight")) {
      action.type = "transfer";
    }
  }

  return Array.from(actions.values());
}

// 66. TẠO POPUP TRẠM XE BUÝT
function createBusStopPopup(action, language) {
  const isEnglish = language === "en";

  const title = getBusActionName(
    action.type,

    language,
  );

  const details = [
    getBusStationName(
      action.vertex,

      language,
    ),
  ];

  const boardingRoutes = Array.from(action.boardingRoutes);

  const alightingRoutes = Array.from(action.alightingRoutes);

  if (alightingRoutes.length > 0) {
    const routeText = alightingRoutes.join(", ");

    details.push(
      isEnglish ? `Get off: ${routeText}` : `Xuống tuyến: ${routeText}`,
    );
  }

  if (boardingRoutes.length > 0) {
    const routeText = boardingRoutes.join(", ");

    details.push(isEnglish ? `Board: ${routeText}` : `Lên tuyến: ${routeText}`);
  }

  if (action.waitingTime > 0) {
    const waitingTime = formatDuration(
      action.waitingTime,

      language,
    );

    details.push(
      isEnglish
        ? `Estimated waiting: ${waitingTime}`
        : `Chờ xe ước tính: ${waitingTime}`,
    );
  }

  return createPopupContent(
    title,

    details.join(" · "),
  );
}

// 67. HIỂN THỊ TRẠM XE BUÝT
function displayBusStops(map, pathEdges, vertexMap, language, options = {}) {
  if (options.showBusStops === false) {
    return [];
  }

  const actions = collectBusStopActions(
    pathEdges,

    vertexMap,
  );

  const markers = [];

  for (const action of actions) {
    const title = getBusActionName(
      action.type,

      language,
    );

    const stationName = getBusStationName(
      action.vertex,

      language,
    );

    const marker = L.marker(
      action.coordinate,

      {
        icon: createBusStopIcon(action.type),

        title: `${title}: ${stationName}`,

        alt: `${title}: ${stationName}`,

        keyboard: true,

        riseOnHover: true,

        zIndexOffset: 200,
      },
    );

    if (options.showPopups !== false) {
      marker.bindPopup(() =>
        createBusStopPopup(
          action,

          language,
        ),
      );
    }

    addRouteLayer(
      map,

      marker,

      "marker",
    );

    markers.push(marker);
  }

  return markers;
}

// 68. TẠO BIỂU TƯỢNG DỰ PHÒNG
function createFallbackStopIcon(index) {
  const container = document.createElement("div");

  Object.assign(container.style, {
    width: "32px",

    height: "32px",

    boxSizing: "border-box",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    background: getThemeColors().stop,

    color: "#ffffff",

    border: "3px solid white",

    borderRadius: "50%",

    boxShadow: "0 2px 7px rgba(0, 0, 0, 0.18)",

    fontSize: "14px",

    fontWeight: "bold",
  });

  container.textContent = String(index + 1);

  return container;
}

// 69. TẠO ICON WEBP ĐIỂM DỪNG
function createIntermediateStopIcon(index) {
  const container = document.createElement("div");

  Object.assign(container.style, {
    position: "relative",

    width: `${INTERMEDIATE_STOP_WIDTH}px`,

    height: `${INTERMEDIATE_STOP_HEIGHT}px`,

    display: "flex",

    alignItems: "center",

    justifyContent: "center",
  });

  const image = document.createElement("img");

  image.src = `${MARKER_ICON_PATH}stop.webp`;

  image.alt = "";

  image.draggable = false;

  Object.assign(image.style, {
    width: "100%",

    height: "100%",

    objectFit: "contain",

    pointerEvents: "none",
  });

  const number = document.createElement("span");

  number.textContent = String(index + 1);

  Object.assign(number.style, {
    position: "absolute",

    top: "2px",

    right: "-4px",

    minWidth: "20px",

    height: "20px",

    padding: "0 3px",

    boxSizing: "border-box",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    background: getThemeColors().stop,

    color: "#ffffff",

    border: "2px solid white",

    borderRadius: "999px",

    fontSize: "11px",

    fontWeight: "bold",

    boxShadow: "0 1px 5px rgba(0, 0, 0, 0.2)",

    pointerEvents: "none",
  });

  // Sử dụng biểu tượng dự phòng nếu tài nguyên WebP bị lỗi.
  image.addEventListener(
    "error",

    () => {
      container.replaceChildren(createFallbackStopIcon(index));
    },

    { once: true },
  );

  container.append(
    image,

    number,
  );

  return L.divIcon({
    className: "pochi-journey-stop-icon",

    html: container,

    iconSize: [INTERMEDIATE_STOP_WIDTH, INTERMEDIATE_STOP_HEIGHT],

    iconAnchor: [INTERMEDIATE_STOP_WIDTH / 2, INTERMEDIATE_STOP_HEIGHT],

    popupAnchor: [0, -INTERMEDIATE_STOP_HEIGHT],
  });
}

// 70. LẤY TÊN ĐIỂM DỪNG
function getIntermediateStopName(stop, language) {
  if (language === "en") {
    return stop.nameEn || stop.name || "Unnamed stop";
  }

  return stop.nameVi || stop.name || "Điểm dừng chưa có tên";
}

// 71. TẠO POPUP ĐIỂM DỪNG
function createIntermediateStopPopup(stop, index, language) {
  const isEnglish = language === "en";

  const title = isEnglish ? `Stop ${index + 1}` : `Điểm dừng ${index + 1}`;

  const details = [
    getIntermediateStopName(
      stop,

      language,
    ),
  ];

  if (stop.address) {
    details.push(stop.address);
  }

  return createPopupContent(
    title,

    details.join(" · "),
  );
}

// 72. HIỂN THỊ ĐIỂM DỪNG TRUNG GIAN
function displayIntermediateStops(map, stops, language, options = {}) {
  if (options.showIntermediateStops === false || !Array.isArray(stops)) {
    return [];
  }

  const markers = [];

  stops.forEach((stop, index) => {
    const coordinate = getVertexCoordinate(stop);

    if (!coordinate) {
      return;
    }

    const stopName = getIntermediateStopName(
      stop,

      language,
    );

    const title =
      language === "en"
        ? `Stop ${index + 1}: ${stopName}`
        : `Điểm dừng ${index + 1}: ${stopName}`;

    const marker = L.marker(
      coordinate,

      {
        icon: createIntermediateStopIcon(index),

        title,

        alt: title,

        keyboard: true,

        riseOnHover: true,

        zIndexOffset: 300,
      },
    );

    if (options.showPopups !== false) {
      marker.bindPopup(() =>
        createIntermediateStopPopup(
          stop,

          index,

          language,
        ),
      );
    }

    addRouteLayer(
      map,

      marker,

      "marker",
    );

    markers.push(marker);
  });

  return markers;
}

// 73. LẤY TỌA ĐỘ CÁC ĐIỂM HÀNH TRÌNH
function getJourneyPointCoordinates(journeyPoints) {
  const coordinates = [];

  if (!Array.isArray(journeyPoints)) {
    return coordinates;
  }

  for (const point of journeyPoints) {
    const coordinate = getVertexCoordinate(point);

    if (coordinate) {
      appendCoordinate(
        coordinates,

        coordinate,
      );
    }
  }

  return coordinates;
}

// 74. TẠO TỌA ĐỘ CĂN CHỈNH BẢN ĐỒ
function createJourneyBoundsCoordinates(
  routeCoordinates,
  journeyPoints,
  intermediateStops,
) {
  const coordinates = [];

  appendCoordinates(
    coordinates,

    routeCoordinates,
  );

  appendCoordinates(
    coordinates,

    getJourneyPointCoordinates(journeyPoints),
  );

  appendCoordinates(
    coordinates,

    getJourneyPointCoordinates(intermediateStops),
  );

  return coordinates;
}

// 75. KIỂM TRA HÀNH TRÌNH XE BUÝT
function isValidBusResult(result) {
  return Boolean(
    result &&
    Array.isArray(result.graph?.vertices) &&
    Array.isArray(result.pathEdges),
  );
}

// 76. HIỂN THỊ HÀNH TRÌNH XE BUÝT
export function displayBusRoute(map, result, options = {}) {
  const startTime = performance.now();

  if (!map || !isValidBusResult(result)) {
    console.error("PochiMap - Hành trình xe buýt không hợp lệ.");

    return null;
  }

  const language = options.language || getLanguage();

  const vertexMap = createVertexMap(result.graph.vertices);

  // Chuẩn bị dữ liệu trước khi xóa tuyến đang hiển thị.
  const preparedRoute = prepareBusSegments(
    result.pathEdges,

    vertexMap,
  );

  const hasMovement = result.pathEdges.some(
    (edge) => isDrawableBusEdge(edge) && getNonNegativeValue(edge.distance) > 0,
  );

  if (hasMovement && preparedRoute.segments.length === 0) {
    console.error("PochiMap - Không có đoạn xe buýt hợp lệ để hiển thị.");

    return null;
  }

  clearRoute(map);

  const state = getRouteState(map);

  state.routeType = "bus";

  state.language = language;

  state.options = {
    ...options,
  };

  state.routeData = {
    result,
  };

  // Hiển thị đường di chuyển
  renderDisplaySegments(
    map,

    preparedRoute.segments,

    language,

    options,
  );

  // Hiển thị các trạm xe buýt
  displayBusStops(
    map,

    result.pathEdges,

    vertexMap,

    language,

    options,
  );

  // Hiển thị điểm dừng trung gian
  displayIntermediateStops(
    map,

    result.intermediateStops,

    language,

    options,
  );

  // Hỗ trợ hành trình không cần di chuyển khi các điểm trùng nhau.
  if (state.coordinates.length === 0) {
    const journeyCoordinates = getJourneyPointCoordinates(result.journeyPoints);

    saveRouteCoordinates(
      map,

      journeyCoordinates,
    );
  }

  // Căn chỉnh khung nhìn
  const boundsCoordinates = createJourneyBoundsCoordinates(
    state.coordinates,

    result.journeyPoints,

    result.intermediateStops,
  );

  fitRouteBounds(
    map,

    boundsCoordinates,

    options,
  );

  // Thống kê hiệu suất
  const executionTime = performance.now() - startTime;

  logDisplayPerformance(
    "bus",

    preparedRoute,

    executionTime,
  );

  console.table(getRouteLayerStats(map));

  return state.layers;
}

// 77. LẤY LOẠI HÀNH TRÌNH HIỆN TẠI
export function getDisplayedRouteType(map) {
  const state = routeStates.get(map);

  return state?.routeType ?? null;
}

// 78. LẤY TỌA ĐỘ THEO TỪNG ĐOẠN
// Sử dụng cho chức năng GPS.
// Giữ riêng từng polyline để tránh tự tạo đoạn nối giữa hai phần tuyến bị gián đoạn.
export function getDisplayedRouteSegments(map) {
  const state = routeStates.get(map);

  if (!state) {
    return [];
  }

  const segments = [];

  for (const layer of state.lineGroup.getLayers()) {
    if (!(layer instanceof L.Polyline)) {
      continue;
    }

    const latLngs = layer.getLatLngs();

    if (!Array.isArray(latLngs)) {
      continue;
    }

    const coordinates = [];

    for (const point of latLngs) {
      if (!point || Array.isArray(point)) {
        continue;
      }

      appendCoordinate(
        coordinates,

        [point.lat, point.lng],
      );
    }

    if (coordinates.length >= 2) {
      segments.push(coordinates);
    }
  }

  return segments;
}

// 79. CĂN CHỈNH TUYẾN HIỆN TẠI
export function fitDisplayedRoute(map, options = {}) {
  const state = routeStates.get(map);

  if (!state) {
    return false;
  }

  const coordinates = getDisplayedRouteCoordinates(map);

  const result = state.routeData?.result;

  const boundsCoordinates = createJourneyBoundsCoordinates(
    coordinates,

    result?.journeyPoints,

    result?.intermediateStops,
  );

  if (boundsCoordinates.length === 0) {
    return false;
  }

  fitRouteBounds(
    map,

    boundsCoordinates,

    {
      ...options,

      fitBounds: true,
    },
  );

  return true;
}

// 80. CẬP NHẬT HIỂN THỊ HÀNH TRÌNH
export function refreshRouteDisplay(map, options = {}) {
  const state = routeStates.get(map);

  if (!state || !state.routeData) {
    return null;
  }

  // Lưu dữ liệu trước khi displayRoute hoặc displayBusRoute xóa trạng thái hiện tại.
  const routeType = state.routeType;

  const routeData = state.routeData;

  const updatedOptions = {
    ...state.options,

    ...options,

    language: options.language || getLanguage(),

    // Không thay đổi khung nhìn khi đổi màu hoặc ngôn ngữ.
    fitBounds: options.fitBounds === true,
  };

  if (routeType === "bus") {
    return displayBusRoute(
      map,

      routeData.result,

      updatedOptions,
    );
  }

  if (routeType === "road") {
    return displayRoute(
      map,

      routeData.graph,

      routeData.path,

      routeData.pathEdges,

      updatedOptions,
    );
  }

  return null;
}

// 81. CẬP NHẬT MÀU CHỦ ĐỀ
export function refreshRouteTheme(map) {
  const state = routeStates.get(map);

  if (!state) {
    return null;
  }

  if (state.theme === getCurrentTheme()) {
    return state.layers;
  }

  return refreshRouteDisplay(
    map,

    {
      language: state.language,

      fitBounds: false,
    },
  );
}

// 82. CẬP NHẬT NGÔN NGỮ
export function refreshRouteLanguage(map, language = getLanguage()) {
  const state = routeStates.get(map);

  if (!state) {
    return null;
  }

  const normalizedLanguage = language === "en" ? "en" : "vi";

  if (state.language === normalizedLanguage) {
    return state.layers;
  }

  return refreshRouteDisplay(
    map,

    {
      language: normalizedLanguage,

      fitBounds: false,
    },
  );
}

// 83. BẬT TẮT MÀU GIAO THÔNG
export function setRouteTrafficVisibility(map, visible) {
  const state = routeStates.get(map);

  if (!state || state.routeType !== "road") {
    return null;
  }

  const showTraffic = Boolean(visible);

  const currentVisibility = state.options.showTraffic !== false;

  if (currentVisibility === showTraffic) {
    return state.layers;
  }

  return refreshRouteDisplay(
    map,

    {
      showTraffic,

      language: state.language,

      fitBounds: false,
    },
  );
}

// 84. BẬT TẮT TRẠM XE BUÝT
export function setBusStopsVisibility(map, visible) {
  const state = routeStates.get(map);

  if (!state || state.routeType !== "bus") {
    return null;
  }

  const showBusStops = Boolean(visible);

  const currentVisibility = state.options.showBusStops !== false;

  if (currentVisibility === showBusStops) {
    return state.layers;
  }

  return refreshRouteDisplay(
    map,

    {
      showBusStops,

      language: state.language,

      fitBounds: false,
    },
  );
}