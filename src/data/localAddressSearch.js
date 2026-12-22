// POCHIMAP - TÌM KIẾM ĐỊA CHỈ CỤC BỘ
// Chỉ mục địa chỉ theo từng đường
const streetIndex = new Map();

// Trạng thái tải dữ liệu
let isDataLoaded = false;
let loadingPromise = null;

// 1. CHUẨN HÓA DỮ LIỆU
// Chuẩn hóa tiếng Việt để tìm kiếm không dấu
function normalizeText(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐðÐ]/g, "d")
    .toLowerCase()
    .replace(/[.,;:()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Chuẩn hóa tên đường
function normalizeStreet(street) {
  return normalizeText(street)
    .replace(/^(duong|street)\s+/, "")
    .replace(/\s+(street|st)$/, "")
    .replace(/\b3\s*\/\s*2\b/g, "3 thang 2")
    .replace(/\b2\s*\/\s*9\b/g, "2 thang 9")
    .replace(/\b30\s*\/\s*4\b/g, "30 thang 4")
    .trim();
}

// Chuẩn hóa số nhà
function normalizeHouseNumber(number) {
  return String(number || "")
    .toLowerCase()
    .replace(/\s+/g, "");
}

// 2. TẢI DỮ LIỆU ĐỊA CHỈ
// Chỉ tải dữ liệu khi cần tìm kiếm
export async function loadLocalAddressData() {
  if (isDataLoaded) return true;

  // Dùng chung yêu cầu nếu dữ liệu đang được tải
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      const startTime = performance.now();

      // Tải động dữ liệu địa chỉ
      const module = await import("./addresses.json");
      const addresses = module.default;

      if (!Array.isArray(addresses)) {
        throw new Error("Dữ liệu địa chỉ không hợp lệ!");
      }

      streetIndex.clear();

      let totalAddresses = 0;

      // Tạo chỉ mục theo từng đường
      for (const address of addresses) {
        if (!address || typeof address !== "object") {
          continue;
        }

        const street = normalizeStreet(address.street);

        if (
          !street ||
          !address.houseNumber ||
          !Number.isFinite(address.latitude) ||
          !Number.isFinite(address.longitude) ||
          Math.abs(address.latitude) > 90 ||
          Math.abs(address.longitude) > 180
        ) {
          continue;
        }

        if (!streetIndex.has(street)) {
          streetIndex.set(street, []);
        }

        streetIndex.get(street).push(address);

        totalAddresses++;
      }

      if (totalAddresses === 0) {
        throw new Error("Không có dữ liệu địa chỉ hợp lệ!");
      }

      isDataLoaded = true;

      const loadingTime = performance.now() - startTime;

      console.log("POCHIMAP - DỮ LIỆU ĐỊA CHỈ", {
        totalAddresses,
        totalStreets: streetIndex.size,
        loadingTime: `${loadingTime.toFixed(2)} ms`,
      });

      return true;
    } catch (error) {
      streetIndex.clear();
      isDataLoaded = false;

      console.warn("PochiMap - Không thể tải dữ liệu địa chỉ:", error.message);

      return false;
    }
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}

// 3. TÌM ĐỊA CHỈ THEO TÊN ĐƯỜNG
export function getStreetAddresses(street) {
  const key = normalizeStreet(street);

  return streetIndex.get(key) || [];
}

// 4. TÌM SỐ NHÀ CHÍNH XÁC
export function findExactAddresses(
  houseNumber,
  street,
  ward = "",
  district = "",
) {
  const targetNumber = normalizeHouseNumber(houseNumber);

  if (!targetNumber) return [];

  const targetWard = normalizeText(ward).replace(/^phuong\s+/, "");

  const targetDistrict = normalizeText(district).replace(/^quan\s+/, "");

  return getStreetAddresses(street)
    .filter((address) => {
      if (normalizeHouseNumber(address.houseNumber) !== targetNumber) {
        return false;
      }

      const addressWard = normalizeText(address.ward).replace(/^phuong\s+/, "");

      const addressDistrict = normalizeText(address.district).replace(
        /^quan\s+/,
        "",
      );

      // Loại bỏ địa chỉ có khu vực mâu thuẫn
      if (targetWard && addressWard && targetWard !== addressWard) {
        return false;
      }

      if (
        targetDistrict &&
        addressDistrict &&
        targetDistrict !== addressDistrict
      ) {
        return false;
      }

      return true;
    })
    .map((address) => ({
      ...address,

      matchType:
        (targetWard && !address.ward) || (targetDistrict && !address.district)
          ? "nearby"
          : "exact",

      source: "local",
    }));
}

// 5. THỐNG KÊ DỮ LIỆU
export function getLocalAddressStats() {
  let totalAddresses = 0;

  for (const streetAddresses of streetIndex.values()) {
    totalAddresses += streetAddresses.length;
  }

  return {
    totalAddresses,
    totalStreets: streetIndex.size,
    isDataLoaded,
  };
}

// 6. CÁC HÀM HỖ TRỢ
// Lấy phần số nhà gốc
function getBaseNumber(houseNumber) {
  const match = normalizeHouseNumber(houseNumber).match(/^\d+/);

  return match ? Number(match[0]) : null;
}

// Tính khoảng cách giữa hai địa chỉ (mét)
function getAddressDistance(a, b) {
  const rad = Math.PI / 180;

  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(dLon / 2) ** 2;

  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Kiểm tra thông tin khu vực
function isSameArea(a, b) {
  for (const field of ["ward", "district"]) {
    const first = normalizeText(a[field]).replace(
      /^(phuong|quan|huyen)\s+/,
      "",
    );

    const second = normalizeText(b[field]).replace(
      /^(phuong|quan|huyen)\s+/,
      "",
    );

    if (first && second && first !== second) {
      return false;
    }
  }

  return true;
}

// 7. NỘI SUY ĐỊA CHỈ
export function interpolateAddress(
  houseNumber,
  street,
  ward = "",
  district = "",
) {
  const target = getBaseNumber(houseNumber);

  if (!target) return null;

  const candidates = getStreetAddresses(street)
    .filter((address) => {
      // Chỉ dùng số nhà nguyên làm mốc nội suy
      if (!/^\d+$/.test(address.houseNumber)) {
        return false;
      }

      const number = getBaseNumber(address.houseNumber);

      return (
        number % 2 === target % 2 &&
        Math.abs(number - target) <= 100 &&
        isSameArea(address, { ward, district })
      );
    })
    .map((address) => ({
      ...address,
      number: getBaseNumber(address.houseNumber),
    }));

  const lower = candidates.filter((address) => address.number < target);

  const upper = candidates.filter((address) => address.number > target);

  let best = null;
  let bestScore = Infinity;

  // Tìm cặp số nhà phù hợp nhất
  for (const a of lower) {
    for (const b of upper) {
      if (!isSameArea(a, b)) continue;

      const distance = getAddressDistance(a, b);
      const numberGap = b.number - a.number;

      // Không nội suy nếu hai mốc quá xa nhau
      if (distance > 300 || numberGap > 100) {
        continue;
      }

      const score = numberGap + distance / 10;

      if (score < bestScore) {
        bestScore = score;
        best = { a, b };
      }
    }
  }

  if (!best) return null;

  const { a, b } = best;

  const t = (target - a.number) / (b.number - a.number);

  const latitude = a.latitude + t * (b.latitude - a.latitude);

  const longitude = a.longitude + t * (b.longitude - a.longitude);

  return {
    houseNumber,
    street,
    name: `${houseNumber} ${street}`,
    latitude,
    longitude,
    ward: a.ward && b.ward ? a.ward : "",
    district: a.district && b.district ? a.district : "",
    matchType: "interpolated",
    source: "local",
    estimated: true,
    referenceNumbers: [a.houseNumber, b.houseNumber],
  };
}

// 8. TÌM ĐỊA CHỈ LÂN CẬN
export function findNearbyAddresses(
  houseNumber,
  street,
  ward = "",
  district = "",
) {
  const target = getBaseNumber(houseNumber);

  if (!target) return [];

  return getStreetAddresses(street)
    .filter((address) => {
      const number = getBaseNumber(address.houseNumber);

      return (
        number !== null &&
        Math.abs(number - target) <= 50 &&
        isSameArea(address, { ward, district })
      );
    })
    .map((address) => {
      const number = getBaseNumber(address.houseNumber);

      return {
        ...address,
        matchType: "nearby",
        source: "local",
        numberDifference: Math.abs(number - target),
        sameParity: number % 2 === target % 2,
      };
    })
    .sort((a, b) => {
      if (a.sameParity !== b.sameParity) {
        return Number(b.sameParity) - Number(a.sameParity);
      }

      return a.numberDifference - b.numberDifference;
    })
    .slice(0, 5);
}

// 9. TÌM KIẾM ĐỊA CHỈ TỔNG HỢP
export async function searchLocalAddress(
  houseNumber,
  street,
  ward = "",
  district = "",
) {
  if (!normalizeHouseNumber(houseNumber)) {
    return [];
  }

  // Đảm bảo dữ liệu đã được tải trước khi tìm kiếm
  const loaded = await loadLocalAddressData();

  if (!loaded) return [];

  // Ưu tiên địa chỉ chính xác
  const exact = findExactAddresses(houseNumber, street, ward, district);

  if (exact.length > 0) {
    return exact;
  }

  // Ước tính vị trí bằng nội suy
  const estimated = interpolateAddress(houseNumber, street, ward, district);

  // Tìm các địa chỉ lân cận
  const nearby = findNearbyAddresses(houseNumber, street, ward, district);

  return estimated ? [estimated, ...nearby] : nearby;
}
