// POCHIMAP - BỘ NHỚ ĐỆM INDEXEDDB
// 1. Cấu hình cơ sở dữ liệu
const DB_NAME = "PochiMapOSMCache";
const DB_VERSION = 1;
const STORE_NAME = "mapData";

const CACHE_VERSION = 1;

const DAY = 24 * 60 * 60 * 1000;

const FRESH_DURATION = {
  road: DAY,
  bus: DAY,
};

const STALE_DURATION = 7 * DAY;

const MAX_CACHE_AREAS = 8;
const MAX_CACHE_ELEMENTS = 250000;
const MAX_CACHE_BYTES = 60 * 1024 * 1024;

// Giới hạn thời gian mở cơ sở dữ liệu.
const DB_OPEN_TIMEOUT = 1000;

// Giới hạn thời gian thực hiện giao dịch.
const DB_READ_TIMEOUT = 1200;
const DB_WRITE_TIMEOUT = 5000;

let databasePromise = null;

// 2. Kiểm tra loại dữ liệu
function isValidType(type) {
  return type === "road" || type === "bus";
}

// 3. Kiểm tra phạm vi khu vực
function isValidArea(area) {
  if (!area || typeof area !== "object") {
    return false;
  }

  const { south, west, north, east } = area;

  return (
    [south, west, north, east].every(Number.isFinite) &&
    south >= -90 &&
    north <= 90 &&
    west >= -180 &&
    east <= 180 &&
    south < north &&
    west < east
  );
}

function isAreaInside(innerArea, outerArea) {
  if (!isValidArea(innerArea) || !isValidArea(outerArea)) {
    return false;
  }

  return (
    innerArea.south >= outerArea.south &&
    innerArea.west >= outerArea.west &&
    innerArea.north <= outerArea.north &&
    innerArea.east <= outerArea.east
  );
}

function getAreaSize(area) {
  return (area.north - area.south) * (area.east - area.west);
}

// 4. Tạo khóa lưu trữ
function createCacheKey(type, area) {
  return [
    CACHE_VERSION,
    type,
    area.south,
    area.west,
    area.north,
    area.east,
  ].join(":");
}

// 5. Kiểm tra dữ liệu cache
function isValidCache(entry) {
  const now = Date.now();

  return Boolean(
    entry &&
    entry.version === CACHE_VERSION &&
    isValidType(entry.type) &&
    isValidArea(entry.area) &&
    entry.key === createCacheKey(entry.type, entry.area) &&
    Array.isArray(entry.elements) &&
    entry.elements.length > 0 &&
    entry.elements.length <= MAX_CACHE_ELEMENTS &&
    Number.isFinite(entry.createdAt) &&
    entry.createdAt > 0 &&
    entry.createdAt <= now &&
    Number.isFinite(entry.lastAccessedAt) &&
    entry.lastAccessedAt >= entry.createdAt &&
    Number.isFinite(entry.sizeBytes) &&
    entry.sizeBytes > 0 &&
    entry.sizeBytes <= MAX_CACHE_BYTES,
  );
}

// 6. Kiểm tra thời hạn dữ liệu
function isExpired(entry, now = Date.now()) {
  const age = now - entry.createdAt;

  return age < 0 || age >= STALE_DURATION;
}

function isFresh(entry, now = Date.now()) {
  const age = now - entry.createdAt;

  return age >= 0 && age < FRESH_DURATION[entry.type];
}

// 7. So sánh các khu vực cache
function compareCacheEntries(first, second, now) {
  const firstFresh = isFresh(first, now);
  const secondFresh = isFresh(second, now);

  // Ưu tiên dữ liệu còn hạn.
  if (firstFresh !== secondFresh) {
    return firstFresh ? -1 : 1;
  }

  // Với dữ liệu cũ, ưu tiên bản mới hơn.
  if (!firstFresh && !secondFresh) {
    if (first.createdAt !== second.createdAt) {
      return second.createdAt - first.createdAt;
    }
  }

  // Ưu tiên khu vực nhỏ nhất đủ bao phủ hành trình.
  return (
    getAreaSize(first.area) - getAreaSize(second.area) ||
    second.createdAt - first.createdAt
  );
}

// 8. Mở cơ sở dữ liệu IndexedDB
function openDatabase() {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }

  if (databasePromise) {
    return databasePromise;
  }

  const openingPromise = new Promise((resolve, reject) => {
    let request;
    let settled = false;
    let timeoutId = null;

    function finish(database, error = null) {
      if (settled) {
        database?.close();
        return;
      }

      settled = true;

      clearTimeout(timeoutId);

      if (error) {
        reject(error);
      } else {
        resolve(database);
      }
    }

    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      finish(null, error);
      return;
    }

    timeoutId = setTimeout(() => {
      finish(null, new Error("Quá thời gian mở IndexedDB."));
    }, DB_OPEN_TIMEOUT);

    request.onupgradeneeded = () => {
      const database = request.result;

      let store;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        store = database.createObjectStore(STORE_NAME, {
          keyPath: "key",
        });
      } else {
        store = request.transaction.objectStore(STORE_NAME);
      }

      if (!store.indexNames.contains("type")) {
        store.createIndex("type", "type", {
          unique: false,
        });
      }
    };

    request.onsuccess = () => {
      const database = request.result;

      if (settled) {
        database.close();
        return;
      }

      database.onversionchange = () => {
        database.close();

        if (databasePromise === currentPromise) {
          databasePromise = null;
        }
      };

      database.onclose = () => {
        if (databasePromise === currentPromise) {
          databasePromise = null;
        }
      };

      finish(database);
    };

    request.onerror = () => {
      finish(null, request.error || new Error("Không thể mở IndexedDB."));
    };

    request.onblocked = () => {
      finish(null, new Error("IndexedDB đang bị chặn."));
    };
  });

  const currentPromise = openingPromise.catch((error) => {
    console.warn("PochiMap - Không thể mở cache lâu dài:", error);

    if (databasePromise === currentPromise) {
      databasePromise = null;
    }

    return null;
  });

  databasePromise = currentPromise;

  return databasePromise;
}

// 9. Thực hiện giao dịch IndexedDB
async function runTransaction(mode, action) {
  const database = await openDatabase();

  if (!database) {
    return null;
  }

  const timeout = mode === "readonly" ? DB_READ_TIMEOUT : DB_WRITE_TIMEOUT;

  return new Promise((resolve, reject) => {
    let transaction = null;
    let result = null;
    let settled = false;
    let timeoutId = null;

    function finish(value, error = null) {
      if (settled) {
        return;
      }

      settled = true;

      clearTimeout(timeoutId);

      if (error) {
        reject(error);
      } else {
        resolve(value);
      }
    }

    function abortTransaction() {
      if (!transaction) {
        return;
      }

      try {
        transaction.abort();
      } catch {
        // Giao dịch có thể đã kết thúc.
      }
    }

    try {
      transaction = database.transaction(STORE_NAME, mode);

      const store = transaction.objectStore(STORE_NAME);

      transaction.oncomplete = () => {
        finish(result);
      };

      transaction.onerror = () => {
        finish(
          null,
          transaction.error || new Error("Giao dịch IndexedDB thất bại."),
        );
      };

      transaction.onabort = () => {
        finish(
          null,
          transaction.error || new Error("Giao dịch IndexedDB bị hủy."),
        );
      };

      timeoutId = setTimeout(() => {
        abortTransaction();

        finish(null, new Error("Quá thời gian giao dịch IndexedDB."));
      }, timeout);

      action(store, (value) => {
        result = value;
      });
    } catch (error) {
      abortTransaction();

      finish(null, error);
    }
  });
}

// 10. Dọn dữ liệu cache không hợp lệ
function pruneEntries(store, entries) {
  const now = Date.now();

  const validEntries = [];

  for (const entry of entries) {
    if (!isValidCache(entry) || isExpired(entry, now)) {
      if (entry?.key !== undefined) {
        store.delete(entry.key);
      }

      continue;
    }

    validEntries.push(entry);
  }

  // Giữ dữ liệu được sử dụng gần đây.
  validEntries.sort((first, second) => {
    return (
      second.lastAccessedAt - first.lastAccessedAt ||
      second.createdAt - first.createdAt
    );
  });

  const counts = {
    road: 0,
    bus: 0,
  };

  let totalBytes = 0;

  for (const entry of validEntries) {
    const exceedsAreaLimit = counts[entry.type] >= MAX_CACHE_AREAS;

    const exceedsSizeLimit = totalBytes + entry.sizeBytes > MAX_CACHE_BYTES;

    if (exceedsAreaLimit || exceedsSizeLimit) {
      store.delete(entry.key);
      continue;
    }

    counts[entry.type]++;

    totalBytes += entry.sizeBytes;
  }
}

// 11. Dọn bộ nhớ đệm IndexedDB
export async function cleanupPersistentOSMCache() {
  try {
    const cleaned = await runTransaction("readwrite", (store, done) => {
      const request = store.getAll();

      request.onsuccess = () => {
        pruneEntries(store, request.result || []);

        done(true);
      };
    });

    return cleaned === true;
  } catch (error) {
    console.warn("PochiMap - Không thể dọn cache:", error);

    return false;
  }
}

// 12. Cập nhật thời gian truy cập cache
async function updateCacheAccess(key, createdAt) {
  try {
    return await runTransaction("readwrite", (store, done) => {
      const request = store.get(key);

      request.onsuccess = () => {
        const entry = request.result;

        // Không cập nhật dữ liệu đã bị xóa hoặc được thay thế bằng bản mới.
        if (
          !isValidCache(entry) ||
          isExpired(entry) ||
          entry.createdAt !== createdAt
        ) {
          done(false);
          return;
        }

        entry.lastAccessedAt = Math.max(entry.lastAccessedAt, Date.now());

        const updateRequest = store.put(entry);

        updateRequest.onsuccess = () => {
          done(true);
        };
      };
    });
  } catch (error) {
    console.warn("PochiMap - Không thể cập nhật thời gian truy cập:", error);

    return false;
  }
}

// 13. Đọc dữ liệu từ IndexedDB
export async function readPersistentOSMCache(type, area, allowStale = false) {
  if (!isValidType(type) || !isValidArea(area)) {
    return null;
  }

  try {
    const entry = await runTransaction("readonly", (store, done) => {
      const index = store.index("type");

      const request = index.getAll(type);

      request.onsuccess = () => {
        const now = Date.now();

        let bestEntry = null;

        for (const entry of request.result || []) {
          if (!isValidCache(entry) || isExpired(entry, now)) {
            continue;
          }

          if (!isAreaInside(area, entry.area)) {
            continue;
          }

          if (!allowStale && !isFresh(entry, now)) {
            continue;
          }

          if (!bestEntry || compareCacheEntries(entry, bestEntry, now) < 0) {
            bestEntry = entry;
          }
        }

        done(bestEntry);
      };
    });

    if (!entry) {
      return null;
    }

    const now = Date.now();

    // Kiểm tra lại thời hạn sau khi giao dịch kết thúc.
    if (isExpired(entry, now) || (!allowStale && !isFresh(entry, now))) {
      return null;
    }

    // Cập nhật thời gian truy cập ở giao dịch riêng.
    // Không bắt quá trình tìm đường chờ thao tác này.
    void updateCacheAccess(entry.key, entry.createdAt);

    return {
      type: entry.type,

      area: { ...entry.area },

      elements: entry.elements,

      createdAt: entry.createdAt,

      age: now - entry.createdAt,

      stale: !isFresh(entry, now),

      source: "indexeddb",
    };
  } catch (error) {
    console.warn("PochiMap - Không thể đọc cache IndexedDB:", error);

    return null;
  }
}

// 14. Tính dung lượng dữ liệu
function calculateDataSize(elements) {
  try {
    const json = JSON.stringify(elements);

    return new Blob([json]).size;
  } catch {
    return Infinity;
  }
}

// 15. Lưu dữ liệu vào IndexedDB
export async function savePersistentOSMCache(
  type,
  area,
  elements,
  createdAt = Date.now(),
) {
  const now = Date.now();

  if (
    !isValidType(type) ||
    !isValidArea(area) ||
    !Array.isArray(elements) ||
    elements.length === 0 ||
    elements.length > MAX_CACHE_ELEMENTS ||
    !Number.isFinite(createdAt) ||
    createdAt <= 0 ||
    createdAt > now ||
    now - createdAt >= STALE_DURATION
  ) {
    return false;
  }

  try {
    // Kiểm tra IndexedDB trước khi tính dung lượng.
    const database = await openDatabase();

    if (!database) {
      return false;
    }

    const sizeBytes = calculateDataSize(elements);

    if (
      !Number.isFinite(sizeBytes) ||
      sizeBytes <= 0 ||
      sizeBytes > MAX_CACHE_BYTES
    ) {
      console.warn("PochiMap - Dữ liệu vượt giới hạn cache.");

      return false;
    }

    const entry = {
      key: createCacheKey(type, area),

      version: CACHE_VERSION,

      type,

      area: {
        south: area.south,
        west: area.west,
        north: area.north,
        east: area.east,
      },

      elements,

      createdAt,

      lastAccessedAt: Date.now(),

      sizeBytes,
    };

    const saved = await runTransaction("readwrite", (store, done) => {
      const existingRequest = store.get(entry.key);

      existingRequest.onsuccess = () => {
        const existing = existingRequest.result;

        // Không ghi đè dữ liệu mới bằng dữ liệu cũ.
        if (isValidCache(existing) && existing.createdAt > entry.createdAt) {
          done(false);
          return;
        }

        const allRequest = store.getAll();

        allRequest.onsuccess = () => {
          const entries = (allRequest.result || []).filter((item) => {
            return item.key !== entry.key;
          });

          // Đưa dữ liệu mới vào danh sách trước khi kiểm tra dung lượng.
          entries.push(entry);

          // Dọn dữ liệu cũ trước khi ghi dữ liệu mới.
          pruneEntries(store, entries);

          const putRequest = store.put(entry);

          putRequest.onsuccess = () => {
            done(true);
          };
        };
      };
    });

    return saved === true;
  } catch (error) {
    if (error?.name === "QuotaExceededError") {
      console.warn("PochiMap - Bộ nhớ trình duyệt không đủ.");
    } else {
      console.warn("PochiMap - Không thể lưu cache IndexedDB:", error);
    }

    return false;
  }
}

// 16. Xóa dữ liệu IndexedDB
export async function clearPersistentOSMCache(type = null) {
  if (type !== null && !isValidType(type)) {
    return false;
  }

  try {
    const cleared = await runTransaction("readwrite", (store, done) => {
      // Xóa toàn bộ cache.
      if (type === null) {
        const request = store.clear();

        request.onsuccess = () => {
          done(true);
        };

        return;
      }

      // Chỉ xóa cache thuộc loại được yêu cầu.
      const index = store.index("type");

      const request = index.openKeyCursor(IDBKeyRange.only(type));

      request.onsuccess = () => {
        const cursor = request.result;

        if (!cursor) {
          done(true);
          return;
        }

        // Chỉ đọc khóa, không tải toàn bộ dữ liệu OSM.
        store.delete(cursor.primaryKey);

        cursor.continue();
      };
    });

    return cleared === true;
  } catch (error) {
    console.warn("PochiMap - Không thể xóa cache IndexedDB:", error);

    return false;
  }
}

// 17. Tạo đối tượng thống kê
function createTypeStats() {
  return {
    areas: 0,
    elements: 0,

    freshAreas: 0,
    staleAreas: 0,

    sizeBytes: 0,
  };
}

function createCacheStats() {
  return {
    available: false,

    road: createTypeStats(),

    bus: createTypeStats(),

    totalBytes: 0,
    totalMB: 0,

    maxMB: MAX_CACHE_BYTES / (1024 * 1024),
  };
}

// 18. Thống kê bộ nhớ đệm IndexedDB
export async function getPersistentOSMCacheStats() {
  try {
    const result = await runTransaction("readonly", (store, done) => {
      const request = store.getAll();

      request.onsuccess = () => {
        const now = Date.now();

        const stats = createCacheStats();

        stats.available = true;

        for (const entry of request.result || []) {
          if (!isValidCache(entry) || isExpired(entry, now)) {
            continue;
          }

          const typeStats = stats[entry.type];

          typeStats.areas++;

          typeStats.elements += entry.elements.length;

          typeStats.sizeBytes += entry.sizeBytes;

          if (isFresh(entry, now)) {
            typeStats.freshAreas++;
          } else {
            typeStats.staleAreas++;
          }

          stats.totalBytes += entry.sizeBytes;
        }

        stats.totalMB = Number((stats.totalBytes / (1024 * 1024)).toFixed(2));

        done(stats);
      };
    });

    return result || createCacheStats();
  } catch (error) {
    console.warn("PochiMap - Không thể thống kê cache:", error);

    return createCacheStats();
  }
}
