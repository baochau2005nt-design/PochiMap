// POCHIMAP - DANH MỤC ĐỊA ĐIỂM
// Đường dẫn tài nguyên tương thích với Vite và GitHub Pages.
const ASSET_URL = import.meta.env.BASE_URL;

const CATEGORY_ICON_PATH = `${ASSET_URL}assets/icons/categories/`;

// 1. DANH SÁCH DANH MỤC
export const placeCategories = [
  {
    id: "food",

    name: "Ăn uống",
    nameEn: "Food & Dining",

    icon: "utensils",
    iconUrl: `${CATEGORY_ICON_PATH}food.webp`,

    keywords: [
      "nhà hàng",
      "quán ăn",
      "đồ ăn",
      "ăn uống",
      "quán cơm",
      "restaurant",
      "food",
      "fast food",
    ],

    tags: [
      ["amenity", "restaurant"],
      ["amenity", "fast_food"],
      ["amenity", "food_court"],
    ],
  },

  {
    id: "cafe",

    name: "Cà phê",
    nameEn: "Coffee & Tea",

    icon: "coffee",
    iconUrl: `${CATEGORY_ICON_PATH}cafe.webp`,

    keywords: [
      "quán cà phê",
      "cà phê",
      "cafe",
      "coffee",
      "trà sữa",
      "milk tea",
      "bubble tea",
    ],

    tags: [["amenity", "cafe"]],
  },

  {
    id: "gas",

    name: "Cây xăng",
    nameEn: "Gas Stations",

    icon: "fuel",
    iconUrl: `${CATEGORY_ICON_PATH}gas.webp`,

    keywords: [
      "cây xăng",
      "trạm xăng",
      "xăng dầu",
      "gas station",
      "fuel station",
      "petrol station",
    ],

    tags: [["amenity", "fuel"]],
  },

  {
    id: "supermarket",

    name: "Siêu thị",
    nameEn: "Supermarkets",

    icon: "shopping-cart",
    iconUrl: `${CATEGORY_ICON_PATH}supermarket.webp`,

    keywords: [
      "siêu thị",
      "cửa hàng thực phẩm",
      "supermarket",
      "grocery store",
    ],

    tags: [["shop", "supermarket"]],
  },

  {
    id: "pharmacy",

    name: "Nhà thuốc",
    nameEn: "Pharmacies",

    icon: "pill",
    iconUrl: `${CATEGORY_ICON_PATH}pharmacy.webp`,

    keywords: [
      "nhà thuốc",
      "hiệu thuốc",
      "tiệm thuốc",
      "pharmacy",
      "drugstore",
    ],

    tags: [["amenity", "pharmacy"]],
  },

  {
    id: "convenience",

    name: "Cửa hàng tiện lợi",
    nameEn: "Convenience Stores",

    icon: "store",
    iconUrl: `${CATEGORY_ICON_PATH}convenience.webp`,

    keywords: [
      "cửa hàng tiện lợi",
      "cửa hàng tiện ích",
      "siêu thị mini",
      "minimart",
      "convenience store",
    ],

    tags: [["shop", "convenience"]],
  },

  {
    id: "hospital",

    name: "Bệnh viện",
    nameEn: "Hospitals & Clinics",

    icon: "hospital",
    iconUrl: `${CATEGORY_ICON_PATH}hospital.webp`,

    keywords: ["bệnh viện", "phòng khám", "cơ sở y tế", "hospital", "clinic"],

    tags: [
      ["amenity", "hospital"],
      ["amenity", "clinic"],
    ],
  },

  {
    id: "atm",

    name: "ATM",
    nameEn: "ATMs",

    icon: "banknote",
    iconUrl: `${CATEGORY_ICON_PATH}atm.webp`,

    keywords: ["atm", "máy rút tiền", "cây atm", "cash machine"],

    tags: [["amenity", "atm"]],
  },

  {
    id: "parking",

    name: "Bãi đỗ xe",
    nameEn: "Parking",

    icon: "car",
    iconUrl: `${CATEGORY_ICON_PATH}parking.webp`,

    keywords: [
      "bãi đỗ xe",
      "bãi giữ xe",
      "bãi gửi xe",
      "parking",
      "parking lot",
      "car park",
    ],

    tags: [["amenity", "parking"]],
  },

  {
    id: "bus",

    name: "Trạm xe buýt",
    nameEn: "Bus Stops",

    icon: "bus",
    iconUrl: `${CATEGORY_ICON_PATH}bus.webp`,

    keywords: [
      "trạm xe buýt",
      "điểm dừng xe buýt",
      "bến xe buýt",
      "bus stop",
      "bus station",
    ],

    tags: [
      ["highway", "bus_stop"],
      ["public_transport", "platform"],
    ],
  },
];

// 2. BẢNG TRA CỨU DANH MỤC
// Tạo Map để truy xuất danh mục theo ID mà không cần duyệt mảng.
const categoryMap = new Map(
  placeCategories.map((category) => [category.id, category]),
);

// 3. LẤY THÔNG TIN DANH MỤC
export function getPlaceCategory(categoryId) {
  return categoryMap.get(categoryId) ?? null;
}

// 4. KIỂM TRA DANH MỤC HỢP LỆ
export function isValidCategory(categoryId) {
  return categoryMap.has(categoryId);
}

// 5. LẤY TÊN THEO NGÔN NGỮ
export function getCategoryName(categoryId, language = "vi") {
  const category = getPlaceCategory(categoryId);

  if (!category) {
    return language === "en" ? "Other" : "Khác";
  }

  return language === "en" ? category.nameEn : category.name;
}

// 6. LẤY ĐƯỜNG DẪN ICON
export function getCategoryIcon(categoryId) {
  const category = getPlaceCategory(categoryId);

  return category?.iconUrl ?? null;
}

// 7. LẤY TỪ KHÓA DANH MỤC
export function getCategoryKeywords(categoryId) {
  const category = getPlaceCategory(categoryId);

  return category ? [...category.keywords] : [];
}

// 8. LẤY THẺ OPENSTREETMAP
export function getCategoryTags(categoryId) {
  const category = getPlaceCategory(categoryId);

  if (!category) {
    return [];
  }

  return category.tags.map(([key, value]) => [key, value]);
}

// 9. CHUẨN HÓA DANH MỤC ĐÃ CHỌN
export function normalizeSelectedCategories(categoryIds) {
  if (!Array.isArray(categoryIds) && !(categoryIds instanceof Set)) {
    return [];
  }

  return [...new Set(categoryIds)].filter(isValidCategory);
}

// 10. LẤY DANH SÁCH THẺ TÌM KIẾM
export function getSelectedCategoryTags(categoryIds) {
  const selectedCategories = normalizeSelectedCategories(categoryIds);

  const tags = [];
  const seen = new Set();

  for (const categoryId of selectedCategories) {
    const category = getPlaceCategory(categoryId);

    for (const [key, value] of category.tags) {
      const tagKey = `${key}=${value}`;

      if (seen.has(tagKey)) {
        continue;
      }

      seen.add(tagKey);

      tags.push([key, value]);
    }
  }

  return tags;
}

// 11. NHẬN DIỆN DANH MỤC TỪ OSM
export function getMatchingCategories(osmTags) {
  if (!osmTags || typeof osmTags !== "object") {
    return [];
  }

  return placeCategories
    .filter((category) =>
      category.tags.some(([key, value]) => osmTags[key] === value),
    )
    .map((category) => category.id);
}
