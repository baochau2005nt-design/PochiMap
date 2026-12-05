const PHOTON_URL = "https://photon.komoot.io/api/";
// Bộ nhớ tạm lưu kết quả tìm kiếm
const suggestionCache = new Map();

// Chuẩn hóa tiếng Việt để hỗ trợ tìm kiếm không dấu
function normalizeText(text) {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

// Tạo địa chỉ từ dữ liệu Photon
function createAddress(properties) {
  const parts = [
    properties.housenumber,
    properties.street,
    properties.district,
    properties.locality,
    properties.city,
    properties.county,
    properties.state,
    properties.country,
  ];

  return [...new Set(parts.filter(Boolean))].join(", ");
}

/* ==============================
   ĐÁNH GIÁ ĐỘ CHÍNH XÁC ĐỊA CHỈ
============================== */

// Lấy số nhà từ nội dung người dùng nhập
function extractHouseNumber(query) {
  const match = query
    .trim()
    .match(/^\s*(\d+[a-z]?(?:\/\d+[a-z]?)?)(?=\s|,|$)/i);

  return match ? match[1] : "";
}

// Lấy tên đường từ phần đầu địa chỉ
function extractStreetName(query) {
  const firstPart = query.split(",")[0].trim();

  return firstPart
    .replace(/^\d+[a-z]?(?:\/\d+[a-z]?)?\s*/i, "")
    .replace(/^(đường|duong|street|st\.?)\s+/i, "")
    .trim();
}

// Tính điểm phù hợp dựa trên số nhà và tên đường
function calculateScore(properties, query) {
  const requestedHouse = normalizeText(extractHouseNumber(query));

  const requestedStreet = normalizeText(extractStreetName(query));

  const candidateHouse = normalizeText(properties.housenumber || "");

  const candidateStreet = normalizeText(properties.street || "");

  const candidateAddress = normalizeText(
    [
      properties.name,
      properties.housenumber,
      properties.street,
      properties.district,
      properties.locality,
      properties.suburb,
      properties.city,
      properties.county,
      properties.state,
    ]
      .filter(Boolean)
      .join(" "),
  );

  let score = 0;

  // Ưu tiên số nhà chính xác
  if (requestedHouse) {
    if (candidateHouse === requestedHouse) {
      score += 1000;
    } else if (candidateHouse) {
      score -= 600;
    } else {
      score -= 100;
    }
  }

  // Kiểm tra tên đường
  if (requestedStreet && candidateStreet) {
    if (candidateStreet === requestedStreet) {
      score += 400;
    } else if (
      candidateStreet.includes(requestedStreet) ||
      requestedStreet.includes(candidateStreet)
    ) {
      score += 250;
    } else {
      score -= 250;
    }
  }

  // Kiểm tra các từ khóa còn lại trong địa chỉ
  const ignoredWords = [
    "duong",
    "phuong",
    "quan",
    "tp",
    "thanh",
    "pho",
    "viet",
    "nam",
  ];

  const tokens = normalizeText(query)
    .split(/[\s,]+/)
    .filter((token) => token.length >= 3 && !ignoredWords.includes(token));

  tokens.forEach((token) => {
    if (candidateAddress.includes(token)) {
      score += 10;
    }
  });

  return score;
}

// Hàm lấy danh sách địa điểm gợi ý
export async function fetchLocationSuggestions(query, signal) {
  if (!query || query.trim().length < 2) {
    return [];
  }

  // Kiểm tra kết quả đã được lưu trước đó
  const cacheKey = query.trim().toLowerCase();

  if (suggestionCache.has(cacheKey)) {
    return suggestionCache.get(cacheKey);
  }

  try {
    const url = new URL(PHOTON_URL);

    url.searchParams.set("q", query.trim());
    url.searchParams.set("limit", "20");
    url.searchParams.set("countrycode", "VN");

    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error("Không thể lấy dữ liệu gợi ý địa điểm!");
    }

    const data = await response.json();

    const places = (data.features || []).map((feature) => {
      const properties = feature.properties || {};

      const address = createAddress(properties);
      const name = properties.name || "";

      return {
        name: name || "Địa điểm chưa có tên",
        address,
        latitude: feature.geometry.coordinates[1],
        longitude: feature.geometry.coordinates[0],
        label: [name || "Địa điểm chưa có tên", address]
          .filter(Boolean)
          .join(" - "),
        score: calculateScore(properties, query),
      };
    });

    // Ưu tiên địa điểm có tên phù hợp với từ khóa
    places.sort((a, b) => b.score - a.score);

    // Loại bỏ kết quả trùng lặp
    const uniquePlaces = [];
    const seen = new Set();

    places.forEach((place) => {
      const key = `${place.name}-${place.latitude}-${place.longitude}`;

      if (!seen.has(key)) {
        seen.add(key);
        uniquePlaces.push(place);
      }
    });

    const results = uniquePlaces.slice(0, 5);

    // Lưu kết quả để sử dụng lại
    suggestionCache.set(cacheKey, results);

    // Giới hạn bộ nhớ tạm tối đa 50 từ khóa
    if (suggestionCache.size > 50) {
      const oldestKey = suggestionCache.keys().next().value;
      suggestionCache.delete(oldestKey);
    }

    return results;
  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Lỗi tìm kiếm địa điểm:", error);
    }

    return [];
  }
}
