// POCHIMAP - FIREBASE
// Đăng nhập và đồng bộ tài khoản
import { initializeApp, getApps, getApp } from "firebase/app";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";

// 1. CẤU HÌNH FIREBASE
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// 2. CẤU HÌNH CHUNG
const FIREBASE_APP_NAME = "PochiMap";

const USER_COLLECTION = "users";

const PROFILE_VERSION = 1;

const SYNC_DELAY = 1500;

const MAX_HISTORY_ITEMS = 5;

const MAX_NAME_LENGTH = 200;

const MAX_ADDRESS_LENGTH = 500;

const MAX_HISTORY_TEXT_LENGTH = MAX_ADDRESS_LENGTH;

const SYNC_PREFERENCES_KEY = "pochiSyncPreferences";

// Nguồn lịch sử được phép đồng bộ.
const allowedHistorySources = new Set([
  "manual",
  "suggestion",
  "history",
  "account",
]);

// Nguồn dữ liệu riêng tư không được đưa vào lịch sử đồng bộ.
const privateHistorySources = new Set([
  "gps",
  "geolocation",
  "current-location",
  "navigation",
  "reroute",
  "home",
  "school",
  "saved-home",
  "saved-school",
  "legacy",
]);

// 3. CÁC SỰ KIỆN TÀI KHOẢN
const AUTH_CHANGE_EVENT = "pochimap:authchange";

const SYNC_CHANGE_EVENT = "pochimap:syncchange";

const ACCOUNT_ERROR_EVENT = "pochimap:accounterror";

// 4. CHỦ ĐỀ ĐƯỢC HỖ TRỢ
const supportedThemes = new Set(["pink", "green", "blue", "yellow"]);

// 5. NGÔN NGỮ ĐƯỢC HỖ TRỢ
const supportedLanguages = new Set(["vi", "en"]);

// 6. CHẾ ĐỘ HÀNH TRÌNH
const supportedJourneyModes = new Set(["to-school", "to-home", "custom"]);

// 7. NỘI DUNG SONG NGỮ
const accountTexts = {
  vi: {
    account: "Tài khoản",

    guest: "Khách",

    login: "Đăng nhập",

    loginGoogle: "Đăng nhập bằng Google",

    logout: "Đăng xuất",

    loggingIn: "Đang đăng nhập...",

    loggingOut: "Đang đăng xuất...",

    loginSuccess: "Đăng nhập thành công.",

    logoutSuccess: "Đã đăng xuất.",

    loginRequired: "Bạn cần đăng nhập trước.",

    notConfigured: "Chức năng tài khoản chưa được cấu hình.",

    initializing: "Đang kết nối tài khoản...",

    unavailable: "Chức năng tài khoản hiện không khả dụng.",

    networkError: "Không thể kết nối mạng. Bạn hãy thử lại nhé!",

    loginCancelled: "Bạn đã hủy đăng nhập.",

    popupBlocked: "Trình duyệt đang chặn cửa sổ đăng nhập.",

    unauthorizedDomain: "Tên miền chưa được cấp quyền đăng nhập.",

    permissionDenied: "Bạn không có quyền truy cập dữ liệu này.",

    operationNotAllowed: "Phương thức đăng nhập chưa được bật.",

    tooManyRequests: "Có quá nhiều yêu cầu. Bạn hãy thử lại sau.",

    unknownError: "Đã xảy ra lỗi. Bạn hãy thử lại nhé!",

    sync: "Đồng bộ dữ liệu",

    syncDisabled: "Đồng bộ đang tắt.",

    syncing: "Đang đồng bộ dữ liệu...",

    synced: "Đã đồng bộ dữ liệu.",

    syncError: "Không thể đồng bộ dữ liệu.",

    syncPending: "Dữ liệu đang chờ đồng bộ.",

    syncPreferences: "Tùy chọn đồng bộ",

    syncAppearance: "Đồng bộ giao diện và ngôn ngữ",

    syncLocations: "Đồng bộ địa chỉ Nhà và Trường",

    syncHistory: "Đồng bộ lịch sử tìm kiếm",

    deleteCloudData: "Xóa dữ liệu đã lưu trên tài khoản",

    deleteCloudSuccess: "Đã xóa dữ liệu đồng bộ.",

    offline: "Bạn đang ngoại tuyến.",

    localOnly: "Dữ liệu chỉ được lưu trên thiết bị này.",
  },

  en: {
    account: "Account",

    guest: "Guest",

    login: "Sign in",

    loginGoogle: "Sign in with Google",

    logout: "Sign out",

    loggingIn: "Signing in...",

    loggingOut: "Signing out...",

    loginSuccess: "Successfully signed in.",

    logoutSuccess: "Successfully signed out.",

    loginRequired: "Please sign in first.",

    notConfigured: "Account services have not been configured.",

    initializing: "Connecting to your account...",

    unavailable: "Account services are currently unavailable.",

    networkError: "Unable to connect. Please try again.",

    loginCancelled: "Sign-in was cancelled.",

    popupBlocked: "Your browser blocked the sign-in popup.",

    unauthorizedDomain: "This domain is not authorized for sign-in.",

    permissionDenied: "You do not have permission to access this data.",

    operationNotAllowed: "This sign-in method has not been enabled.",

    tooManyRequests: "Too many requests. Please try again later.",

    unknownError: "Something went wrong. Please try again.",

    sync: "Data synchronization",

    syncDisabled: "Synchronization is disabled.",

    syncing: "Synchronizing data...",

    synced: "Data synchronized.",

    syncError: "Unable to synchronize data.",

    syncPending: "Data is waiting to be synchronized.",

    syncPreferences: "Synchronization preferences",

    syncAppearance: "Sync appearance and language",

    syncLocations: "Sync home and school addresses",

    syncHistory: "Sync search history",

    deleteCloudData: "Delete account data",

    deleteCloudSuccess: "Synchronized data deleted.",

    offline: "You are offline.",

    localOnly: "Data is stored only on this device.",
  },
};

// 8. TRẠNG THÁI FIREBASE
let firebaseApp = null;

let auth = null;

let database = null;

// Quản lý tải Firestore khi cần sử dụng.
let firestoreModule = null;

let firestoreLoadingPromise = null;

let googleProvider = null;

let currentUser = null;

let isInitialized = false;

let isAuthReady = false;

let initializationPromise = null;

let unsubscribeAuth = null;

let firebaseEventController = null;

let accountElements = {};

// 9. TRẠNG THÁI TÀI KHOẢN
let accountState = {
  status: "idle",
  available: false,
  errorCode: null,
  message: "",
};

// 10. TRẠNG THÁI ĐỒNG BỘ
let syncState = {
  status: "idle",
  lastSyncedAt: null,
  pending: false,
  errorCode: null,
  message: "",
};

let syncTimer = null;

let syncPromise = null;

let pendingSyncData = null;

// Thay đổi khi người dùng đăng nhập hoặc đăng xuất tài khoản.
let accountSessionId = 0;

// 11. TÙY CHỌN ĐỒNG BỘ MẶC ĐỊNH
function createDefaultSyncPreferences() {
  return {
    appearance: false,
    locations: false,
    history: false,
  };
}

// 12. CHUẨN HÓA TÙY CHỌN ĐỒNG BỘ
function normalizeSyncPreferences(data) {
  return {
    appearance: data?.appearance === true,
    locations: data?.locations === true,
    history: data?.history === true,
  };
}

// 13. ĐỌC TÙY CHỌN ĐỒNG BỘ
function readSyncPreferences(uid) {
  if (typeof uid !== "string" || !uid) {
    return createDefaultSyncPreferences();
  }

  try {
    const key = `${SYNC_PREFERENCES_KEY}:${uid}`;

    const storedData = localStorage.getItem(key);

    if (!storedData) {
      return createDefaultSyncPreferences();
    }

    return normalizeSyncPreferences(JSON.parse(storedData));
  } catch {
    return createDefaultSyncPreferences();
  }
}

// 14. TRẠNG THÁI TÙY CHỌN
let syncPreferences = createDefaultSyncPreferences();

// 15. LƯU TÙY CHỌN ĐỒNG BỘ
function persistSyncPreferences() {
  const uid = currentUser?.uid;

  if (!uid) {
    return false;
  }

  try {
    const key = `${SYNC_PREFERENCES_KEY}:${uid}`;

    localStorage.setItem(key, JSON.stringify(syncPreferences));

    return true;
  } catch {
    return false;
  }
}

// 16. LẤY NGÔN NGỮ HIỆN TẠI
function getCurrentLanguage() {
  return document.documentElement.lang === "en" ? "en" : "vi";
}

// 17. LẤY NỘI DUNG SONG NGỮ
function getTexts(language = getCurrentLanguage()) {
  return accountTexts[language === "en" ? "en" : "vi"];
}

// 18. CHUẨN HÓA VĂN BẢN
function normalizeText(value, maxLength = MAX_ADDRESS_LENGTH) {
  if (typeof value !== "string") {
    return "";
  }

  return value.normalize("NFC").trim().replace(/\s+/g, " ").slice(0, maxLength);
}

// 19. KIỂM TRA CẤU HÌNH FIREBASE
export function isFirebaseConfigured() {
  const requiredKeys = ["apiKey", "authDomain", "projectId", "appId"];

  return requiredKeys.every((key) => {
    const value = firebaseConfig[key];

    return (
      typeof value === "string" &&
      value.trim() !== "" &&
      !value.includes("YOUR_") &&
      !value.includes("REPLACE_")
    );
  });
}

// 20. KIỂM TRA KẾT NỐI MẠNG
function isOnline() {
  return navigator.onLine !== false;
}

// 21. LẤY MÃ LỖI FIREBASE
function getErrorCode(error) {
  if (typeof error === "string" && error.trim()) {
    return error;
  }

  if (typeof error?.code === "string") {
    return error.code;
  }

  return "unknown";
}

// 22. CHUYỂN LỖI THÀNH THÔNG BÁO
function getFirebaseErrorMessage(error, language = getCurrentLanguage()) {
  const texts = getTexts(language);
  const code = getErrorCode(error);

  switch (code) {
    case "auth/network-request-failed":
    case "unavailable":
    case "deadline-exceeded":
    case "firestore/unavailable":
    case "firestore/deadline-exceeded":
      return texts.networkError;

    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return texts.loginCancelled;

    case "auth/popup-blocked":
      return texts.popupBlocked;

    case "auth/unauthorized-domain":
      return texts.unauthorizedDomain;

    case "permission-denied":
    case "firestore/permission-denied":
    case "auth/user-disabled":
      return texts.permissionDenied;

    case "auth/operation-not-allowed":
      return texts.operationNotAllowed;

    case "auth/too-many-requests":
    case "resource-exhausted":
    case "firestore/resource-exhausted":
      return texts.tooManyRequests;

    case "unauthenticated":
    case "firestore/unauthenticated":
    case "auth/user-token-expired":
    case "auth/invalid-user-token":
      return texts.loginRequired;

    case "offline":
      return texts.offline;

    case "sync-disabled":
      return texts.syncDisabled;

    case "not-configured":
      return texts.notConfigured;

    default:
      return texts.unknownError;
  }
}

// 23. KIỂM TRA URL ẢNH TÀI KHOẢN
function normalizePhotoURL(value) {
  if (typeof value !== "string") {
    return null;
  }

  try {
    const url = new URL(value);

    if (url.protocol !== "https:" || url.username || url.password) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

// 24. CHUẨN HÓA THÔNG TIN NGƯỜI DÙNG
function normalizeUser(user) {
  if (!user || typeof user.uid !== "string" || !user.uid) {
    return null;
  }

  const providers = Array.isArray(user.providerData) ? user.providerData : [];

  const googleAccount = providers.find(
    (provider) => provider.providerId === "google.com",
  );

  return {
    uid: user.uid,

    displayName: normalizeText(user.displayName, MAX_NAME_LENGTH),

    email: normalizeText(user.email, 320),

    photoURL: normalizePhotoURL(user.photoURL),

    emailVerified: user.emailVerified === true,

    provider: googleAccount?.providerId || providers[0]?.providerId || null,
  };
}

// 25. LẤY TÀI KHOẢN HIỆN TẠI
export function getCurrentUser() {
  return normalizeUser(currentUser);
}

// 26. KIỂM TRA ĐĂNG NHẬP
export function isSignedIn() {
  return Boolean(currentUser?.uid);
}

// 27. KIỂM TRA FIREBASE SẴN SÀNG
export function isFirebaseReady() {
  return isInitialized && Boolean(auth) && Boolean(firebaseApp);
}
// 28. KIỂM TRA AUTH SẴN SÀNG
export function isAuthenticationReady() {
  return isAuthReady;
}

// 29. LẤY TRẠNG THÁI TÀI KHOẢN
export function getAccountState() {
  return {
    ...accountState,

    initialized: isInitialized,

    authReady: isAuthReady,

    signedIn: isSignedIn(),

    user: getCurrentUser(),
  };
}

// 30. LẤY TRẠNG THÁI ĐỒNG BỘ
export function getSyncState() {
  return {
    ...syncState,

    preferences: {
      ...syncPreferences,
    },

    online: isOnline(),
  };
}

// 31. LẤY TÙY CHỌN ĐỒNG BỘ
export function getSyncPreferences() {
  return {
    ...syncPreferences,
  };
}

// 32. KIỂM TRA ĐÃ BẬT ĐỒNG BỘ
export function isSyncEnabled() {
  return (
    isSignedIn() &&
    Object.values(syncPreferences).some((value) => value === true)
  );
}

// 33. PHÁT SỰ KIỆN TÀI KHOẢN
function dispatchAuthChange(source = "auth") {
  document.dispatchEvent(
    new CustomEvent(AUTH_CHANGE_EVENT, {
      detail: {
        ...getAccountState(),
        source,
      },
    }),
  );
}

// 34. PHÁT SỰ KIỆN ĐỒNG BỘ
function dispatchSyncChange(source = "sync") {
  document.dispatchEvent(
    new CustomEvent(SYNC_CHANGE_EVENT, {
      detail: {
        ...getSyncState(),
        source,
      },
    }),
  );
}

// 35. PHÁT SỰ KIỆN LỖI
function dispatchAccountError(error, source = "account") {
  document.dispatchEvent(
    new CustomEvent(ACCOUNT_ERROR_EVENT, {
      detail: {
        code: getErrorCode(error),

        message: getFirebaseErrorMessage(error),

        source,
      },
    }),
  );
}

// 36. THEO DÕI SỰ KIỆN CHUNG
function subscribeEvent(eventName, callback) {
  if (typeof callback !== "function") {
    return () => {};
  }

  const handler = (event) => {
    callback(event.detail);
  };

  document.addEventListener(eventName, handler);

  return () => {
    document.removeEventListener(eventName, handler);
  };
}

// 37. THEO DÕI TÀI KHOẢN
export function subscribeAuthChange(callback) {
  return subscribeEvent(AUTH_CHANGE_EVENT, callback);
}

// 38. THEO DÕI ĐỒNG BỘ
export function subscribeSyncChange(callback) {
  return subscribeEvent(SYNC_CHANGE_EVENT, callback);
}

// 39. THEO DÕI LỖI TÀI KHOẢN
export function subscribeAccountError(callback) {
  return subscribeEvent(ACCOUNT_ERROR_EVENT, callback);
}

// 40. CẬP NHẬT TRẠNG THÁI TÀI KHOẢN
function updateAccountState(updates, source = "account") {
  if (!updates || typeof updates !== "object") {
    return;
  }

  accountState = {
    ...accountState,
    ...updates,
  };

  dispatchAuthChange(source);
}

// 41. CẬP NHẬT TRẠNG THÁI ĐỒNG BỘ
function updateSyncState(updates, source = "sync") {
  if (!updates || typeof updates !== "object") {
    return;
  }

  syncState = {
    ...syncState,
    ...updates,
  };

  dispatchSyncChange(source);
}

// 42. TẠO PHIÊN TÀI KHOẢN MỚI
function createAccountSession() {
  accountSessionId++;

  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }

  pendingSyncData = null;

  // Không đặt syncPromise về null tại đây.
  // Yêu cầu đồng bộ đang thực hiện phải tự kết thúc trước khi cho phép thực hiện yêu cầu mới.
  return accountSessionId;
}

// 43. KIỂM TRA PHIÊN TÀI KHOẢN
function isCurrentAccountSession(sessionId, uid) {
  return (
    typeof uid === "string" &&
    uid !== "" &&
    sessionId === accountSessionId &&
    currentUser?.uid === uid &&
    auth?.currentUser?.uid === uid &&
    isAuthReady
  );
}

// 44. TẢI FIRESTORE VÀ TẠO THAM CHIẾU
async function loadFirestore() {
  if (!firebaseApp || !isFirebaseReady()) {
    throw Object.assign(new Error("Firebase is not ready"), {
      code: "not-ready",
    });
  }

  // Sử dụng lại Firestore nếu đã tải.
  if (firestoreModule && database) {
    return firestoreModule;
  }

  // Tránh tải nhiều lần đồng thời.
  if (firestoreLoadingPromise) {
    return firestoreLoadingPromise;
  }

  const app = firebaseApp;

  firestoreLoadingPromise = (async () => {
    const module = await import("firebase/firestore");

    if (firebaseApp !== app || !isFirebaseReady()) {
      throw Object.assign(new Error("Firebase session changed"), {
        code: "session-changed",
      });
    }

    database = module.getFirestore(app);

    firestoreModule = module;

    return firestoreModule;
  })();

  try {
    return await firestoreLoadingPromise;
  } finally {
    firestoreLoadingPromise = null;
  }
}

async function getUserDocumentReference(uid = currentUser?.uid) {
  const sessionId = accountSessionId;

  if (!isCurrentAccountSession(sessionId, uid)) {
    return null;
  }

  const module = await loadFirestore();

  // Kiểm tra lại phiên sau khi tải Firestore.
  if (!isCurrentAccountSession(sessionId, uid)) {
    return null;
  }

  return module.doc(database, USER_COLLECTION, uid);
}
// 45. KHỞI TẠO FIREBASE APP
function initializeFirebaseApp() {
  if (!isFirebaseConfigured()) {
    return false;
  }

  const existingApp = getApps().find((app) => app.name === FIREBASE_APP_NAME);

  firebaseApp = existingApp
    ? getApp(FIREBASE_APP_NAME)
    : initializeApp(firebaseConfig, FIREBASE_APP_NAME);

  auth = getAuth(firebaseApp);

  googleProvider = new GoogleAuthProvider();

  googleProvider.setCustomParameters({
    prompt: "select_account",
  });

  return true;
}

// 46. THIẾT LẬP LƯU PHIÊN ĐĂNG NHẬP
async function configureAuthPersistence() {
  if (!auth) {
    return false;
  }

  try {
    // Duy trì đăng nhập khi tải lại trang hoặc mở lại trình duyệt.
    await setPersistence(auth, browserLocalPersistence);

    return true;
  } catch {
    try {
      // Dự phòng khi trình duyệt không hỗ trợ lưu phiên lâu dài.
      await setPersistence(auth, browserSessionPersistence);

      return true;
    } catch {
      return false;
    }
  }
}

// 47. KHỞI TẠO DỊCH VỤ FIREBASE
export async function initFirebase() {
  // Tránh khởi tạo nhiều lần đồng thời.
  if (initializationPromise) {
    return initializationPromise;
  }

  if (isInitialized && isAuthReady) {
    return getAccountState();
  }

  if (!isFirebaseConfigured()) {
    updateAccountState(
      {
        status: "not-configured",
        available: false,
        errorCode: null,
        message: getTexts().notConfigured,
      },
      "initialization",
    );

    return getAccountState();
  }

  initializationPromise = (async () => {
    updateAccountState(
      {
        status: "initializing",
        available: false,
        errorCode: null,
        message: getTexts().initializing,
      },
      "initialization",
    );

    try {
      const initialized = initializeFirebaseApp();

      if (!initialized) {
        updateAccountState(
          {
            status: "not-configured",
            available: false,
            errorCode: null,
            message: getTexts().notConfigured,
          },
          "initialization",
        );

        return getAccountState();
      }

      const persistenceConfigured = await configureAuthPersistence();

      if (!persistenceConfigured) {
        console.warn(
          "PochiMap - Không thể thiết lập chế độ lưu phiên đăng nhập.",
        );
      }

      isInitialized = true;

      await initializeAuthObserver();

      return getAccountState();
    } catch (error) {
      isInitialized = false;
      isAuthReady = false;

      createAccountSession();

      currentUser = null;

      syncPreferences = createDefaultSyncPreferences();

      resetSyncState();

      if (unsubscribeAuth) {
        unsubscribeAuth();
        unsubscribeAuth = null;
      }

      updateAccountState(
        {
          status: "error",
          available: false,
          errorCode: getErrorCode(error),
          message: getFirebaseErrorMessage(error),
        },
        "initialization",
      );

      dispatchSyncChange("initialization");

      dispatchAccountError(error, "initialization");

      return getAccountState();
    }
  })();

  try {
    return await initializationPromise;
  } finally {
    initializationPromise = null;
  }
}

// 48. KIỂM TRA ĐANG XỬ LÝ TÀI KHOẢN
function isAccountBusy() {
  return ["initializing", "signing-in", "signing-out"].includes(
    accountState.status,
  );
}

// 49. KHÔI PHỤC TRẠNG THÁI ĐỒNG BỘ
function resetSyncState() {
  syncState = {
    status: "idle",
    lastSyncedAt: null,
    pending: false,
    errorCode: null,
    message: "",
  };
}

// 50. XỬ LÝ TÀI KHOẢN ĐĂNG NHẬP
function handleAuthenticatedUser(user) {
  const previousUid = currentUser?.uid || null;

  const nextUid = user?.uid || null;

  const accountChanged = previousUid !== nextUid;

  const wasAuthReady = isAuthReady;

  if (accountChanged) {
    createAccountSession();

    resetSyncState();
  }

  currentUser = user || null;

  isAuthReady = true;

  if (accountChanged || !wasAuthReady) {
    syncPreferences = readSyncPreferences(nextUid);
  }

  // Trường hợp chưa đăng nhập.
  if (!currentUser) {
    syncPreferences = createDefaultSyncPreferences();

    updateAccountState(
      {
        status: "signed-out",
        available: true,
        errorCode: null,
        message: "",
      },
      "auth",
    );

    updateSyncState(
      {
        status: "disabled",
        pending: false,
        errorCode: null,
        message: getTexts().localOnly,
      },
      "auth",
    );

    return;
  }

  // Trường hợp đã đăng nhập.
  updateAccountState(
    {
      status: "signed-in",
      available: true,
      errorCode: null,
      message: "",
    },
    "auth",
  );

  // Chỉ thiết lập lại trạng thái đồng bộ khi tài khoản hoặc phiên xác thực thay đổi.
  if (accountChanged || !wasAuthReady || syncState.status === "idle") {
    const syncEnabled = isSyncEnabled();

    updateSyncState(
      {
        status: syncEnabled ? "ready" : "disabled",

        pending: false,

        errorCode: null,

        message: syncEnabled ? "" : getTexts().syncDisabled,
      },
      "auth",
    );
  }
}

// 51. XỬ LÝ LỖI XÁC THỰC
function handleAuthenticationError(error) {
  // Vô hiệu hóa phiên cũ để tránh tiếp tục sử dụng dữ liệu tài khoản.
  createAccountSession();

  currentUser = null;

  isAuthReady = false;

  syncPreferences = createDefaultSyncPreferences();

  resetSyncState();

  updateAccountState(
    {
      status: "error",
      available: false,
      errorCode: getErrorCode(error),
      message: getFirebaseErrorMessage(error),
    },
    "auth",
  );

  updateSyncState(
    {
      status: "disabled",
      pending: false,
      errorCode: getErrorCode(error),
      message: getTexts().localOnly,
    },
    "auth",
  );

  dispatchAccountError(error, "auth");
}

// 52. THEO DÕI PHIÊN ĐĂNG NHẬP
function initializeAuthObserver() {
  if (!auth) {
    return Promise.reject(new Error("Firebase Authentication is unavailable."));
  }

  // Hủy bộ theo dõi cũ trước khi đăng ký bộ theo dõi mới.
  if (unsubscribeAuth) {
    unsubscribeAuth();
    unsubscribeAuth = null;
  }

  return new Promise((resolve, reject) => {
    let firstResponse = true;

    unsubscribeAuth = onAuthStateChanged(
      auth,

      (user) => {
        handleAuthenticatedUser(user);

        if (firstResponse) {
          firstResponse = false;

          resolve(getAccountState());
        }
      },

      (error) => {
        if (firstResponse) {
          firstResponse = false;

          reject(error);

          return;
        }

        handleAuthenticationError(error);
      },
    );
  });
}

// 53. KIỂM TRA DỊCH VỤ ĐĂNG NHẬP
function validateAuthentication() {
  const texts = getTexts();

  if (!isFirebaseConfigured()) {
    return {
      valid: false,
      code: "not-configured",
      message: texts.notConfigured,
    };
  }

  if (!isFirebaseReady() || !isAuthReady || !googleProvider) {
    return {
      valid: false,
      code: "not-ready",
      message: texts.unavailable,
    };
  }

  if (!isOnline()) {
    return {
      valid: false,
      code: "offline",
      message: texts.offline,
    };
  }

  if (isAccountBusy()) {
    return {
      valid: false,
      code: "account-busy",
      message: accountState.message,
    };
  }

  if (syncPromise !== null) {
    return {
      valid: false,
      code: "sync-busy",
      message: texts.syncing,
    };
  }

  return {
    valid: true,
    code: null,
    message: "",
  };
}

// 54. TẠO KẾT QUẢ XÁC THỰC
function createAuthenticationResult(success, options = {}) {
  return {
    success,

    user: getCurrentUser(),

    code: options.code || null,

    message: options.message || "",

    cancelled: options.cancelled === true,
  };
}

// 55. KIỂM TRA HỦY ĐĂNG NHẬP
function isAuthenticationCancelled(error) {
  const code = getErrorCode(error);

  return (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  );
}

// 56. ĐĂNG NHẬP BẰNG GOOGLE
export async function loginWithGoogle() {
  const validation = validateAuthentication();

  if (!validation.valid) {
    return createAuthenticationResult(false, validation);
  }

  // Không mở thêm cửa sổ đăng nhập nếu đã có phiên tài khoản hợp lệ.
  if (hasValidAccountSession()) {
    return createAuthenticationResult(true, {
      message: getTexts().loginSuccess,
    });
  }

  updateAccountState(
    {
      status: "signing-in",
      errorCode: null,
      message: getTexts().loggingIn,
    },
    "login",
  );

  try {
    // Gọi trực tiếp từ thao tác nhấn nút để hạn chế trình duyệt chặn popup.
    const result = await signInWithPopup(auth, googleProvider);

    if (!result.user || auth.currentUser?.uid !== result.user.uid) {
      throw new Error("Invalid authentication session.");
    }

    // Bộ theo dõi xác thực có thể đã cập nhật thông tin tài khoản.
    if (currentUser?.uid !== result.user.uid) {
      handleAuthenticatedUser(result.user);
    }

    updateAccountState(
      {
        status: "signed-in",
        available: true,
        errorCode: null,
        message: getTexts().loginSuccess,
      },
      "login",
    );

    return createAuthenticationResult(true, {
      message: getTexts().loginSuccess,
    });
  } catch (error) {
    console.error("PochiMap - Firebase Login Error:", {
      code: error?.code,
      message: error?.message,
    });

    const cancelled = isAuthenticationCancelled(error);

    const message = getFirebaseErrorMessage(error);

    updateAccountState(
      {
        status: isSignedIn() ? "signed-in" : "signed-out",

        errorCode: cancelled ? null : getErrorCode(error),

        message,
      },
      "login",
    );

    if (!cancelled) {
      dispatchAccountError(error, "login");
    }

    return createAuthenticationResult(false, {
      code: getErrorCode(error),
      message,
      cancelled,
    });
  }
}

// 57. HỦY ĐỒNG BỘ ĐANG CHỜ
function cancelPendingSync() {
  if (syncTimer !== null) {
    clearTimeout(syncTimer);

    syncTimer = null;
  }

  pendingSyncData = null;

  syncState.pending = false;
}

// 58. CHUẨN BỊ ĐĂNG XUẤT
function prepareAccountSignOut() {
  // Hủy dữ liệu đang chờ đồng bộ.
  cancelPendingSync();

  // Vô hiệu hóa các kết quả bất đồng bộ thuộc phiên tài khoản trước đó.
  createAccountSession();

  resetSyncState();

  dispatchSyncChange("sign-out");
}

// 59. ĐĂNG XUẤT TÀI KHOẢN
export async function logoutAccount() {
  if (!auth || !isFirebaseReady()) {
    return createAuthenticationResult(false, {
      code: "not-ready",
      message: getTexts().unavailable,
    });
  }

  if (isAccountBusy()) {
    return createAuthenticationResult(false, {
      code: "account-busy",
      message: accountState.message,
    });
  }

  // Không đăng xuất khi yêu cầu đồng bộ vẫn đang được thực hiện.
  if (syncPromise !== null) {
    return createAuthenticationResult(false, {
      code: "sync-busy",
      message: getTexts().syncing,
    });
  }

  if (!isSignedIn() && !auth.currentUser) {
    return createAuthenticationResult(true, {
      message: getTexts().logoutSuccess,
    });
  }

  updateAccountState(
    {
      status: "signing-out",
      errorCode: null,
      message: getTexts().loggingOut,
    },
    "logout",
  );

  prepareAccountSignOut();

  try {
    await signOut(auth);

    if (currentUser) {
      handleAuthenticatedUser(null);
    }

    updateAccountState(
      {
        status: "signed-out",
        available: true,
        errorCode: null,
        message: getTexts().logoutSuccess,
      },
      "logout",
    );

    // Không xóa lịch sử tìm kiếm, giao diện hoặc địa chỉ lưu cục bộ.
    return createAuthenticationResult(true, {
      message: getTexts().logoutSuccess,
    });
  } catch (error) {
    // Khôi phục trạng thái xác thực nếu đăng xuất không thành công.
    handleAuthenticatedUser(auth.currentUser || null);

    const message = getFirebaseErrorMessage(error);

    updateAccountState(
      {
        status: isSignedIn() ? "signed-in" : "signed-out",

        errorCode: getErrorCode(error),

        message,
      },
      "logout",
    );

    dispatchAccountError(error, "logout");

    return createAuthenticationResult(false, {
      code: getErrorCode(error),
      message,
    });
  }
}

// 60. CHUẨN BỊ CHUYỂN TÀI KHOẢN
export async function prepareAccountSwitch() {
  if (isAccountBusy()) {
    return {
      success: false,
      requiresLogin: false,
      code: "account-busy",
      message: accountState.message,
    };
  }

  if (syncPromise !== null) {
    return {
      success: false,
      requiresLogin: false,
      code: "sync-busy",
      message: getTexts().syncing,
    };
  }

  if (isSignedIn() || auth?.currentUser) {
    const result = await logoutAccount();

    if (!result.success) {
      return {
        ...result,
        requiresLogin: false,
      };
    }
  }

  // Người dùng nhấn nút đăng nhập lần nữa để lựa chọn tài khoản Google.
  return {
    success: true,
    requiresLogin: true,
    message: getTexts().loginGoogle,
  };
}

// 61. LẤY TÊN HIỂN THỊ
export function getAccountDisplayName(language = getCurrentLanguage()) {
  const user = getCurrentUser();

  if (!user) {
    return getTexts(language).guest;
  }

  return user.displayName || user.email || getTexts(language).account;
}

// 62. LẤY EMAIL TÀI KHOẢN
export function getAccountEmail() {
  return getCurrentUser()?.email || "";
}

// 63. LẤY ẢNH ĐẠI DIỆN
export function getAccountPhotoURL() {
  return getCurrentUser()?.photoURL || null;
}

// 64. LẤY CHỮ CÁI ĐẠI DIỆN
export function getAccountInitials() {
  const user = getCurrentUser();

  if (!user) {
    return "?";
  }

  const name = user.displayName || user.email?.split("@")[0] || "";

  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return "?";
  }

  if (words.length === 1) {
    return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
  }

  const first = Array.from(words[0])[0] || "";

  const last = Array.from(words[words.length - 1])[0] || "";

  return (first + last).toUpperCase();
}

// 65. KIỂM TRA TÀI KHOẢN GOOGLE
export function isGoogleAccount() {
  return Boolean(
    currentUser?.providerData?.some(
      (provider) => provider.providerId === "google.com",
    ),
  );
}

// 66. KIỂM TRA EMAIL ĐÃ XÁC MINH
export function isAccountEmailVerified() {
  return currentUser?.emailVerified === true;
}

// 67. LẤY THÔNG TIN TÀI KHOẢN
export function getAccountInformation() {
  return {
    signedIn: isSignedIn(),

    user: getCurrentUser(),

    displayName: getAccountDisplayName(),

    email: getAccountEmail(),

    photoURL: getAccountPhotoURL(),

    initials: getAccountInitials(),

    isGoogleAccount: isGoogleAccount(),

    emailVerified: isAccountEmailVerified(),

    syncEnabled: isSyncEnabled(),
  };
}

// 68. KIỂM TRA PHIÊN XÁC THỰC
export function hasValidAccountSession() {
  return Boolean(
    isFirebaseReady() &&
    isAuthReady &&
    currentUser?.uid &&
    auth?.currentUser?.uid === currentUser.uid,
  );
}

// 69. KIỂM TRA QUYỀN ĐỒNG BỘ
export function canSynchronizeAccount() {
  return (
    hasValidAccountSession() &&
    isSyncEnabled() &&
    isOnline() &&
    !isAccountBusy()
  );
}

// 70. XỬ LÝ MẤT KẾT NỐI MẠNG
function handleAccountOffline() {
  if (!isSignedIn() || !isSyncEnabled()) {
    return;
  }

  const hasPendingData =
    syncTimer !== null || pendingSyncData !== null || syncState.pending;

  if (syncTimer !== null) {
    clearTimeout(syncTimer);

    syncTimer = null;
  }

  // Giữ trạng thái của yêu cầu đang thực hiện. Không tự hủy yêu cầu ghi dữ liệu Firebase.
  if (syncPromise !== null) {
    dispatchSyncChange("offline");

    return;
  }

  updateSyncState(
    {
      status: "offline",

      pending: hasPendingData,

      message: getTexts().offline,
    },
    "offline",
  );
}

// 71. XỬ LÝ KHÔI PHỤC KẾT NỐI
function handleAccountOnline() {
  if (!isSignedIn() || !isSyncEnabled()) {
    return;
  }

  if (syncPromise !== null) {
    dispatchSyncChange("online");

    return;
  }

  const hasPendingData = pendingSyncData !== null || syncState.pending;

  updateSyncState(
    {
      status: hasPendingData ? "pending" : "ready",

      pending: hasPendingData,

      errorCode: null,

      message: hasPendingData ? getTexts().syncPending : "",
    },
    "online",
  );

  // Không tự động tải hoặc ghi dữ liệu. Người dùng phải xác nhận đồng bộ.
}

// 72. GẮN SỰ KIỆN KẾT NỐI
function bindAccountNetworkEvents(signal) {
  window.addEventListener("offline", handleAccountOffline, { signal });

  window.addEventListener("online", handleAccountOnline, { signal });
}

// 73. LÀM MỚI THÔNG BÁO TÀI KHOẢN
function refreshAccountStateLanguage() {
  const texts = getTexts();

  let message = "";

  switch (accountState.status) {
    case "not-configured":
      message = texts.notConfigured;
      break;

    case "initializing":
      message = texts.initializing;
      break;

    case "signing-in":
      message = texts.loggingIn;
      break;

    case "signing-out":
      message = texts.loggingOut;
      break;

    case "error":
      message = accountState.errorCode
        ? getFirebaseErrorMessage(accountState.errorCode)
        : texts.unavailable;
      break;

    default:
      message = accountState.errorCode
        ? getFirebaseErrorMessage(accountState.errorCode)
        : "";
      break;
  }

  accountState.message = message;
}

// 74. LÀM MỚI THÔNG BÁO ĐỒNG BỘ
function refreshSyncStateLanguage() {
  const texts = getTexts();

  switch (syncState.status) {
    case "disabled":
      syncState.message = isSignedIn() ? texts.syncDisabled : texts.localOnly;
      break;

    case "syncing":
      syncState.message = texts.syncing;
      break;

    case "synced":
      syncState.message = texts.synced;
      break;

    case "pending":
      syncState.message = texts.syncPending;
      break;

    case "offline":
      syncState.message = texts.offline;
      break;

    case "error":
      syncState.message = syncState.errorCode
        ? getFirebaseErrorMessage(syncState.errorCode)
        : texts.syncError;
      break;

    default:
      syncState.message = "";
      break;
  }
}

// 75. CẬP NHẬT NGÔN NGỮ TÀI KHOẢN
export function refreshAuthenticationLanguage() {
  refreshAccountStateLanguage();

  refreshSyncStateLanguage();

  dispatchAuthChange("language");

  dispatchSyncChange("language");
}

// 76. THỐNG KÊ XÁC THỰC
export function getAuthenticationStats() {
  return {
    configured: isFirebaseConfigured(),

    initialized: isInitialized,

    authReady: isAuthReady,

    signedIn: isSignedIn(),

    accountStatus: accountState.status,

    accountBusy: isAccountBusy(),

    validSession: hasValidAccountSession(),

    googleAccount: isGoogleAccount(),

    emailVerified: isAccountEmailVerified(),

    observerActive: unsubscribeAuth !== null,

    online: isOnline(),

    syncEnabled: isSyncEnabled(),

    syncStatus: syncState.status,

    pendingSync: syncState.pending,
  };
}

// 77. QUẢN LÝ DỮ LIỆU ĐỒNG BỘ
const SYNC_FIELDS = {
  appearance: "appearance",
  locations: "homeProfile",
  history: "searchHistory",
};

// Phiên bản của yêu cầu đồng bộ. Dùng để phát hiện yêu cầu đã hết hiệu lực.
let syncRevision = 0;

// Đang áp dụng dữ liệu từ Firebase.
let isApplyingCloudData = false;

// Hàm cung cấp dữ liệu từ main.js.
let syncDataProvider = null;

// Hàm tiếp nhận dữ liệu từ Firebase.
let syncDataConsumer = null;

// 78. KIỂM TRA TỌA ĐỘ
function isValidSyncCoordinates(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

// 79. CHUẨN HÓA THỜI GIAN
function normalizeTimestamp(value) {
  if (!Number.isFinite(value) || value <= 0 || value > 8640000000000000) {
    return null;
  }

  return Math.trunc(value);
}

// 80. CHUẨN HÓA GIAO DIỆN
function normalizeAppearance(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }

  if (
    !supportedThemes.has(data.theme) ||
    !supportedLanguages.has(data.language)
  ) {
    return null;
  }

  return {
    theme: data.theme,

    language: data.language,
  };
}

// 81. CHUẨN HÓA ĐỊA CHỈ
function normalizeSyncLocation(location, type) {
  if (!location || typeof location !== "object" || Array.isArray(location)) {
    return null;
  }

  if (!["home", "school"].includes(type)) {
    return null;
  }

  const latitude = location.latitude;

  const longitude = location.longitude;

  if (!isValidSyncCoordinates(latitude, longitude)) {
    return null;
  }

  const name = normalizeText(location.name, MAX_NAME_LENGTH);

  const address = normalizeText(location.address, MAX_ADDRESS_LENGTH);

  if (!name && !address) {
    return null;
  }

  const osmId =
    typeof location.osmId === "number" || typeof location.osmId === "string"
      ? normalizeText(String(location.osmId), 50) || null
      : null;

  const osmType = ["node", "way", "relation"].includes(location.osmType)
    ? location.osmType
    : null;

  return {
    type,

    name: name || address,

    address: address || name,

    latitude,

    longitude,

    osmId,

    osmType,
  };
}

// 82. KIỂM TRA ĐỊA CHỈ TRÙNG
function areSyncLocationsEqual(first, second) {
  if (!first || !second) {
    return false;
  }

  // Kiểm tra mã đối tượng OpenStreetMap.
  if (
    first.osmId &&
    second.osmId &&
    first.osmType &&
    first.osmType === second.osmType &&
    first.osmId === second.osmId
  ) {
    return true;
  }

  // Kiểm tra hai địa chỉ có tọa độ gần như trùng nhau hay không.
  return (
    Math.abs(first.latitude - second.latitude) < 0.00001 &&
    Math.abs(first.longitude - second.longitude) < 0.00001
  );
}

// 83. CHUẨN HÓA HỒ SƠ HOME
function normalizeSyncHomeProfile(data) {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    data.version !== 1
  ) {
    return null;
  }

  // Phải có đầy đủ trường Nhà và Trường. Giá trị null được chấp nhận nếu chưa lưu.
  if (!Object.hasOwn(data, "school") || !Object.hasOwn(data, "home")) {
    return null;
  }

  const school = normalizeSyncLocation(data.school, "school");

  const home = normalizeSyncLocation(data.home, "home");

  // Không biến dữ liệu không hợp lệ thành địa chỉ rỗng.
  if ((data.school !== null && !school) || (data.home !== null && !home)) {
    return null;
  }

  if (areSyncLocationsEqual(school, home)) {
    return null;
  }

  if (!supportedJourneyModes.has(data.journeyMode)) {
    return null;
  }

  const journeyMode = data.journeyMode;

  return {
    version: 1,

    school,

    home,

    journeyMode,

    setupCompleted: Boolean(school) && data.setupCompleted === true,

    updatedAt: normalizeTimestamp(data.updatedAt),
  };
}

// 84. KIỂM TRA LỊCH SỬ RIÊNG TƯ
function isPrivateHistoryItem(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    return true;
  }

  const source = normalizeText(item.source, 50).toLowerCase();

  const originalSource = normalizeText(item.originalSource, 50).toLowerCase();

  if (
    privateHistorySources.has(source) ||
    privateHistorySources.has(originalSource)
  ) {
    return true;
  }

  if (!allowedHistorySources.has(source)) {
    return true;
  }

  if (originalSource && !allowedHistorySources.has(originalSource)) {
    return true;
  }

  if (
    item.isGPS === true ||
    item.isPrivate === true ||
    item.isCurrentLocation === true ||
    item.usesCurrentLocation === true ||
    item.isSavedLocation === true ||
    item.isNavigation === true ||
    item.isReroute === true ||
    item.syncEligible === false
  ) {
    return true;
  }

  const address = normalizeText(
    item.address,
    MAX_HISTORY_TEXT_LENGTH,
  ).toLowerCase();

  const privateLabels = [
    "vị trí hiện tại",
    "vị trí của tôi",
    "vị trí gps",
    "current location",
    "my location",
    "gps location",
  ];

  return privateLabels.includes(address);
}

// 85. CHUẨN HÓA MỤC LỊCH SỬ
function normalizeHistoryItem(item) {
  if (isPrivateHistoryItem(item)) {
    return null;
  }

  // Lịch sử mới lưu từng địa chỉ, không lưu cả hành trình.
  const address = normalizeText(item.address, MAX_HISTORY_TEXT_LENGTH);

  if (!address) {
    return null;
  }

  const searchedAt = normalizeTimestamp(item.searchedAt);

  if (searchedAt === null) {
    return null;
  }

  const source = normalizeText(item.source, 50).toLowerCase();

  // Dữ liệu đồng bộ không được chứa tọa độ. Tọa độ có thể được tìm lại khi cần.
  return {
    address,

    latitude: null,

    longitude: null,

    searchedAt,

    source,
  };
}

// 86. TẠO KHÓA LỊCH SỬ
function getHistoryItemKey(item) {
  return normalizeText(item.address, MAX_HISTORY_TEXT_LENGTH).toLowerCase();
}

// 87. CHUẨN HÓA DANH SÁCH LỊCH SỬ
function normalizeSearchHistory(data) {
  if (!Array.isArray(data)) {
    return null;
  }

  // Không tự động chuyển đổi lịch sử cũ. Không cắt bỏ dữ liệu một cách âm thầm.
  if (data.length > MAX_HISTORY_ITEMS) {
    return null;
  }

  const items = [];

  const uniqueKeys = new Set();

  for (const item of data) {
    const normalized = normalizeHistoryItem(item);

    // Nếu có dữ liệu không hợp lệ, từ chối toàn bộ danh sách.
    if (!normalized) {
      return null;
    }

    const key = getHistoryItemKey(normalized);

    if (uniqueKeys.has(key)) {
      return null;
    }

    uniqueKeys.add(key);

    items.push(normalized);
  }

  // Địa chỉ tìm kiếm gần nhất được hiển thị đầu tiên.
  items.sort((first, second) => second.searchedAt - first.searchedAt);

  return items;
}

// 88. CHUẨN HÓA DỮ LIỆU ĐỒNG BỘ
function normalizeSyncData(data, preferences = syncPreferences) {
  const result = {};

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return result;
  }

  // Đồng bộ giao diện và ngôn ngữ.
  if (preferences.appearance && Object.hasOwn(data, "appearance")) {
    const appearance = normalizeAppearance(data.appearance);

    if (!appearance) {
      return {};
    }

    result.appearance = appearance;
  }

  // Đồng bộ địa chỉ Nhà và Trường.
  if (preferences.locations && Object.hasOwn(data, "homeProfile")) {
    const homeProfile = normalizeSyncHomeProfile(data.homeProfile);

    if (!homeProfile) {
      return {};
    }

    result.homeProfile = homeProfile;
  }

  // Đồng bộ lịch sử tìm kiếm.
  if (preferences.history && Object.hasOwn(data, "searchHistory")) {
    const searchHistory = normalizeSearchHistory(data.searchHistory);

    if (searchHistory === null) {
      return {};
    }

    result.searchHistory = searchHistory;
  }

  return result;
}

// 89. ĐĂNG KÝ NGUỒN DỮ LIỆU
export function registerSyncDataProvider(provider) {
  syncDataProvider = typeof provider === "function" ? provider : null;

  return Boolean(syncDataProvider);
}

// 90. ĐĂNG KÝ HÀM NHẬN DỮ LIỆU
export function registerSyncDataConsumer(consumer) {
  syncDataConsumer = typeof consumer === "function" ? consumer : null;

  return Boolean(syncDataConsumer);
}

// 91. KIỂM TRA ĐANG NHẬN DỮ LIỆU
export function isApplyingAccountData() {
  return isApplyingCloudData;
}

// 92. LẤY DỮ LIỆU CỤC BỘ
function collectLocalSyncData() {
  if (!syncDataProvider) {
    return {};
  }

  try {
    const preferences = getSyncPreferences();

    const data = syncDataProvider(preferences);

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return {};
    }

    const normalizedData = normalizeSyncData(data, preferences);

    // Kiểm tra đầy đủ các nhóm dữ liệu mà người dùng đã cho phép đồng bộ.
    for (const [key, field] of Object.entries(SYNC_FIELDS)) {
      if (preferences[key] && !Object.hasOwn(normalizedData, field)) {
        return {};
      }
    }

    return normalizedData;
  } catch (error) {
    console.warn(
      "PochiMap - Không thể lấy dữ liệu đồng bộ:",
      getErrorCode(error),
    );

    return {};
  }
}

// 93. KIỂM TRA DỮ LIỆU RỖNG
function hasSyncData(data) {
  return Boolean(
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    Object.keys(data).length > 0,
  );
}

// 94. TẠO KẾT QUẢ ĐỒNG BỘ
function createSyncResult(success, options = {}) {
  return {
    success: success === true,

    code: options.code || null,

    message: options.message || "",

    data: options.data ?? null,

    pending: options.pending === true,
  };
}

// 95. KIỂM TRA QUYỀN TRUY CẬP
function validateSyncAccess(options = {}) {
  const texts = getTexts();

  if (!hasValidAccountSession()) {
    return {
      valid: false,

      code: "unauthenticated",

      message: texts.loginRequired,
    };
  }

  if (isAccountBusy()) {
    return {
      valid: false,

      code: "account-busy",

      message: accountState.message,
    };
  }

  if (options.requireConsent !== false && !isSyncEnabled()) {
    return {
      valid: false,

      code: "sync-disabled",

      message: texts.syncDisabled,
    };
  }

  if (!isOnline()) {
    return {
      valid: false,

      code: "offline",

      message: texts.offline,
    };
  }

  return {
    valid: true,

    code: null,

    message: "",
  };
}

// 96. LẤY THÔNG TIN PHIÊN ĐỒNG BỘ
function captureSyncSession() {
  return {
    uid: currentUser?.uid || null,

    sessionId: accountSessionId,

    revision: syncRevision,
  };
}

// 97. KIỂM TRA PHIÊN ĐỒNG BỘ
function isCurrentSyncSession(session) {
  if (!session || !session.uid) {
    return false;
  }

  return (
    hasValidAccountSession() &&
    !isAccountBusy() &&
    isCurrentAccountSession(session.sessionId, session.uid) &&
    session.revision === syncRevision
  );
}

// 98. VÔ HIỆU HÓA ĐỒNG BỘ CŨ
function invalidateSyncOperations() {
  syncRevision++;

  cancelPendingSync();

  // Không đặt syncPromise về null. Yêu cầu đang chạy phải tự kết thúc.
}

// 99. CẬP NHẬT TÙY CHỌN ĐỒNG BỘ
export function setSyncPreferences(preferences) {
  if (!hasValidAccountSession()) {
    return {
      success: false,

      code: "unauthenticated",

      message: getTexts().loginRequired,

      preferences: getSyncPreferences(),
    };
  }

  // Không thay đổi quyền đồng bộ khi đang ghi hoặc nhận dữ liệu.
  if (isAccountBusy() || syncPromise !== null || isApplyingCloudData) {
    return {
      success: false,

      code: "sync-busy",

      message: getTexts().syncing,

      preferences: getSyncPreferences(),
    };
  }

  if (
    !preferences ||
    typeof preferences !== "object" ||
    Array.isArray(preferences)
  ) {
    return {
      success: false,

      code: "invalid-preference",

      preferences: getSyncPreferences(),
    };
  }

  const previousPreferences = getSyncPreferences();

  const nextPreferences = normalizeSyncPreferences({
    ...previousPreferences,
    ...preferences,
  });

  const changed = Object.keys(nextPreferences).some(
    (key) => previousPreferences[key] !== nextPreferences[key],
  );

  if (!changed) {
    return {
      success: true,

      changed: false,

      preferences: getSyncPreferences(),
    };
  }

  // Lưu tùy chọn mới trước khi vô hiệu hóa các yêu cầu cũ.
  syncPreferences = nextPreferences;

  const persisted = persistSyncPreferences();

  if (!persisted) {
    // Khôi phục tùy chọn trước đó nếu không thể lưu trên thiết bị.
    syncPreferences = previousPreferences;

    dispatchSyncChange("preferences");

    return {
      success: false,

      changed: false,

      persisted: false,

      code: "storage-error",

      preferences: getSyncPreferences(),
    };
  }

  invalidateSyncOperations();

  const enabled = isSyncEnabled();

  const online = isOnline();

  updateSyncState(
    {
      status: !enabled ? "disabled" : online ? "ready" : "offline",

      pending: false,

      errorCode: null,

      message: !enabled
        ? getTexts().syncDisabled
        : online
          ? ""
          : getTexts().offline,
    },
    "preferences",
  );

  // Bật tùy chọn đồng bộ không có nghĩa là tự động gửi dữ liệu lên Firebase.
  return {
    success: true,

    changed: true,

    persisted: true,

    preferences: getSyncPreferences(),
  };
}

// 100. BẬT HOẶC TẮT MỘT TÙY CHỌN
export function setSyncPreference(key, enabled) {
  if (!Object.hasOwn(SYNC_FIELDS, key) || typeof enabled !== "boolean") {
    return {
      success: false,

      code: "invalid-preference",

      preferences: getSyncPreferences(),
    };
  }

  return setSyncPreferences({
    [key]: enabled,
  });
}

// 101. TẮT TOÀN BỘ ĐỒNG BỘ
export function disableAccountSync() {
  return setSyncPreferences(createDefaultSyncPreferences());
}

// 102. ĐỌC DỮ LIỆU FIRESTORE
export async function readCloudProfile() {
  const validation = validateSyncAccess();

  if (!validation.valid) {
    return createSyncResult(false, validation);
  }

  const session = captureSyncSession();

  try {
    const reference = await getUserDocumentReference(session.uid);

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    if (!reference) {
      return createSyncResult(false, {
        code: "unauthenticated",
      });
    }

    const snapshot = await firestoreModule.getDoc(reference);

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    // Không sử dụng dữ liệu cache để xác nhận phiên bản trên máy chủ.
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
      return createSyncResult(false, {
        code: "unavailable",

        message: getTexts().networkError,
      });
    }

    // Tài khoản chưa có dữ liệu đồng bộ.
    if (!snapshot.exists()) {
      return {
        ...createSyncResult(true, {
          data: {},
        }),

        exists: false,

        revision: 0,

        fieldRevisions: {},

        updatedAt: null,
      };
    }

    const rawData = snapshot.data();

    if (rawData.version !== PROFILE_VERSION) {
      return createSyncResult(false, {
        code: "unsupported-version",
      });
    }

    // Kiểm tra phiên bản dữ liệu.
    if (!Number.isSafeInteger(rawData.revision) || rawData.revision < 0) {
      return createSyncResult(false, {
        code: "unsupported-version",
      });
    }

    const preferences = getSyncPreferences();

    const normalizedData = normalizeSyncData(rawData, preferences);

    // Phân biệt dữ liệu chưa tồn tại với dữ liệu tồn tại nhưng không hợp lệ.
    for (const [key, field] of Object.entries(SYNC_FIELDS)) {
      if (
        preferences[key] &&
        Object.hasOwn(rawData, field) &&
        !Object.hasOwn(normalizedData, field)
      ) {
        return createSyncResult(false, {
          code: "unsupported-version",

          message:
            getCurrentLanguage() === "vi"
              ? "Dữ liệu tài khoản không tương thích với phiên bản hiện tại."
              : "Account data is incompatible with the current version.",
        });
      }
    }

    const fieldRevisions = {};

    for (const field of Object.values(SYNC_FIELDS)) {
      const revision = rawData.fieldRevisions?.[field];

      if (
        Number.isSafeInteger(revision) &&
        revision >= 0 &&
        revision <= rawData.revision
      ) {
        fieldRevisions[field] = revision;
      }
    }

    return {
      ...createSyncResult(true, {
        data: normalizedData,
      }),

      exists: true,

      revision: rawData.revision,

      fieldRevisions,

      updatedAt: rawData.updatedAt?.toMillis?.() || null,
    };
  } catch (error) {
    return createSyncResult(false, {
      code: getErrorCode(error),

      message: getFirebaseErrorMessage(error),
    });
  }
}

// 103. SO SÁNH DỮ LIỆU
function areSyncValuesEqual(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

// 104. KIỂM TRA XUNG ĐỘT DỮ LIỆU
export async function inspectSyncConflict() {
  const validation = validateSyncAccess();

  if (!validation.valid) {
    return createSyncResult(false, validation);
  }

  if (syncPromise !== null || isApplyingCloudData) {
    return createSyncResult(false, {
      code: "sync-busy",

      message: getTexts().syncing,
    });
  }

  const session = captureSyncSession();

  const cloud = await readCloudProfile();

  if (!cloud.success) {
    return createSyncResult(false, {
      code: cloud.code,

      message: cloud.message,
    });
  }

  if (!isCurrentSyncSession(session)) {
    return createSyncResult(false, {
      code: "session-changed",
    });
  }

  const local = collectLocalSyncData();

  if (!hasSyncData(local)) {
    return createSyncResult(false, {
      code: "empty-data",
    });
  }

  const cloudData = cloud.data || {};

  const conflicts = [];

  const fields = new Set([...Object.keys(local), ...Object.keys(cloudData)]);

  for (const field of fields) {
    if (!areSyncValuesEqual(local[field], cloudData[field])) {
      conflicts.push(field);
    }
  }

  return {
    success: true,

    exists: cloud.exists,

    hasConflict: conflicts.length > 0,

    conflicts,

    revision: cloud.revision,

    fieldRevisions: cloud.fieldRevisions,

    local,

    cloud: cloudData,
  };
}

// 105. GHI DỮ LIỆU FIRESTORE
async function writeCloudProfile(data, options = {}) {
  const validation = validateSyncAccess();

  if (!validation.valid) {
    return createSyncResult(false, validation);
  }

  const preferences = getSyncPreferences();

  const payload = normalizeSyncData(data, preferences);

  if (!hasSyncData(payload)) {
    return createSyncResult(false, {
      code: "empty-data",
    });
  }

  // Phải có đầy đủ dữ liệu thuộc các nhóm được phép đồng bộ.
  for (const [key, field] of Object.entries(SYNC_FIELDS)) {
    if (preferences[key] && !Object.hasOwn(payload, field)) {
      return createSyncResult(false, {
        code: "empty-data",
      });
    }
  }

  // Chỉ ghi dữ liệu khi có phiên bản đã được người dùng xác nhận.
  if (
    !Number.isSafeInteger(options.expectedRevision) ||
    options.expectedRevision < 0
  ) {
    return createSyncResult(false, {
      code: "confirmation-required",
    });
  }

  const session = captureSyncSession();

  try {
    const reference = await getUserDocumentReference(session.uid);

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    if (!reference) {
      return createSyncResult(false, {
        code: "unauthenticated",
      });
    }

    const result = await firestoreModule.runTransaction(
      database,

      async (transaction) => {
        // Kiểm tra phiên trước khi đọc.
        if (!isCurrentSyncSession(session)) {
          throw Object.assign(new Error("Session changed"), {
            code: "session-changed",
          });
        }

        const snapshot = await transaction.get(reference);

        const existingData = snapshot.exists() ? snapshot.data() : {};

        // Không ghi đè dữ liệu thuộc phiên bản không được hỗ trợ.
        if (snapshot.exists() && existingData.version !== PROFILE_VERSION) {
          throw Object.assign(new Error("Unsupported profile version"), {
            code: "unsupported-version",
          });
        }

        if (
          snapshot.exists() &&
          (!Number.isSafeInteger(existingData.revision) ||
            existingData.revision < 0)
        ) {
          throw Object.assign(new Error("Invalid profile revision"), {
            code: "unsupported-version",
          });
        }

        const currentRevision = snapshot.exists() ? existingData.revision : 0;

        // Dữ liệu đã thay đổi sau khi người dùng kiểm tra và xác nhận.
        if (options.expectedRevision !== currentRevision) {
          throw Object.assign(new Error("Cloud data has changed"), {
            code: "sync-conflict",
          });
        }

        // Kiểm tra dữ liệu hiện có trước khi ghi đè các nhóm đã chọn.
        const normalizedExistingData = normalizeSyncData(
          existingData,
          preferences,
        );

        for (const [key, field] of Object.entries(SYNC_FIELDS)) {
          if (
            preferences[key] &&
            Object.hasOwn(existingData, field) &&
            !Object.hasOwn(normalizedExistingData, field)
          ) {
            throw Object.assign(new Error("Incompatible cloud data"), {
              code: "unsupported-version",
            });
          }
        }

        const nextRevision = currentRevision + 1;

        if (!Number.isSafeInteger(nextRevision)) {
          throw Object.assign(new Error("Invalid next revision"), {
            code: "unsupported-version",
          });
        }

        const fieldRevisions = {};

        // Giữ phiên bản của những nhóm dữ liệu không được chọn đồng bộ.
        for (const field of Object.values(SYNC_FIELDS)) {
          const revision = existingData.fieldRevisions?.[field];

          if (
            Number.isSafeInteger(revision) &&
            revision >= 0 &&
            revision <= currentRevision
          ) {
            fieldRevisions[field] = revision;
          }
        }

        // Cập nhật phiên bản của những nhóm dữ liệu chuẩn bị được ghi.
        for (const field of Object.keys(payload)) {
          fieldRevisions[field] = nextRevision;
        }

        // Kiểm tra lại phiên sau khi đọc và ngay trước khi ghi dữ liệu.
        if (!isCurrentSyncSession(session)) {
          throw Object.assign(new Error("Session changed"), {
            code: "session-changed",
          });
        }

        const documentData = {
          version: PROFILE_VERSION,

          ...payload,

          revision: nextRevision,

          fieldRevisions,

          updatedAt: firestoreModule.serverTimestamp(),
        };

        // Chỉ cập nhật các nhóm được chọn. Không ghi đè những nhóm còn lại.
        if (snapshot.exists()) {
          transaction.update(reference, documentData);
        } else {
          transaction.set(reference, documentData);
        }

        return {
          revision: nextRevision,

          fieldRevisions,
        };
      },
    );

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    return {
      ...createSyncResult(true, {
        data: payload,

        message: getTexts().synced,
      }),

      ...result,
    };
  } catch (error) {
    const code = getErrorCode(error);

    let message = getFirebaseErrorMessage(error);

    if (code === "sync-conflict") {
      message =
        getCurrentLanguage() === "vi"
          ? "Dữ liệu tài khoản đã thay đổi. Bạn hãy kiểm tra lại."
          : "Cloud data has changed. Please review it again.";
    }

    if (code === "unsupported-version") {
      message =
        getCurrentLanguage() === "vi"
          ? "Dữ liệu tài khoản không tương thích. Không thực hiện ghi đè."
          : "Account data is incompatible. No overwrite was performed.";
    }

    if (code === "session-changed") {
      message =
        getCurrentLanguage() === "vi"
          ? "Phiên tài khoản đã thay đổi."
          : "The account session has changed.";
    }

    return createSyncResult(false, {
      code,

      message,
    });
  }
}

// 106. ÁP DỤNG DỮ LIỆU TÀI KHOẢN
async function applyCloudProfile(data) {
  if (!syncDataConsumer || !hasValidAccountSession() || isApplyingCloudData) {
    return false;
  }

  const preferences = getSyncPreferences();

  const payload = normalizeSyncData(data, preferences);

  if (!hasSyncData(payload)) {
    return false;
  }

  // Không áp dụng một phần dữ liệu nếu nhóm đã chọn chứa dữ liệu lỗi.
  for (const [key, field] of Object.entries(SYNC_FIELDS)) {
    if (
      preferences[key] &&
      Object.hasOwn(data, field) &&
      !Object.hasOwn(payload, field)
    ) {
      return false;
    }
  }

  const session = captureSyncSession();

  if (!isCurrentSyncSession(session)) {
    return false;
  }

  isApplyingCloudData = true;

  try {
    // Chuyển dữ liệu cho main.js xử lý.
    const result = await syncDataConsumer(
      payload,

      {
        source: "account",

        uid: session.uid,

        isCurrentSession: () => isCurrentSyncSession(session),
      },
    );

    // Chỉ báo thành công khi main.js đã xác nhận áp dụng dữ liệu.
    return result === true && isCurrentSyncSession(session);
  } catch (error) {
    console.warn(
      "PochiMap - Không thể áp dụng dữ liệu tài khoản:",
      getErrorCode(error),
    );

    return false;
  } finally {
    isApplyingCloudData = false;
  }
}

// 107. LƯU DỮ LIỆU LÊN TÀI KHOẢN
export async function uploadAccountData(options = {}) {
  if (options.confirmed !== true) {
    return createSyncResult(false, {
      code: "confirmation-required",
    });
  }

  if (isAccountSyncBusy()) {
    return createSyncResult(false, {
      code: "sync-busy",
    });
  }

  const validation = validateSyncAccess();

  if (!validation.valid) {
    return createSyncResult(false, validation);
  }

  const session = captureSyncSession();

  const data = collectLocalSyncData();

  if (!hasSyncData(data)) {
    return createSyncResult(false, {
      code: "empty-data",
    });
  }

  const operation = Promise.resolve().then(() =>
    writeCloudProfile(data, {
      expectedRevision: options.expectedRevision,
    }),
  );

  // Khóa thao tác trước khi phát sự kiện cập nhật trạng thái đồng bộ.
  syncPromise = operation;

  updateSyncState(
    {
      status: "syncing",
      errorCode: null,
      message: getTexts().syncing,
    },
    "upload",
  );

  try {
    const result = await operation;

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    if (result.success) {
      const latestData = collectLocalSyncData();

      // Kiểm tra dữ liệu cục bộ có thay đổi trong lúc tải lên Firebase hay không.
      const localChanged = !areSyncValuesEqual(data, latestData);

      cancelPendingSync();

      if (localChanged) {
        pendingSyncData = {
          changed: true,
        };
      }

      updateSyncState(
        {
          status: localChanged ? "pending" : "synced",

          lastSyncedAt: Date.now(),

          pending: localChanged,

          errorCode: null,

          message: localChanged ? getTexts().syncPending : getTexts().synced,
        },
        "upload",
      );
    } else {
      updateSyncState(
        {
          status: "error",

          errorCode: result.code,

          message: result.message || getTexts().syncError,
        },
        "upload",
      );
    }

    return result;
  } catch (error) {
    const code = getErrorCode(error);

    const message = getFirebaseErrorMessage(error);

    if (isCurrentSyncSession(session)) {
      updateSyncState(
        {
          status: "error",
          errorCode: code,
          message,
        },
        "upload",
      );
    }

    return createSyncResult(false, {
      code,
      message,
    });
  } finally {
    if (syncPromise === operation) {
      syncPromise = null;

      // Cập nhật lại giao diện sau khi giải phóng khóa đồng bộ.
      dispatchSyncChange("upload-finished");
    }
  }
}

// 108. KHÔI PHỤC DỮ LIỆU TÀI KHOẢN
export async function downloadAccountData(options = {}) {
  if (options.confirmed !== true) {
    return createSyncResult(false, {
      code: "confirmation-required",
    });
  }

  if (isAccountSyncBusy()) {
    return createSyncResult(false, {
      code: "sync-busy",
    });
  }

  const validation = validateSyncAccess();

  if (!validation.valid) {
    return createSyncResult(false, validation);
  }

  if (
    !Number.isSafeInteger(options.expectedRevision) ||
    options.expectedRevision < 0
  ) {
    return createSyncResult(false, {
      code: "confirmation-required",
    });
  }

  const session = captureSyncSession();

  const localBeforeDownload = collectLocalSyncData();

  if (!hasSyncData(localBeforeDownload)) {
    return createSyncResult(false, {
      code: "empty-data",
    });
  }

  const operation = Promise.resolve().then(async () => {
    const cloud = await readCloudProfile();

    if (!cloud.success) {
      return cloud;
    }

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    // Kiểm tra phiên bản dữ liệu đã được người dùng xác nhận.
    if (cloud.revision !== options.expectedRevision) {
      return createSyncResult(false, {
        code: "sync-conflict",
      });
    }

    if (!cloud.exists || !hasSyncData(cloud.data)) {
      return createSyncResult(false, {
        code: "empty-cloud-data",
      });
    }

    // Không ghi đè nếu người dùng vừa thay đổi dữ liệu trên thiết bị.
    const latestLocalData = collectLocalSyncData();

    if (!areSyncValuesEqual(localBeforeDownload, latestLocalData)) {
      return createSyncResult(false, {
        code: "sync-conflict",
      });
    }

    // Không tự động xóa các nhóm dữ liệu chưa tồn tại trên Firebase.
    const applied = await applyCloudProfile(cloud.data);

    if (!applied) {
      return createSyncResult(false, {
        code: "apply-failed",
      });
    }

    return cloud;
  });

  syncPromise = operation;

  updateSyncState(
    {
      status: "syncing",

      errorCode: null,

      message: getTexts().syncing,
    },
    "download",
  );

  try {
    const result = await operation;

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    if (result.success) {
      cancelPendingSync();

      const latestData = collectLocalSyncData();

      // Kiểm tra các nhóm dữ liệu cục bộ còn khác với dữ liệu Firebase.
      const localChanged =
        !hasSyncData(latestData) ||
        !areSyncValuesEqual(latestData, result.data);

      if (localChanged) {
        pendingSyncData = {
          changed: true,
        };
      }

      updateSyncState(
        {
          status: localChanged ? "pending" : "synced",

          lastSyncedAt: Date.now(),

          pending: localChanged,

          errorCode: null,

          message: localChanged ? getTexts().syncPending : getTexts().synced,
        },
        "download",
      );
    } else {
      updateSyncState(
        {
          status: "error",

          errorCode: result.code,

          message: result.message || getTexts().syncError,
        },
        "download",
      );
    }

    return result;
  } catch (error) {
    const code = getErrorCode(error);

    const message = getFirebaseErrorMessage(error);

    if (isCurrentSyncSession(session)) {
      updateSyncState(
        {
          status: "error",
          errorCode: code,
          message,
        },
        "download",
      );
    }

    return createSyncResult(false, {
      code,
      message,
    });
  } finally {
    if (syncPromise === operation) {
      syncPromise = null;

      dispatchSyncChange("download-finished");
    }
  }
}

// 109. ĐÁNH DẤU DỮ LIỆU THAY ĐỔI
export function scheduleAccountSync() {
  if (
    !hasValidAccountSession() ||
    !isSyncEnabled() ||
    isApplyingCloudData ||
    isAccountBusy()
  ) {
    return false;
  }

  if (syncTimer !== null) {
    clearTimeout(syncTimer);

    syncTimer = null;
  }

  const session = captureSyncSession();

  // Đánh dấu ngay khi dữ liệu thay đổi để không mất trạng thái khi mất mạng.
  pendingSyncData = {
    changed: true,
  };

  syncState.pending = true;

  // Chỉ đánh dấu dữ liệu đang chờ. Không tự động ghi dữ liệu lên Firebase.
  syncTimer = setTimeout(() => {
    syncTimer = null;

    if (!isCurrentSyncSession(session)) {
      return;
    }

    // Không thay đổi trạng thái syncing khi yêu cầu đồng bộ đang thực hiện.
    if (isAccountSyncBusy()) {
      dispatchSyncChange("local-change");

      return;
    }

    const online = isOnline();

    updateSyncState(
      {
        status: online ? "pending" : "offline",

        pending: true,

        message: online ? getTexts().syncPending : getTexts().offline,
      },
      "local-change",
    );
  }, SYNC_DELAY);

  return true;
}

// 110. XÓA DỮ LIỆU TRÊN FIRESTORE
export async function deleteAccountCloudData(options = {}) {
  if (options.confirmed !== true) {
    return createSyncResult(false, {
      code: "confirmation-required",
    });
  }

  const validation = validateSyncAccess({
    requireConsent: false,
  });

  if (!validation.valid) {
    return createSyncResult(false, validation);
  }

  if (isAccountSyncBusy()) {
    return createSyncResult(false, {
      code: "sync-busy",
    });
  }

  const session = captureSyncSession();

  const operation = Promise.resolve().then(async () => {
    const reference = await getUserDocumentReference(session.uid);

    if (!isCurrentSyncSession(session)) {
      throw Object.assign(new Error("Session changed"), {
        code: "session-changed",
      });
    }

    if (!reference) {
      throw Object.assign(new Error("Unauthenticated"), {
        code: "unauthenticated",
      });
    }

    await firestoreModule.deleteDoc(reference);
  });

  syncPromise = operation;

  updateSyncState(
    {
      status: "syncing",

      errorCode: null,

      message: getTexts().syncing,
    },
    "delete",
  );

  try {
    await operation;

    if (!isCurrentSyncSession(session)) {
      return createSyncResult(false, {
        code: "session-changed",
      });
    }

    // Chỉ hủy dữ liệu đang chờ sau khi xóa Firebase thành công.
    invalidateSyncOperations();

    // Tắt toàn bộ quyền đồng bộ để tránh tải lại dữ liệu vừa xóa.
    syncPreferences = createDefaultSyncPreferences();

    const persisted = persistSyncPreferences();

    resetSyncState();

    updateSyncState(
      {
        status: "disabled",

        pending: false,

        errorCode: persisted ? null : "storage-error",

        message: getTexts().deleteCloudSuccess,
      },
      "delete",
    );

    // Không xóa dữ liệu trên thiết bị.
    // Không xóa tài khoản Google.
    // Không đăng xuất người dùng.
    return {
      ...createSyncResult(true, {
        message: getTexts().deleteCloudSuccess,
      }),

      preferencesPersisted: Boolean(persisted),
    };
  } catch (error) {
    const code = getErrorCode(error);

    const message = getFirebaseErrorMessage(error);

    if (isCurrentSyncSession(session)) {
      updateSyncState(
        {
          status: "error",

          errorCode: code,

          message,
        },
        "delete",
      );
    }

    return createSyncResult(false, {
      code,
      message,
    });
  } finally {
    if (syncPromise === operation) {
      syncPromise = null;

      dispatchSyncChange("delete-finished");
    }
  }
}

// 111. KIỂM TRA ĐANG ĐỒNG BỘ
export function isAccountSyncBusy() {
  return syncPromise !== null || isApplyingCloudData;
}

// 112. KIỂM TRA DỮ LIỆU CHỜ
export function hasPendingAccountSync() {
  return syncState.pending || syncTimer !== null || pendingSyncData !== null;
}

// 113. HỦY ĐỒNG BỘ ĐANG CHỜ
export function discardPendingAccountSync() {
  if (isAccountSyncBusy() || isAccountBusy()) {
    return false;
  }

  cancelPendingSync();

  const enabled = isSyncEnabled();

  const online = isOnline();

  updateSyncState(
    {
      status: !enabled ? "disabled" : online ? "ready" : "offline",

      pending: false,

      errorCode: null,

      message: !enabled
        ? getTexts().syncDisabled
        : online
          ? ""
          : getTexts().offline,
    },
    "discard",
  );

  return true;
}

// 114. LẤY THỐNG KÊ ĐỒNG BỘ
export function getAccountSyncStats() {
  return {
    enabled: isSyncEnabled(),

    busy: isAccountSyncBusy(),

    pending: hasPendingAccountSync(),

    applyingCloudData: isApplyingCloudData,

    hasDataProvider: syncDataProvider !== null,

    hasDataConsumer: syncDataConsumer !== null,

    preferences: getSyncPreferences(),

    status: syncState.status,

    lastSyncedAt: syncState.lastSyncedAt,

    online: isOnline(),

    historyLimit: MAX_HISTORY_ITEMS,
  };
}

// 115. NỘI DUNG GIAO DIỆN BỔ SUNG
const accountInterfaceTexts = {
  vi: {
    upload: "Lưu lên tài khoản",

    download: "Khôi phục từ tài khoản",

    switchAccount: "Đổi tài khoản",

    checking: "Đang kiểm tra dữ liệu...",

    uploadConfirm:
      "Bạn có muốn lưu dữ liệu trên thiết bị này lên tài khoản Google hiện tại không?",

    downloadConfirm:
      "Bạn có muốn khôi phục dữ liệu từ tài khoản không? Dữ liệu tương ứng trên thiết bị có thể bị thay thế.",

    conflict: "Dữ liệu trên thiết bị và tài khoản đang khác nhau.",

    deleteConfirm:
      "Bạn có chắc muốn xóa toàn bộ dữ liệu PochiMap đã đồng bộ trên tài khoản không? Dữ liệu trên thiết bị vẫn được giữ lại.",

    logoutConfirm: "Bạn có dữ liệu chưa đồng bộ. Bạn vẫn muốn đăng xuất chứ?",

    switchConfirm: "Bạn có muốn đăng xuất để chuyển sang tài khoản khác không?",

    syncBusy: "Pochi đang xử lý dữ liệu. Bạn hãy đợi một chút nhé!",

    emptyData: "Không có dữ liệu phù hợp để đồng bộ.",

    emptyCloudData: "Tài khoản chưa có dữ liệu phù hợp để khôi phục.",

    applyFailed:
      "Không thể áp dụng dữ liệu tài khoản. Hãy lưu hoặc hủy các chỉnh sửa hiện tại rồi thử lại.",

    syncConflict:
      "Dữ liệu đã thay đổi. Bạn hãy kiểm tra lại trước khi đồng bộ.",

    unsupportedVersion: "Phiên bản dữ liệu tài khoản chưa được hỗ trợ.",

    sessionChanged: "Phiên tài khoản đã thay đổi.",

    storageError: "Không thể lưu tùy chọn trên thiết bị.",

    confirmationRequired: "Bạn cần xác nhận trước khi thực hiện thao tác này.",

    invalidPreference: "Tùy chọn đồng bộ không hợp lệ.",

    lastSynced: "Đồng bộ lần cuối",

    neverSynced: "Chưa đồng bộ trong phiên này",

    close: "Đóng",

    appearance: "Giao diện và ngôn ngữ",

    homeProfile: "Địa chỉ nhà và trường",

    searchHistory: "Lịch sử tìm kiếm",

    selectedData: "Nhóm dữ liệu được chọn",

    localDataWarning:
      "Hãy chắc chắn dữ liệu trên thiết bị này thuộc về bạn trước khi lưu lên tài khoản.",

    localDataNotice: "Đăng xuất không xóa dữ liệu đang lưu trên thiết bị này.",
  },

  en: {
    upload: "Save to account",

    download: "Restore from account",

    switchAccount: "Switch account",

    checking: "Checking data...",

    uploadConfirm:
      "Do you want to save data from this device to your current Google account?",

    downloadConfirm:
      "Do you want to restore account data? Corresponding data on this device may be replaced.",

    conflict: "Device data and account data are different.",

    deleteConfirm:
      "Delete all synchronized PochiMap data from your account? Local data will be retained.",

    logoutConfirm:
      "You have unsynchronized changes. Do you still want to sign out?",

    switchConfirm: "Do you want to sign out and switch to another account?",

    syncBusy: "Pochi is processing your data. Please wait a moment!",

    emptyData: "There is no suitable data to synchronize.",

    emptyCloudData: "There is no suitable account data to restore.",

    applyFailed:
      "Unable to apply account data. Save or cancel your current changes and try again.",

    syncConflict: "Data has changed. Please review it before synchronizing.",

    unsupportedVersion: "This account data version is not supported.",

    sessionChanged: "The account session has changed.",

    storageError: "Unable to save preferences on this device.",

    confirmationRequired: "Please confirm before performing this action.",

    invalidPreference: "Invalid synchronization preference.",

    lastSynced: "Last synchronized",

    neverSynced: "Not synchronized in this session",

    close: "Close",

    appearance: "Appearance and language",

    homeProfile: "Home and school addresses",

    searchHistory: "Search history",

    selectedData: "Selected data groups",

    localDataWarning:
      "Make sure the data on this device belongs to you before saving it to your account.",

    localDataNotice: "Signing out does not delete data stored on this device.",
  },
};

// 116. TRẠNG THÁI GIAO DIỆN
let isAccountInterfaceInitialized = false;

let isAccountPanelOpen = false;

let isCheckingSyncConflict = false;

let accountInterfaceMessage = "";

let accountInterfaceMessageType = "info";

let unsubscribeAccountInterface = null;

let unsubscribeSyncInterface = null;

let unsubscribeErrorInterface = null;

// 117. LẤY NỘI DUNG GIAO DIỆN
function getInterfaceTexts(language = getCurrentLanguage()) {
  return accountInterfaceTexts[language === "en" ? "en" : "vi"];
}

// 118. TÌM PHẦN TỬ HTML
function findAccountElement(...selectors) {
  for (const selector of selectors) {
    const element = document.querySelector(selector);

    if (element) {
      return element;
    }
  }

  return null;
}

// 119. KẾT NỐI GIAO DIỆN TÀI KHOẢN
function collectAccountElements() {
  return {
    panel: findAccountElement(
      "#account-panel",
      "#account-menu",
      "[data-account-panel]",
    ),

    toggleButton: findAccountElement(
      "#account-button",
      "#account-toggle-button",
      "[data-account-toggle]",
    ),

    closeButton: findAccountElement(
      "#close-account-panel",
      "#close-account-button",
    ),

    loginButton: findAccountElement(
      "#google-login-button",
      "#login-google-button",
      "#google-sign-in-button",
      "#login-button",
    ),

    logoutButton: findAccountElement(
      "#logout-button",
      "#account-logout-button",
    ),

    switchButton: findAccountElement("#switch-account-button"),

    guestSection: findAccountElement(
      "#account-guest",
      "#guest-account",
      "[data-account-guest]",
    ),

    userSection: findAccountElement(
      "#account-user",
      "#signed-in-account",
      "[data-account-user]",
    ),

    name: findAccountElement("#account-name", "#account-user-name"),

    email: findAccountElement("#account-email", "#account-user-email"),

    avatar: findAccountElement(
      "#account-avatar",
      "#account-photo",
      "img[data-account-avatar]",
    ),

    initials: findAccountElement(
      "#account-initials",
      "#account-avatar-fallback",
    ),

    status: findAccountElement("#account-status", "#account-message"),

    syncSection: findAccountElement(
      "#account-sync-section",
      "#sync-preferences",
    ),

    syncAppearance: findAccountElement(
      "#sync-appearance",
      "[data-sync-preference='appearance']",
    ),

    syncLocations: findAccountElement(
      "#sync-locations",
      "[data-sync-preference='locations']",
    ),

    syncHistory: findAccountElement(
      "#sync-history",
      "[data-sync-preference='history']",
    ),

    uploadButton: findAccountElement(
      "#upload-account-data",
      "#sync-upload-button",
    ),

    downloadButton: findAccountElement(
      "#download-account-data",
      "#sync-download-button",
    ),

    deleteButton: findAccountElement(
      "#delete-cloud-data",
      "#delete-account-data",
    ),

    syncStatus: findAccountElement("#sync-status", "#account-sync-status"),

    lastSynced: findAccountElement("#last-synced", "#account-last-synced"),
  };
}

// 120. HIỂN THỊ HOẶC ẨN PHẦN TỬ
function setAccountElementVisible(element, visible) {
  if (!element) {
    return;
  }

  element.hidden = !visible;
}

// 121. CẬP NHẬT NỘI DUNG
function setAccountElementText(element, value) {
  if (!element) {
    return;
  }

  element.textContent = value == null ? "" : String(value);
}

// 122. CẬP NHẬT TRẠNG THÁI NÚT
function setAccountButtonDisabled(button, disabled) {
  if (!button) {
    return;
  }

  const isDisabled = Boolean(disabled);

  if ("disabled" in button) {
    button.disabled = isDisabled;
  }

  button.setAttribute("aria-disabled", String(isDisabled));
}

// 123. CẬP NHẬT NHÃN NÚT
function setAccountButtonLabel(button, text) {
  if (!button) {
    return;
  }

  const label = button.querySelector(
    "[data-button-label], [data-account-button-label]",
  );

  if (label) {
    label.textContent = text;
  } else if (button.children.length === 0) {
    button.textContent = text;
  }

  // Không xóa icon hoặc hình ảnh đang có bên trong nút.
  button.setAttribute("aria-label", text);

  button.title = text;
}

// 124. HIỂN THỊ THÔNG BÁO
function showAccountMessage(message, type = "info") {
  const allowedTypes = ["info", "success", "warning", "error"];

  const messageType = allowedTypes.includes(type) ? type : "info";

  accountInterfaceMessage = typeof message === "string" ? message : "";

  accountInterfaceMessageType = messageType;

  const element = accountElements.status;

  if (!element) {
    return;
  }

  element.textContent = accountInterfaceMessage;

  element.dataset.status = messageType;

  element.hidden = !accountInterfaceMessage;

  element.setAttribute("role", messageType === "error" ? "alert" : "status");

  element.setAttribute("aria-atomic", "true");
}

// 125. XÓA THÔNG BÁO
function clearAccountMessage() {
  showAccountMessage("");
}

// 126. LẤY THÔNG BÁO LỖI ĐỒNG BỘ
function getSyncResultMessage(result) {
  const texts = getInterfaceTexts();

  const commonTexts = getTexts();

  switch (result?.code) {
    case "sync-busy":
    case "account-busy":
      return texts.syncBusy;

    case "empty-data":
      return texts.emptyData;

    case "empty-cloud-data":
      return texts.emptyCloudData;

    case "apply-failed":
      return texts.applyFailed;

    case "sync-conflict":
      return texts.syncConflict;

    case "unsupported-version":
      return texts.unsupportedVersion;

    case "session-changed":
      return texts.sessionChanged;

    case "storage-error":
      return texts.storageError;

    case "confirmation-required":
      return texts.confirmationRequired;

    case "invalid-preference":
      return texts.invalidPreference;

    case "sync-disabled":
      return commonTexts.syncDisabled;

    case "offline":
      return commonTexts.offline;

    case "unauthenticated":
      return commonTexts.loginRequired;

    case "not-configured":
      return commonTexts.notConfigured;

    case "not-ready":
      return commonTexts.unavailable;

    default:
      return result?.message || commonTexts.syncError;
  }
}

// 127. KIỂM TRA GIAO DIỆN ĐANG BẬN
function isAccountInterfaceBusy() {
  return isAccountBusy() || isAccountSyncBusy() || isCheckingSyncConflict;
}

// 128. MỞ BẢNG TÀI KHOẢN
export function openAccountPanel() {
  const panel = accountElements.panel;

  if (!panel) {
    return false;
  }

  isAccountPanelOpen = true;

  panel.hidden = false;

  panel.classList.add("is-open");

  accountElements.toggleButton?.setAttribute("aria-expanded", "true");

  refreshAccountInterface();

  return true;
}

// 129. ĐÓNG BẢNG TÀI KHOẢN
export function closeAccountPanel(options = {}) {
  const panel = accountElements.panel;

  if (!panel) {
    return false;
  }

  isAccountPanelOpen = false;

  panel.hidden = true;

  panel.classList.remove("is-open");

  accountElements.toggleButton?.setAttribute("aria-expanded", "false");

  if (options.restoreFocus === true) {
    accountElements.toggleButton?.focus();
  }

  return true;
}

// 130. CHUYỂN TRẠNG THÁI BẢNG
export function toggleAccountPanel() {
  return isAccountPanelOpen ? closeAccountPanel() : openAccountPanel();
}

// 131. CẬP NHẬT ẢNH ĐẠI DIỆN
function updateAccountAvatar() {
  const avatar = accountElements.avatar;

  const initials = accountElements.initials;

  const photoURL = getAccountPhotoURL();

  setAccountElementText(initials, getAccountInitials());

  if (!(avatar instanceof HTMLImageElement)) {
    setAccountElementVisible(initials, true);

    return;
  }

  // Xóa ảnh tài khoản cũ khi đăng xuất hoặc khi tài khoản không có ảnh.
  if (!isSignedIn() || !photoURL) {
    avatar.hidden = true;

    avatar.removeAttribute("src");

    avatar.alt = "";

    setAccountElementVisible(initials, true);

    return;
  }

  avatar.alt = getAccountDisplayName();

  avatar.referrerPolicy = "no-referrer";

  avatar.decoding = "async";

  if (avatar.getAttribute("src") !== photoURL) {
    // Ẩn ảnh cũ trước khi tải ảnh mới.
    avatar.hidden = true;

    setAccountElementVisible(initials, true);

    avatar.src = photoURL;
  }

  const imageReady = avatar.complete && avatar.naturalWidth > 0;

  avatar.hidden = !imageReady;

  setAccountElementVisible(initials, !imageReady);
}

// 132. XỬ LÝ ẢNH ĐẠI DIỆN TẢI XONG
function handleAccountAvatarLoad() {
  const avatar = accountElements.avatar;

  if (
    !isSignedIn() ||
    !(avatar instanceof HTMLImageElement) ||
    avatar.getAttribute("src") !== getAccountPhotoURL() ||
    avatar.naturalWidth <= 0
  ) {
    return;
  }

  avatar.hidden = false;

  setAccountElementVisible(accountElements.initials, false);
}

// 133. XỬ LÝ LỖI ẢNH ĐẠI DIỆN
function handleAccountAvatarError() {
  setAccountElementVisible(accountElements.avatar, false);

  setAccountElementText(accountElements.initials, getAccountInitials());

  setAccountElementVisible(accountElements.initials, true);
}

// 134. HIỂN THỊ THÔNG TIN TÀI KHOẢN
function updateAccountInformationDisplay() {
  const signedIn = isSignedIn();

  setAccountElementVisible(accountElements.guestSection, !signedIn);

  setAccountElementVisible(accountElements.userSection, signedIn);

  setAccountElementVisible(accountElements.syncSection, signedIn);

  setAccountElementText(accountElements.name, getAccountDisplayName());

  setAccountElementText(accountElements.email, getAccountEmail());

  setAccountElementVisible(
    accountElements.email,
    signedIn && Boolean(getAccountEmail()),
  );

  setAccountElementVisible(accountElements.loginButton, !signedIn);

  setAccountElementVisible(accountElements.logoutButton, signedIn);

  setAccountElementVisible(accountElements.switchButton, signedIn);

  updateAccountAvatar();
}

// 135. LẤY Ô TÙY CHỌN ĐỒNG BỘ
function getSyncPreferenceInput(key) {
  switch (key) {
    case "appearance":
      return accountElements.syncAppearance;

    case "locations":
      return accountElements.syncLocations;

    case "history":
      return accountElements.syncHistory;

    default:
      return null;
  }
}

// 136. CẬP NHẬT TÙY CHỌN ĐỒNG BỘ
function updateSyncPreferenceControls() {
  const preferences = getSyncPreferences();

  const disabled = !hasValidAccountSession() || isAccountInterfaceBusy();

  for (const key of Object.keys(SYNC_FIELDS)) {
    const input = getSyncPreferenceInput(key);

    if (!input) {
      continue;
    }

    const checked = preferences[key] === true;

    if (input instanceof HTMLInputElement) {
      input.checked = checked;

      input.disabled = disabled;
    }

    input.setAttribute("aria-checked", String(checked));

    input.setAttribute("aria-disabled", String(disabled));
  }
}

// 137. CẬP NHẬT NÚT TÀI KHOẢN
function updateAccountActionControls() {
  const busy = isAccountInterfaceBusy();

  const ready = hasValidAccountSession();

  const signedIn = isSignedIn();

  const online = isOnline();

  // Nút đăng nhập.
  setAccountButtonDisabled(
    accountElements.loginButton,

    busy || signedIn || !isFirebaseReady() || !isAuthReady || !online,
  );

  // Nút đăng xuất.
  setAccountButtonDisabled(
    accountElements.logoutButton,

    busy || !signedIn,
  );

  // Nút chuyển tài khoản.
  setAccountButtonDisabled(
    accountElements.switchButton,

    busy || !signedIn,
  );

  // Các nút đồng bộ dữ liệu.
  const syncDisabled = busy || !ready || !isSyncEnabled() || !online;

  setAccountButtonDisabled(
    accountElements.uploadButton,
    syncDisabled || !syncDataProvider,
  );

  setAccountButtonDisabled(
    accountElements.downloadButton,
    syncDisabled || !syncDataProvider || !syncDataConsumer,
  );

  // Cho phép xóa dữ liệu Firebase kể cả khi đã tắt quyền đồng bộ.
  setAccountButtonDisabled(
    accountElements.deleteButton,

    busy || !ready || !online,
  );
}

// 138. ĐỊNH DẠNG THỜI GIAN ĐỒNG BỘ
function formatLastSyncedTime(timestamp, language = getCurrentLanguage()) {
  const texts = getInterfaceTexts(language);

  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return texts.neverSynced;
  }

  try {
    return new Intl.DateTimeFormat(
      language === "en" ? "en-GB" : "vi-VN",

      {
        dateStyle: "short",

        timeStyle: "short",
      },
    ).format(new Date(timestamp));
  } catch {
    return texts.neverSynced;
  }
}

// 139. HIỂN THỊ TRẠNG THÁI ĐỒNG BỘ
function updateSyncStatusDisplay() {
  const element = accountElements.syncStatus;

  const texts = getInterfaceTexts();

  if (element) {
    let message = syncState.message;

    let status = syncState.status;

    if (isCheckingSyncConflict) {
      message = texts.checking;

      status = "checking";
    } else if (isAccountSyncBusy()) {
      message = getTexts().syncing;

      status = "syncing";
    }

    element.textContent = message;

    element.dataset.status = status;

    element.setAttribute("aria-live", "polite");

    element.hidden = !message;
  }

  const lastSynced = accountElements.lastSynced;

  if (lastSynced) {
    lastSynced.textContent = syncState.lastSyncedAt
      ? `${texts.lastSynced}: ${formatLastSyncedTime(syncState.lastSyncedAt)}`
      : texts.neverSynced;

    lastSynced.hidden = !isSignedIn();
  }
}

// 140. CẬP NHẬT TOÀN BỘ GIAO DIỆN
export function refreshAccountInterface() {
  if (!isAccountInterfaceInitialized) {
    return false;
  }

  updateAccountInformationDisplay();

  updateSyncPreferenceControls();

  updateAccountActionControls();

  updateSyncStatusDisplay();

  const panel = accountElements.panel;

  if (panel) {
    panel.dataset.accountStatus = accountState.status;

    panel.setAttribute("aria-busy", String(isAccountInterfaceBusy()));
  }

  return true;
}

// 141. XỬ LÝ ĐĂNG NHẬP
async function handleAccountLoginClick(event) {
  event.preventDefault();

  if (isAccountInterfaceBusy()) {
    return;
  }

  clearAccountMessage();

  try {
    const result = await loginWithGoogle();

    const message = result.message || getSyncResultMessage(result);

    const type = result.success
      ? "success"
      : result.cancelled
        ? "info"
        : "error";

    showAccountMessage(message, type);
  } catch (error) {
    showAccountMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    refreshAccountInterface();
  }
}

// 142. KIỂM TRA TRƯỚC KHI ĐĂNG XUẤT
function confirmAccountLogout() {
  if (isAccountInterfaceBusy()) {
    showAccountMessage(getInterfaceTexts().syncBusy, "warning");

    return false;
  }

  if (!isSignedIn()) {
    return false;
  }

  // Cảnh báo khi có thay đổi chưa được lưu lên tài khoản.
  if (hasPendingAccountSync()) {
    return window.confirm(getInterfaceTexts().logoutConfirm);
  }

  return true;
}

// 143. XỬ LÝ ĐĂNG XUẤT
async function handleAccountLogoutClick(event) {
  event.preventDefault();

  if (!confirmAccountLogout()) {
    return;
  }

  clearAccountMessage();

  try {
    const result = await logoutAccount();

    const message = result.success
      ? [result.message, getInterfaceTexts().localDataNotice]
          .filter(Boolean)
          .join(" ")
      : result.message || getSyncResultMessage(result);

    showAccountMessage(
      message,

      result.success ? "success" : "error",
    );
  } catch (error) {
    showAccountMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    refreshAccountInterface();
  }
}

// 144. XỬ LÝ CHUYỂN TÀI KHOẢN
async function handleAccountSwitchClick(event) {
  event.preventDefault();

  if (isAccountInterfaceBusy()) {
    showAccountMessage(getInterfaceTexts().syncBusy, "warning");

    return;
  }

  if (!isSignedIn()) {
    return;
  }

  const texts = getInterfaceTexts();

  // Gộp thông báo xác nhận chuyển tài khoản và cảnh báo dữ liệu chưa đồng bộ.
  const confirmationMessages = [texts.switchConfirm];

  if (hasPendingAccountSync()) {
    confirmationMessages.push(texts.logoutConfirm);
  }

  confirmationMessages.push(texts.localDataNotice);

  const confirmed = window.confirm(confirmationMessages.join("\n\n"));

  if (!confirmed) {
    return;
  }

  clearAccountMessage();

  try {
    const result = await prepareAccountSwitch();

    showAccountMessage(
      result.message || getSyncResultMessage(result),

      result.success ? "info" : "error",
    );

    refreshAccountInterface();

    // Người dùng chủ động nhấn đăng nhập để chọn tài khoản Google mới.
    if (result.success && result.requiresLogin) {
      accountElements.loginButton?.focus();
    }
  } catch (error) {
    showAccountMessage(getFirebaseErrorMessage(error), "error");
  } finally {
    refreshAccountInterface();
  }
}

// 145. THAY ĐỔI TÙY CHỌN ĐỒNG BỘ
function handleSyncPreferenceChange(key, event) {
  if (isAccountInterfaceBusy()) {
    updateSyncPreferenceControls();

    return;
  }

  if (
    !Object.hasOwn(SYNC_FIELDS, key) ||
    !(event.target instanceof HTMLInputElement)
  ) {
    updateSyncPreferenceControls();

    return;
  }

  const enabled = event.target.checked === true;

  const result = setSyncPreference(key, enabled);

  // Hiển thị đúng nguyên nhân thất bại thay vì luôn yêu cầu đăng nhập.
  if (!result.success) {
    showAccountMessage(
      getSyncResultMessage(result),

      result.code === "storage-error" ? "warning" : "error",
    );
  } else if (result.persisted === false) {
    showAccountMessage(getInterfaceTexts().storageError, "warning");
  } else {
    clearAccountMessage();
  }

  // Đồng bộ lại checkbox với trạng thái thực tế sau khi xử lý.
  refreshAccountInterface();
}

// 146. LẤY TÊN NHÓM DỮ LIỆU
function getSelectedSyncFieldNames(data = null) {
  const texts = getInterfaceTexts();

  return Object.entries(SYNC_FIELDS)
    .filter(([key, field]) => {
      return (
        syncPreferences[key] && (data === null || Object.hasOwn(data, field))
      );
    })
    .map(([, field]) => texts[field]);
}

// 147. KIỂM TRA DỮ LIỆU ĐỒNG BỘ
async function checkAccountSyncData() {
  if (isAccountInterfaceBusy()) {
    return {
      success: false,

      code: "sync-busy",
    };
  }

  isCheckingSyncConflict = true;

  refreshAccountInterface();

  try {
    return await inspectSyncConflict();
  } catch (error) {
    return {
      success: false,

      code: getErrorCode(error),

      message: getFirebaseErrorMessage(error),
    };
  } finally {
    isCheckingSyncConflict = false;

    refreshAccountInterface();
  }
}

// 148. TẠO NỘI DUNG XÁC NHẬN
function createSyncConfirmationMessage(direction, inspection) {
  const texts = getInterfaceTexts();

  const messages = [
    direction === "upload" ? texts.uploadConfirm : texts.downloadConfirm,
  ];

  const email = getAccountEmail();

  if (email) {
    messages.push(`${getTexts().account}: ${email}`);
  }

  // Chỉ hiển thị những nhóm dữ liệu thực sự được tải lên hoặc tải xuống.
  const data = direction === "upload" ? inspection.local : inspection.cloud;

  const selectedFields = getSelectedSyncFieldNames(data);

  if (selectedFields.length > 0) {
    messages.push(
      `${texts.selectedData}:\n` +
        selectedFields.map((name) => `• ${name}`).join("\n"),
    );
  }

  // Cảnh báo khi dữ liệu giữa thiết bị và tài khoản khác nhau.
  if (inspection.exists && inspection.hasConflict) {
    messages.push(texts.conflict);
  }

  if (direction === "upload") {
    messages.push(texts.localDataWarning);
  }

  return messages.join("\n\n");
}

// 149. XÁC NHẬN VÀ ĐỒNG BỘ
async function executeAccountSync(direction) {
  if (direction !== "upload" && direction !== "download") {
    return false;
  }

  if (isAccountInterfaceBusy()) {
    return false;
  }

  const validation = validateSyncAccess();

  if (!validation.valid) {
    showAccountMessage(getSyncResultMessage(validation), "warning");

    return false;
  }

  clearAccountMessage();

  const session = captureSyncSession();

  try {
    // Đọc và so sánh dữ liệu trước khi yêu cầu xác nhận.
    const inspection = await checkAccountSyncData();

    if (!isCurrentSyncSession(session)) {
      return false;
    }

    if (!inspection.success) {
      showAccountMessage(getSyncResultMessage(inspection), "error");

      return false;
    }

    // Kiểm tra dữ liệu cần tải lên.
    if (direction === "upload" && !hasSyncData(inspection.local)) {
      showAccountMessage(getInterfaceTexts().emptyData, "warning");

      return false;
    }

    // Kiểm tra dữ liệu cần khôi phục.
    if (
      direction === "download" &&
      (!inspection.exists || !hasSyncData(inspection.cloud))
    ) {
      showAccountMessage(getInterfaceTexts().emptyCloudData, "warning");

      return false;
    }

    const confirmed = window.confirm(
      createSyncConfirmationMessage(direction, inspection),
    );

    // Không thực hiện nếu người dùng từ chối xác nhận.
    if (!confirmed) {
      return false;
    }

    if (!isCurrentSyncSession(session)) {
      return false;
    }

    // Kiểm tra lại quyền đồng bộ và kết nối mạng sau khi xác nhận.
    const latestValidation = validateSyncAccess();

    if (!latestValidation.valid) {
      showAccountMessage(getSyncResultMessage(latestValidation), "warning");

      return false;
    }

    if (isAccountInterfaceBusy()) {
      showAccountMessage(getInterfaceTexts().syncBusy, "warning");

      return false;
    }

    // Không đồng bộ nếu dữ liệu cục bộ đã thay đổi sau lần kiểm tra.
    const currentData = collectLocalSyncData();

    if (
      !hasSyncData(currentData) ||
      !areSyncValuesEqual(inspection.local, currentData)
    ) {
      showAccountMessage(getInterfaceTexts().syncConflict, "warning");

      return false;
    }

    const options = {
      confirmed: true,

      expectedRevision: inspection.revision,
    };

    // Thực hiện thao tác đã xác nhận.
    const result =
      direction === "upload"
        ? await uploadAccountData(options)
        : await downloadAccountData(options);

    // Không hiển thị kết quả thuộc tài khoản hoặc phiên đã thay đổi.
    if (!isCurrentSyncSession(session)) {
      return false;
    }

    if (result.success) {
      // Trạng thái dữ liệu đang chờ đã được quản lý tại phần 8.
      // Không đặt lại trạng thái tại đây.
      const pending = hasPendingAccountSync();

      showAccountMessage(
        pending ? getTexts().syncPending : getTexts().synced,

        pending ? "info" : "success",
      );
    } else {
      const warningCodes = [
        "sync-conflict",
        "session-changed",
        "empty-data",
        "empty-cloud-data",
        "offline",
        "sync-busy",
      ];

      showAccountMessage(
        getSyncResultMessage(result),

        warningCodes.includes(result.code) ? "warning" : "error",
      );
    }

    return result.success === true;
  } catch (error) {
    if (isCurrentSyncSession(session)) {
      showAccountMessage(getFirebaseErrorMessage(error), "error");
    }

    return false;
  } finally {
    refreshAccountInterface();
  }
}

// 150. XỬ LÝ NÚT LƯU LÊN TÀI KHOẢN
function handleAccountUploadClick(event) {
  event.preventDefault();

  if (isAccountInterfaceBusy()) {
    return;
  }

  void executeAccountSync("upload");
}

// 151. XỬ LÝ NÚT KHÔI PHỤC
function handleAccountDownloadClick(event) {
  event.preventDefault();

  if (isAccountInterfaceBusy()) {
    return;
  }

  void executeAccountSync("download");
}

// 152. XỬ LÝ XÓA DỮ LIỆU TÀI KHOẢN
async function handleDeleteCloudDataClick(event) {
  event.preventDefault();

  if (isAccountInterfaceBusy()) {
    return;
  }

  // Cho phép xóa dữ liệu tài khoản kể cả khi quyền đồng bộ đã tắt.
  const validation = validateSyncAccess({
    requireConsent: false,
  });

  if (!validation.valid) {
    showAccountMessage(getSyncResultMessage(validation), "warning");

    return;
  }

  const sessionId = accountSessionId;

  const uid = currentUser?.uid;

  const email = getAccountEmail();

  const messages = [getInterfaceTexts().deleteConfirm];

  if (email) {
    messages.push(`${getTexts().account}: ${email}`);
  }

  const confirmed = window.confirm(messages.join("\n\n"));

  if (!confirmed) {
    return;
  }

  // Kiểm tra tài khoản sau khi xác nhận.
  if (!isCurrentAccountSession(sessionId, uid)) {
    return;
  }

  if (isAccountInterfaceBusy()) {
    return;
  }

  clearAccountMessage();

  try {
    const result = await deleteAccountCloudData({
      confirmed: true,
    });

    // Chỉ kiểm tra phiên tài khoản.
    // Không kiểm tra syncRevision vì thao tác xóa làm thay đổi phiên bản này.
    if (!isCurrentAccountSession(sessionId, uid)) {
      return;
    }

    if (result.success) {
      const message = getTexts().deleteCloudSuccess;

      // Cảnh báo nếu đã xóa dữ liệu nhưng chưa lưu được tùy chọn mới.
      if (result.preferencesPersisted === false) {
        showAccountMessage(
          [message, getInterfaceTexts().storageError].join(" "),

          "warning",
        );
      } else {
        showAccountMessage(message, "success");
      }
    } else {
      showAccountMessage(getSyncResultMessage(result), "error");
    }
  } catch (error) {
    if (isCurrentAccountSession(sessionId, uid)) {
      showAccountMessage(getFirebaseErrorMessage(error), "error");
    }
  } finally {
    refreshAccountInterface();
  }
}

// 153. XỬ LÝ NHẤN NGOÀI BẢNG
function handleOutsideAccountClick(event) {
  if (!isAccountPanelOpen || !(event.target instanceof Node)) {
    return;
  }

  const clickedInside =
    accountElements.panel?.contains(event.target) ||
    accountElements.toggleButton?.contains(event.target);

  if (!clickedInside) {
    closeAccountPanel();
  }
}

// 154. XỬ LÝ PHÍM ESCAPE
function handleAccountKeydown(event) {
  if (event.key !== "Escape" || !isAccountPanelOpen) {
    return;
  }

  event.preventDefault();

  closeAccountPanel({
    restoreFocus: true,
  });
}

// 155. CẬP NHẬT NỘI DUNG SONG NGỮ
function updateAccountTranslatedElements(language) {
  const texts = {
    ...getTexts(language),
    ...getInterfaceTexts(language),
  };

  const elements = document.querySelectorAll("[data-account-text]");

  for (const element of elements) {
    const key = element.dataset.accountText;

    if (Object.hasOwn(texts, key)) {
      if (element instanceof HTMLButtonElement) {
        setAccountButtonLabel(element, texts[key]);
      } else {
        element.textContent = texts[key];
      }
    }
  }
}

// 156. CẬP NHẬT NHÃN SONG NGỮ
function updateAccountButtonLanguage(language) {
  const texts = getTexts(language);

  const interfaceTexts = getInterfaceTexts(language);

  const buttons = [
    [accountElements.toggleButton, texts.account],

    [accountElements.loginButton, texts.loginGoogle],

    [accountElements.logoutButton, texts.logout],

    [accountElements.switchButton, interfaceTexts.switchAccount],

    [accountElements.closeButton, interfaceTexts.close],

    [accountElements.uploadButton, interfaceTexts.upload],

    [accountElements.downloadButton, interfaceTexts.download],

    [accountElements.deleteButton, texts.deleteCloudData],
  ];

  for (const [button, label] of buttons) {
    setAccountButtonLabel(button, label);
  }
}

// 157. LÀM MỚI NGÔN NGỮ TÀI KHOẢN
export function refreshAccountLanguage(language = getCurrentLanguage()) {
  const normalizedLanguage = language === "en" ? "en" : "vi";

  clearAccountMessage();

  updateAccountTranslatedElements(normalizedLanguage);

  updateAccountButtonLanguage(normalizedLanguage);

  refreshAuthenticationLanguage();

  refreshAccountInterface();
}

// 158. TIẾP NHẬN THAY ĐỔI TÀI KHOẢN
function handleAccountInterfaceAuthChange(detail) {
  if (!detail || !isAccountInterfaceInitialized) {
    return;
  }

  const messageStatuses = [
    "initializing",
    "not-configured",
    "signing-in",
    "signing-out",
    "error",
  ];

  if (messageStatuses.includes(detail.status)) {
    showAccountMessage(
      detail.message,

      detail.status === "error" ? "error" : "info",
    );
  } else if (detail.source === "auth") {
    clearAccountMessage();
  }

  refreshAccountInterface();
}

// 159. TIẾP NHẬN THAY ĐỔI ĐỒNG BỘ
function handleAccountInterfaceSyncChange() {
  if (!isAccountInterfaceInitialized) {
    return;
  }

  refreshAccountInterface();
}

// 160. TIẾP NHẬN LỖI TÀI KHOẢN
function handleAccountInterfaceError(detail) {
  if (!detail || !isAccountInterfaceInitialized) {
    return;
  }

  showAccountMessage(
    detail.message || getTexts().unknownError,

    "error",
  );

  refreshAccountInterface();
}

// 161. GẮN SỰ KIỆN GIAO DIỆN
function bindAccountInterfaceEvents() {
  // Hủy các sự kiện cũ để tránh đăng ký nhiều lần.
  if (firebaseEventController) {
    firebaseEventController.abort();
  }

  firebaseEventController = new AbortController();

  const signal = firebaseEventController.signal;

  // Mở hoặc đóng bảng tài khoản.
  accountElements.toggleButton?.addEventListener(
    "click",

    (event) => {
      event.preventDefault();

      toggleAccountPanel();
    },

    { signal },
  );

  // Đóng bảng tài khoản.
  accountElements.closeButton?.addEventListener(
    "click",

    (event) => {
      event.preventDefault();

      closeAccountPanel({
        restoreFocus: true,
      });
    },

    { signal },
  );

  // Đăng nhập Google.
  accountElements.loginButton?.addEventListener(
    "click",

    handleAccountLoginClick,

    { signal },
  );

  // Đăng xuất.
  accountElements.logoutButton?.addEventListener(
    "click",

    handleAccountLogoutClick,

    { signal },
  );

  // Chuyển tài khoản.
  accountElements.switchButton?.addEventListener(
    "click",

    handleAccountSwitchClick,

    { signal },
  );

  // Lưu dữ liệu lên Firebase.
  accountElements.uploadButton?.addEventListener(
    "click",

    handleAccountUploadClick,

    { signal },
  );

  // Khôi phục dữ liệu từ Firebase.
  accountElements.downloadButton?.addEventListener(
    "click",

    handleAccountDownloadClick,

    { signal },
  );

  // Xóa dữ liệu Firebase.
  accountElements.deleteButton?.addEventListener(
    "click",

    handleDeleteCloudDataClick,

    { signal },
  );

  // Thay đổi các tùy chọn đồng bộ.
  for (const key of Object.keys(SYNC_FIELDS)) {
    const input = getSyncPreferenceInput(key);

    input?.addEventListener(
      "change",

      (event) => {
        handleSyncPreferenceChange(key, event);
      },

      { signal },
    );
  }

  // Theo dõi ảnh đại diện.
  accountElements.avatar?.addEventListener(
    "load",

    handleAccountAvatarLoad,

    { signal },
  );

  accountElements.avatar?.addEventListener(
    "error",

    handleAccountAvatarError,

    { signal },
  );

  // Đóng bảng khi nhấn bên ngoài.
  document.addEventListener(
    "pointerdown",

    handleOutsideAccountClick,
    { signal },
  );

  // Đóng bảng bằng phím Escape.
  document.addEventListener(
    "keydown",

    handleAccountKeydown,

    { signal },
  );

  // Theo dõi kết nối mạng.
  bindAccountNetworkEvents(signal);
}

// 162. ĐĂNG KÝ SỰ KIỆN MODULE
function subscribeAccountInterfaceEvents() {
  // Hủy đăng ký cũ trước khi đăng ký bộ theo dõi mới.
  unsubscribeAccountInterface?.();

  unsubscribeSyncInterface?.();

  unsubscribeErrorInterface?.();

  unsubscribeAccountInterface = subscribeAuthChange(
    handleAccountInterfaceAuthChange,
  );

  unsubscribeSyncInterface = subscribeSyncChange(
    handleAccountInterfaceSyncChange,
  );

  unsubscribeErrorInterface = subscribeAccountError(
    handleAccountInterfaceError,
  );
}

// 163. KIỂM TRA PHẦN TỬ GIAO DIỆN
function validateAccountInterface() {
  const requiredElements = [
    "panel",
    "toggleButton",
    "loginButton",
    "logoutButton",
  ];

  const missingElements = requiredElements.filter(
    (name) => !accountElements[name],
  );

  if (missingElements.length > 0) {
    console.warn("PochiMap - Thiếu phần tử tài khoản:", missingElements);
  }

  return {
    valid: missingElements.length === 0,

    missingElements,
  };
}

// 164. KHỞI TẠO GIAO DIỆN TÀI KHOẢN
export function initAccountInterface() {
  if (isAccountInterfaceInitialized) {
    return {
      success: true,
      missingElements: [],
    };
  }

  accountElements = collectAccountElements();

  const validation = validateAccountInterface();

  if (!validation.valid) {
    return {
      success: false,
      missingElements: validation.missingElements,
    };
  }

  isAccountInterfaceInitialized = true;

  try {
    bindAccountInterfaceEvents();

    subscribeAccountInterfaceEvents();

    closeAccountPanel();

    refreshAccountLanguage();

    refreshAccountInterface();

    // Hiển thị nút tài khoản sau khi khởi tạo thành công.
    setAccountElementVisible(accountElements.toggleButton, true);

    return {
      success: true,
      missingElements: [],
    };
  } catch (error) {
    setAccountElementVisible(accountElements.toggleButton, false);

    destroyAccountInterface();

    console.warn(
      "PochiMap - Không thể khởi tạo giao diện tài khoản:",
      getErrorCode(error),
    );

    return {
      success: false,
      code: getErrorCode(error),
      missingElements: [],
    };
  }
}

// 165. KHỞI TẠO TOÀN BỘ TÀI KHOẢN
export async function initAccount(options = {}) {
  // Kết nối nguồn dữ liệu từ main.js.

  if (typeof options.dataProvider === "function") {
    registerSyncDataProvider(options.dataProvider);
  }

  // Kết nối hàm tiếp nhận dữ liệu.
  if (typeof options.dataConsumer === "function") {
    registerSyncDataConsumer(options.dataConsumer);
  }

  const interfaceResult = initAccountInterface();

  const state = await initFirebase();

  refreshAccountInterface();

  // Nếu chưa cấu hình Firebase, PochiMap vẫn sử dụng dữ liệu cục bộ.
  if (state.status === "not-configured") {
    showAccountMessage(
      getTexts().notConfigured,

      "info",
    );
  }

  return {
    success: isFirebaseReady() && isAuthReady,

    interfaceReady: interfaceResult.success,

    configured: isFirebaseConfigured(),

    missingElements: interfaceResult.missingElements || [],

    account: getAccountState(),

    sync: getSyncState(),
  };
}

// 166. KIỂM TRA GIAO DIỆN SẴN SÀNG
export function isAccountInterfaceReady() {
  return isAccountInterfaceInitialized;
}

// 167. THỐNG KÊ MODULE FIREBASE
export function getFirebaseStats() {
  return {
    authentication: getAuthenticationStats(),

    synchronization: getAccountSyncStats(),

    interface: {
      initialized: isAccountInterfaceInitialized,

      panelOpen: isAccountPanelOpen,

      checkingConflict: isCheckingSyncConflict,

      busy: isAccountInterfaceBusy(),
    },
  };
}

// 168. HỦY GIAO DIỆN TÀI KHOẢN
export function destroyAccountInterface() {
  closeAccountPanel();

  // Hủy toàn bộ sự kiện giao diện và sự kiện kết nối mạng.
  if (firebaseEventController) {
    firebaseEventController.abort();

    firebaseEventController = null;
  }

  // Hủy các bộ theo dõi module.
  unsubscribeAccountInterface?.();

  unsubscribeSyncInterface?.();

  unsubscribeErrorInterface?.();

  unsubscribeAccountInterface = null;

  unsubscribeSyncInterface = null;

  unsubscribeErrorInterface = null;

  clearAccountMessage();

  accountElements = {};

  isAccountInterfaceInitialized = false;

  isAccountPanelOpen = false;

  accountInterfaceMessage = "";

  accountInterfaceMessageType = "info";
}

// 169. HỦY MODULE FIREBASE
export function destroyFirebase() {
  // Không hủy module khi còn yêu cầu xác thực hoặc đồng bộ đang thực hiện.
  if (initializationPromise || isAccountInterfaceBusy()) {
    return false;
  }

  destroyAccountInterface();

  // Vô hiệu hóa phiên và yêu cầu cũ.
  invalidateSyncOperations();

  createAccountSession();

  // Hủy bộ theo dõi xác thực Firebase.
  if (unsubscribeAuth) {
    unsubscribeAuth();

    unsubscribeAuth = null;
  }

  // Xóa thông tin trong bộ nhớ.
  currentUser = null;

  syncDataProvider = null;

  syncDataConsumer = null;

  syncPreferences = createDefaultSyncPreferences();

  resetSyncState();

  accountState = {
    status: "idle",

    available: false,

    errorCode: null,

    message: "",
  };

  isInitialized = false;

  isAuthReady = false;

  isApplyingCloudData = false;

  isCheckingSyncConflict = false;

  // Không xóa dữ liệu Firestore.
  // Không xóa dữ liệu localStorage.
  // Không tự động đăng xuất Google.
  // Không xóa Firebase App đang tồn tại.
  firebaseApp = null;

  auth = null;

  database = null;

  // Đặt lại trạng thái tải Firestore.
  firestoreModule = null;

  firestoreLoadingPromise = null;

  googleProvider = null;

  return true;
}
