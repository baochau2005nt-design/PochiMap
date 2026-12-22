import { calculateDistance } from "./osmGraph.js";
import { searchLocalAddress } from "./localAddressSearch.js";

// 1. CẤU HÌNH TÌM KIẾM
const PHOTON_URL = "https://photon.komoot.io/api/";
const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

const MAX_RESULTS = 8;
const MAX_CACHE_SIZE = 100;

const CACHE_DURATION = 10 * 60 * 1000;
const EMPTY_CACHE_DURATION = 30 * 1000;

const REQUEST_TIMEOUT = 4000;
const TOTAL_SEARCH_TIMEOUT = 8000;

const CITY_CENTER = {
  latitude: 10.7769,
  longitude: 106.7009,
};

const suggestionCache = new Map();
const addressCache = new Map();

let lastNominatimRequest = 0;
let nominatimQueue = Promise.resolve();

// 2. CHUẨN HÓA VĂN BẢN
function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐðÐ]/g, "d")
    .toLowerCase()
    .replace(/[.,;:()\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanSearchQuery(query) {
  return String(query ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeStreetName(value) {
  return normalizeText(value)
    .replace(/^(?:duong|street)\s+/, "")
    .replace(/\s+(?:street|st)$/, "")
    .replace(/^(?:3\s*\/\s*2|3 thang 2|ba thang hai)$/, "3 thang 2")
    .replace(/^(?:2\s*\/\s*9|2 thang 9|hai thang chin)$/, "2 thang 9")
    .replace(/^(?:30\s*\/\s*4|30 thang 4|ba muoi thang tu)$/, "30 thang 4")
    .trim();
}

function normalizeHouseNumber(value) {
  return String(value ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, "");
}

// 3. TÊN VIẾT TẮT
const placeAliases = {
  dhsp: "Trường Đại học Sư phạm Thành phố Hồ Chí Minh",
  hcmue: "Trường Đại học Sư phạm Thành phố Hồ Chí Minh",
  "dhsp tphcm": "Trường Đại học Sư phạm Thành phố Hồ Chí Minh",
  "dai hoc su pham tphcm": "Trường Đại học Sư phạm Thành phố Hồ Chí Minh",

  hcmus: "Trường Đại học Khoa học Tự nhiên",
  hcmut: "Trường Đại học Bách khoa",
  hutech: "Trường Đại học Công nghệ Thành phố Hồ Chí Minh",
  ueh: "Đại học Kinh tế Thành phố Hồ Chí Minh",
  uit: "Trường Đại học Công nghệ Thông tin",
  ussh: "Trường Đại học Khoa học Xã hội và Nhân văn",
  tdtu: "Trường Đại học Tôn Đức Thắng",
  ou: "Trường Đại học Mở Thành phố Hồ Chí Minh",

  dhbk: "Trường Đại học Bách khoa",
  dhkhtn: "Trường Đại học Khoa học Tự nhiên",
  dhcntt: "Trường Đại học Công nghệ Thông tin",

  tphcm: "Thành phố Hồ Chí Minh",
  hcm: "Hồ Chí Minh",
  sg: "Sài Gòn",
};

const commonAbbreviations = {
  dh: "đại học",
  cd: "cao đẳng",
  thpt: "trung học phổ thông",
  thcs: "trung học cơ sở",

  bv: "bệnh viện",
  pk: "phòng khám",

  cv: "công viên",
  tt: "trung tâm",
  tttm: "trung tâm thương mại",

  ubnd: "ủy ban nhân dân",

  tphcm: "Thành phố Hồ Chí Minh",
  hcm: "Hồ Chí Minh",
  sg: "Sài Gòn",
};

function expandAbbreviations(query) {
  const clean = cleanSearchQuery(query);
  const normalized = normalizeText(clean);

  if (Object.hasOwn(placeAliases, normalized)) {
    return placeAliases[normalized];
  }

  return clean
    .replace(/\btp\.?\s*hcm\b/gi, "Thành phố Hồ Chí Minh")
    .replace(/(^|[\s,])q\.?\s*(\d+)(?=$|[\s,])/gi, "$1Quận $2")
    .replace(/(^|[\s,])p\.?\s*(\d+)(?=$|[\s,])/gi, "$1Phường $2")
    .replace(/(^|[\s,])p\.\s*/gi, "$1Phường ")
    .replace(/(^|[\s,])q\.\s*/gi, "$1Quận ")
    .replace(/\btp\.\s*/gi, "Thành phố ")
    .split(/\s+/)
    .map((word) => {
      const key = normalizeText(word);

      if (Object.hasOwn(commonAbbreviations, key)) {
        return commonAbbreviations[key] + (word.endsWith(",") ? "," : "");
      }

      return word;
    })
    .join(" ");
}

// 4. PHÂN TÍCH ĐỊA CHỈ
function parseAddress(query) {
  const expanded = expandAbbreviations(query);

  let street = expanded
    .split(
      /,|\s+(?:phường|phuong|quận|quan|huyện|huyen|xã|xa|thành phố|thanh pho)\s+/i,
    )[0]
    .trim();

  street = street.replace(/^(?:hẻm|hem)\s+/i, "");

  const ward =
    expanded.match(
      /(?:^|[\s,])(?:phường|phuong|xã|xa)\s+([^,]+?)(?=\s+(?:quận|quan|huyện|huyen|thành phố|thanh pho)\s+|,|$)/i,
    )?.[1] || "";

  const district =
    expanded.match(
      /(?:^|[\s,])(?:quận|quan|huyện|huyen)\s+([^,]+?)(?=\s+(?:thành phố|thanh pho)\s+|,|$)/i,
    )?.[1] || "";

  let houseNumber = "";

  const normalizedStreet = normalizeStreetName(street);

  const isNumericStreet =
    /^\d+\s+thang\s+\d+$/.test(normalizedStreet) ||
    /^\d+\s*\/\s*\d+$/.test(normalizedStreet);

  if (!isNumericStreet) {
    houseNumber =
      street.match(/^(\d+[a-z]?(?:[/-]\d+[a-z]?)*)(?=\s|,|$)/i)?.[1] || "";

    if (houseNumber) {
      street = street.slice(houseNumber.length).replace(/^[\s,]+/, "");
    }
  }

  street = street.replace(/^(?:đường|duong|street)\s+/i, "").trim();

  const aliases = {
    "3 thang 2": "3 Tháng 2",
    "2 thang 9": "2 Tháng 9",
    "30 thang 4": "30 Tháng 4",
  };

  street = aliases[normalizeStreetName(street)] || street;

  const baseNumber = houseNumber.match(/^\d+/)?.[0] || "";

  return {
    original: cleanSearchQuery(query),
    expanded,
    street,
    houseNumber,
    baseNumber,
    ward,
    district,
  };
}

// 5. TẠO TRUY VẤN
function getSchoolSearchName(query) {
  return cleanSearchQuery(query)
    .replace(/^(?:trường|truong)\s+/i, "")
    .replace(
      /(?:,\s*|\s+)(?:(?:thành phố|thanh pho)\s+)?(?:hồ chí minh|ho chi minh|tphcm|hcm)$/i,
      "",
    )
    .trim();
}

function createSearchQueries(context, type) {
  const queries = [];

  function add(value) {
    const query = cleanSearchQuery(value);

    if (
      query.length >= 2 &&
      !queries.some((item) => item.toLowerCase() === query.toLowerCase())
    ) {
      queries.push(query);
    }
  }

  if (
    type === "school" ||
    /^(truong )?dai hoc\b/.test(normalizeText(context.expanded))
  ) {
    const name = getSchoolSearchName(context.expanded);

    add(`${name}, Hồ Chí Minh`);
    add(name);
    add(context.expanded);

    return queries.slice(0, 3);
  }

  const area = [
    context.ward ? `Phường ${context.ward}` : "",
    context.district ? `Quận ${context.district}` : "",
    "Hồ Chí Minh",
  ]
    .filter(Boolean)
    .join(", ");

  if (context.houseNumber && context.street) {
    add(`${context.houseNumber} ${context.street}, ${area}`);

    if (context.baseNumber !== context.houseNumber) {
      add(`${context.baseNumber} ${context.street}, ${area}`);
    }

    add(`${context.street}, ${area}`);
  } else {
    add(`${context.street}, ${area}`);
    add(context.expanded);
  }

  add(`${context.street}, Hồ Chí Minh`);
  add(context.original);

  return queries.slice(0, 4);
}

// 6. KIỂM TRA TỌA ĐỘ
function isValidCoordinates(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

function isHoChiMinhCity(properties) {
  const location = normalizeText(
    [
      properties.city,
      properties.county,
      properties.state,
      properties.locality,
      properties.district,
      properties.suburb,
      properties.display_name,
    ]
      .filter(Boolean)
      .join(" "),
  );

  return (
    location.includes("ho chi minh") ||
    location.includes("sai gon") ||
    location.includes("saigon") ||
    location.includes("hochiminh")
  );
}

function isVietnamLocation(properties, latitude, longitude) {
  const countryCode = String(
    properties.countrycode || properties.country_code || "",
  ).toUpperCase();

  if (countryCode) {
    return countryCode === "VN";
  }

  return (
    latitude >= 8 && latitude <= 24 && longitude >= 102 && longitude <= 110
  );
}

function getDistanceFromCityCenter(latitude, longitude) {
  return (
    calculateDistance(
      CITY_CENTER.latitude,
      CITY_CENTER.longitude,
      latitude,
      longitude,
    ) / 1000
  );
}

// 7. TẠO ĐỊA CHỈ HIỂN THỊ
function createAddress(properties) {
  const parts = [
    [properties.housenumber, properties.street].filter(Boolean).join(" "),

    properties.suburb,
    properties.locality,
    properties.district,
    properties.city,
    properties.county,
    properties.state,
    properties.country,
  ];

  const seen = new Set();

  return parts
    .filter(Boolean)
    .filter((part) => {
      const key = normalizeText(part);

      if (!key || seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    })
    .join(", ");
}

function createPlaceLabel(name, address) {
  if (!address) {
    return name;
  }

  const normalizedName = normalizeText(name);
  const normalizedAddress = normalizeText(address);

  if (
    normalizedAddress === normalizedName ||
    normalizedAddress.startsWith(`${normalizedName} `)
  ) {
    return address;
  }

  return `${name} - ${address}`;
}

// 8. ĐÁNH GIÁ KẾT QUẢ
const ignoredWords = new Set([
  "duong",
  "phuong",
  "quan",
  "huyen",
  "thanh",
  "pho",
  "viet",
  "nam",
]);

function getSearchTokens(value) {
  return [
    ...new Set(
      normalizeText(value)
        .split(/\s+/)
        .filter((word) => word && !ignoredWords.has(word)),
    ),
  ];
}

function calculateTokenMatch(query, candidate) {
  const tokens = getSearchTokens(query);
  const candidateTokens = getSearchTokens(candidate);

  if (!tokens.length) {
    return 0;
  }

  let matched = 0;

  for (const token of tokens) {
    if (candidateTokens.includes(token)) {
      matched++;
    } else if (
      token.length >= 2 &&
      !/\d/.test(token) &&
      candidateTokens.some((word) => word.startsWith(token))
    ) {
      matched += 0.75;
    }
  }

  return matched / tokens.length;
}

function compareHouseNumbers(target, candidate) {
  const first = normalizeHouseNumber(target);
  const second = normalizeHouseNumber(candidate);

  if (!first || !second) {
    return 0;
  }

  if (first === second) {
    return 1000;
  }

  const a = Number(first.match(/^\d+/)?.[0] ?? NaN);
  const b = Number(second.match(/^\d+/)?.[0] ?? NaN);

  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return 0;
  }

  if (a === b) {
    return 700;
  }

  const difference = Math.abs(a - b);

  if (difference > 100) {
    return 0;
  }

  return Math.max(0, 500 - difference * 5 + (a % 2 === b % 2 ? 20 : 0));
}

function getAreaScore(context, properties) {
  const area = normalizeText(
    [
      properties.suburb,
      properties.locality,
      properties.district,
      properties.county,
      properties.city,
      properties.state,
      properties.display_name,
    ]
      .filter(Boolean)
      .join(" "),
  );

  let score = 0;

  if (context.ward) {
    const ward = normalizeText(context.ward);

    if (` ${area} `.includes(` ${ward} `)) {
      score += 400;
    }
  }

  if (context.district) {
    const district = normalizeText(context.district);

    if (
      ` ${area} `.includes(` quan ${district} `) ||
      ` ${area} `.includes(` huyen ${district} `)
    ) {
      score += 300;
    }
  }

  return score;
}

function convertPlace(properties, latitude, longitude, context, type, source) {
  if (!isValidCoordinates(latitude, longitude)) {
    return null;
  }

  if (!isVietnamLocation(properties, latitude, longitude)) {
    return null;
  }

  const houseNumber = normalizeHouseNumber(properties.housenumber);

  const isStreet =
    properties.osm_key === "highway" || properties.type === "street";

  const street = properties.street || (isStreet ? properties.name : "") || "";

  const address = properties.display_name || createAddress(properties);

  const name =
    properties.name ||
    [properties.housenumber, street].filter(Boolean).join(" ") ||
    address;

  if (!name) {
    return null;
  }

  const targetStreet = normalizeStreetName(context.street);
  const candidateStreet = normalizeStreetName(street);

  const streetMatch = calculateTokenMatch(targetStreet, candidateStreet);

  const nameMatch = calculateTokenMatch(context.expanded, name);

  const addressMatch = calculateTokenMatch(
    context.expanded,
    `${name} ${address}`,
  );

  const isInCity = isHoChiMinhCity(properties);

  const distanceFromCenter = getDistanceFromCityCenter(latitude, longitude);

  const exactStreet = Boolean(targetStreet) && targetStreet === candidateStreet;

  const exactHouseMatch =
    Boolean(context.houseNumber) &&
    normalizeHouseNumber(context.houseNumber) === houseNumber;

  const houseScore = compareHouseNumbers(context.houseNumber, houseNumber);

  let score = 0;
  let matchType =
    type === "home" || context.houseNumber || isStreet ? "street" : "place";
  if (type === "home") {
    // Không sử dụng địa chỉ ở thành phố khác.
    if (!isInCity) {
      return null;
    }

    // Không bắt buộc đúng số nhà, nhưng phải có căn cứ khớp tên đường.
    if (!exactStreet && streetMatch < 0.8) {
      return null;
    }

    score += exactStreet ? 800 : streetMatch * 400;
    score += houseScore;
    score += getAreaScore(context, properties);

    if (exactHouseMatch && exactStreet) {
      matchType = "exact";
    } else if (houseScore > 0) {
      matchType = "nearby";
    }

    if (matchType === "exact" && (context.ward || context.district)) {
      const areaScore = getAreaScore(context, properties);

      const requiredScore =
        (context.ward ? 400 : 0) + (context.district ? 300 : 0);

      if (areaScore < requiredScore) {
        matchType = "nearby";
      }
    }
  } else {
    if (Math.max(nameMatch, addressMatch) < 0.4) {
      return null;
    }

    score += nameMatch * 700;
    score += addressMatch * 350;

    if (isInCity) {
      score += 180;
    }
  }

  score += Math.max(0, 50 - distanceFromCenter);

  let label = createPlaceLabel(name, address);

  if (type === "home" && context.houseNumber && matchType !== "exact") {
    label += " (≈)";
  }

  return {
    name,
    address,
    latitude,
    longitude,
    label,

    osmId: properties.osm_id ?? null,
    osmType: properties.osm_type ?? null,

    score,
    matchRatio: Math.max(nameMatch, addressMatch),

    houseNumber,
    street,
    streetMatch,
    nameMatch,
    addressMatch,
    exactHouseMatch,
    isInCity,
    distanceFromCenter,

    matchType,
    source,
  };
}

// 9. LOẠI BỎ KẾT QUẢ TRÙNG
function removeDuplicatePlaces(places) {
  const seen = new Set();

  return [...places]
    .sort((a, b) => b.score - a.score)
    .filter((place) => {
      const key = [
        normalizeText(place.name),
        place.latitude.toFixed(5),
        place.longitude.toFixed(5),
      ].join(":");

      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });
}

// 10. GỬI YÊU CẦU API
async function requestJSON(url, signal, timeout = REQUEST_TIMEOUT) {
  const controller = new AbortController();

  const abortRequest = () => controller.abort();

  if (signal?.aborted) {
    controller.abort();
  } else {
    signal?.addEventListener("abort", abortRequest, {
      once: true,
    });
  }

  const timer = setTimeout(() => controller.abort(), timeout);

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
  } finally {
    clearTimeout(timer);

    signal?.removeEventListener("abort", abortRequest);
  }
}

function shouldStopSearching(error) {
  return (
    [401, 403, 429].includes(error?.status) ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  );
}

// 11. TÌM KIẾM PHOTON
async function searchPhoton(context, type, signal) {
  const queries = createSearchQueries(context, type);

  const startedAt = performance.now();

  let results = [];
  let successfulRequests = 0;
  let failedRequests = 0;

  for (const query of queries) {
    if (signal?.aborted) {
      return { results: [], cacheable: false };
    }

    const remaining = TOTAL_SEARCH_TIMEOUT - (performance.now() - startedAt);

    if (remaining <= 0) {
      break;
    }

    const url = new URL(PHOTON_URL);

    url.searchParams.set("q", query);
    url.searchParams.set("limit", "30");
    url.searchParams.set("countrycode", "VN");
    url.searchParams.set("lat", String(CITY_CENTER.latitude));
    url.searchParams.set("lon", String(CITY_CENTER.longitude));
    url.searchParams.set("zoom", "12");
    url.searchParams.set("location_bias_scale", "0.2");

    try {
      const data = await requestJSON(
        url,
        signal,
        Math.min(REQUEST_TIMEOUT, remaining),
      );

      if (!Array.isArray(data.features)) {
        throw new Error("Dữ liệu Photon không hợp lệ.");
      }

      successfulRequests++;

      for (const feature of data.features) {
        const coordinates = feature.geometry?.coordinates;

        if (!Array.isArray(coordinates)) {
          continue;
        }

        const [longitude, latitude] = coordinates;

        const place = convertPlace(
          feature.properties || {},
          latitude,
          longitude,
          context,
          type,
          "photon",
        );

        if (place) {
          results.push(place);
        }
      }

      results = removeDuplicatePlaces(results);

      if (
        type === "home" &&
        results.some((place) => place.matchType === "exact")
      ) {
        break;
      }

      if (type !== "home" && results.length >= MAX_RESULTS) {
        break;
      }

      if (
        type === "home" &&
        !context.houseNumber &&
        results.length >= MAX_RESULTS
      ) {
        break;
      }
    } catch (error) {
      if (signal?.aborted) {
        return { results: [], cacheable: false };
      }

      failedRequests++;

      if (shouldStopSearching(error)) {
        break;
      }
    }
  }

  return {
    results,
    cacheable: successfulRequests > 0 && failedRequests === 0,
  };
}

// 12. TÌM KIẾM NOMINATIM
// Chỉ dùng khi tìm địa chỉ chủ động, không dùng cho gợi ý từng ký tự.
async function searchNominatim(context, signal) {
  const run = async () => {
    if (signal?.aborted) {
      return [];
    }

    const delay = Math.max(0, 1100 - (Date.now() - lastNominatimRequest));

    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    if (signal?.aborted) {
      return [];
    }

    const url = new URL(NOMINATIM_URL);

    url.searchParams.set("q", `${context.expanded}, Hồ Chí Minh, Việt Nam`);

    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("countrycodes", "vn");
    url.searchParams.set("limit", "8");
    url.searchParams.set("accept-language", "vi");

    lastNominatimRequest = Date.now();

    try {
      const data = await requestJSON(url, signal, 5000);

      if (!Array.isArray(data)) {
        return [];
      }

      return data
        .map((item) => {
          const address = item.address || {};

          const properties = {
            name: item.name,

            housenumber: address.house_number,

            street:
              address.road || address.pedestrian || address.residential || "",

            suburb: address.suburb || address.quarter || address.neighbourhood,

            locality: address.village,

            district: address.city_district || address.district,

            city: address.city || address.town,
            county: address.county,
            state: address.state,
            country: address.country,
            countrycode: address.country_code,

            display_name: item.display_name,

            osm_id: item.osm_id,
            osm_type: item.osm_type,

            osm_key: item.category || item.class,
            type: item.type,
          };

          return convertPlace(
            properties,
            Number(item.lat),
            Number(item.lon),
            context,
            "home",
            "nominatim",
          );
        })
        .filter(Boolean);
    } catch (error) {
      return [];
    }
  };

  const request = nominatimQueue.then(run, run);

  nominatimQueue = request.then(
    () => undefined,
    () => undefined,
  );

  return request;
}

// 13. TÌM KIẾM ĐỊA CHỈ CỤC BỘ
async function searchStreetAddresses(context, signal) {
  if (!context.houseNumber || !context.street || signal?.aborted) {
    return [];
  }

  // Chờ tải dữ liệu địa chỉ cục bộ
  const addresses = await searchLocalAddress(
    context.houseNumber,
    context.street,
    context.ward,
    context.district,
  );

  // Dừng nếu người dùng đã thay đổi nội dung tìm kiếm
  if (signal?.aborted) {
    return [];
  }

  const results = [];

  for (const address of addresses) {
    const properties = {
      name: `${address.houseNumber} ${address.street}`,
      housenumber: address.houseNumber,
      street: address.street,
      suburb: address.ward || "",
      district: address.district || "",
      city: "Hồ Chí Minh",
      countrycode: "VN",
    };

    const place = convertPlace(
      properties,
      address.latitude,
      address.longitude,
      context,
      "home",
      "local",
    );

    if (!place) continue;

    place.matchType = address.matchType;
    place.estimated = address.matchType === "interpolated";

    place.exactHouseMatch = address.matchType === "exact";

    // Ưu tiên theo mức độ chính xác
    if (address.matchType === "exact") {
      place.score = 5000;
    } else if (address.matchType === "interpolated") {
      place.score = 1500;
    } else {
      place.score = 1000 - (address.numberDifference || 0);
    }

    if (address.matchType !== "exact") {
      place.label = `${place.address} (≈)`;
    }

    results.push(place);
  }

  return removeDuplicatePlaces(results).slice(0, MAX_RESULTS);
}

// 14. BỘ NHỚ ĐỆM
function isCacheExpired(entry) {
  const duration = entry.results.length ? CACHE_DURATION : EMPTY_CACHE_DURATION;

  return Date.now() - entry.createdAt >= duration;
}

function cleanupCache(cache) {
  for (const [key, entry] of cache) {
    if (isCacheExpired(entry)) {
      cache.delete(key);
    }
  }

  while (cache.size > MAX_CACHE_SIZE) {
    cache.delete(cache.keys().next().value);
  }
}

function getCachedResults(cache, key) {
  cleanupCache(cache);

  const entry = cache.get(key);

  if (!entry) {
    return null;
  }

  cache.delete(key);
  cache.set(key, entry);

  return entry.results.map((place) => ({ ...place }));
}

function saveCachedResults(cache, key, results) {
  cache.delete(key);

  cache.set(key, {
    results: results.map((place) => ({ ...place })),
    createdAt: Date.now(),
  });

  cleanupCache(cache);
}

// 15. TÌM KIẾM GỢI Ý ĐỊA ĐIỂM
export async function fetchLocationSuggestions(query, signal, options = {}) {
  if (typeof query !== "string" || signal?.aborted) {
    return [];
  }

  const clean = cleanSearchQuery(query);

  if (clean.length < 2) return [];

  const type =
    options.type === "home" || options.type === "school" ? options.type : "";

  const key = `${type}:${clean.toLowerCase()}`;

  const cached = getCachedResults(suggestionCache, key);

  if (cached !== null) return cached;

  const context = parseAddress(clean);

  let results = [];

  // Ưu tiên dữ liệu địa chỉ cục bộ
  if (type !== "school" && context.houseNumber) {
    results = await searchStreetAddresses(context, signal);

    if (signal?.aborted) return [];

    if (results.some((place) => place.matchType === "exact")) {
      saveCachedResults(suggestionCache, key, results);

      return results;
    }
  }

  // Sử dụng Photon khi thiếu địa chỉ chính xác
  const search = await searchPhoton(context, type, signal);

  if (signal?.aborted) return [];

  // Ưu tiên địa chỉ chính xác từ Photon
  for (const place of search.results) {
    if (place.matchType === "exact") {
      place.score = 4000;
    }
  }

  results = removeDuplicatePlaces([...results, ...search.results]).slice(
    0,
    MAX_RESULTS,
  );

  if (results.length > 0) {
    saveCachedResults(suggestionCache, key, results);
  }

  return results;
}

// 16. TÌM ĐỊA CHỈ TRÊN BẢN ĐỒ
export async function findStreetArea(address, signal) {
  if (!address || signal?.aborted) {
    return null;
  }

  const context = parseAddress(address);

  if (context.street.length < 2) {
    return null;
  }

  const key = context.original.toLowerCase();

  const cached = getCachedResults(addressCache, key);

  if (cached?.length) return cached[0];

  // Chờ kết quả tìm kiếm địa chỉ cục bộ
  let results = await searchStreetAddresses(context, signal);

  if (signal?.aborted) return null;

  // Trả về ngay nếu có địa chỉ chính xác
  const exact = results.find((place) => place.matchType === "exact");

  if (exact) {
    saveCachedResults(addressCache, key, [exact]);

    return exact;
  }

  // Tìm kiếm bổ sung bằng Photon
  const photon = await searchPhoton(context, "home", signal);

  if (signal?.aborted) return null;

  for (const place of photon.results) {
    if (place.matchType === "exact") {
      place.score = 4000;
    }
  }

  results = removeDuplicatePlaces([...results, ...photon.results]);

  // Nominatim là nguồn tìm kiếm dự phòng
  if (results.length === 0) {
    const nominatim = await searchNominatim(context, signal);

    results = removeDuplicatePlaces(nominatim);
  }

  if (signal?.aborted) return null;

  const best = results[0] || null;

  if (best) {
    saveCachedResults(addressCache, key, [best]);
  }

  return best;
}

// 17. QUẢN LÝ BỘ NHỚ ĐỆM
export function getSuggestionCacheStats() {
  cleanupCache(suggestionCache);

  let successfulEntries = 0;
  let emptyEntries = 0;
  let totalPlaces = 0;

  for (const entry of suggestionCache.values()) {
    if (entry.results.length > 0) {
      successfulEntries++;
      totalPlaces += entry.results.length;
    } else {
      emptyEntries++;
    }
  }

  return {
    totalEntries: suggestionCache.size,
    successfulEntries,
    emptyEntries,
    totalPlaces,
    maxEntries: MAX_CACHE_SIZE,
    cacheDuration: CACHE_DURATION,
    emptyCacheDuration: EMPTY_CACHE_DURATION,
  };
}

export function clearSuggestionCache() {
  suggestionCache.clear();
  addressCache.clear();
}
