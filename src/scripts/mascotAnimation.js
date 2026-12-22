// POCHIMAP - HOẠT ẢNH LINH VẬT
// 1. ĐƯỜNG DẪN TÀI NGUYÊN
const ASSET_URL = import.meta.env.BASE_URL;

const CHARACTER_PATH = `${ASSET_URL}assets/characters/`;

const ANIMATION_PATH = `${ASSET_URL}assets/characters/animations/`;

// 2. CẤU HÌNH HOẠT ẢNH
const DEFAULT_THEME = "pink";

const DEFAULT_DURATION = 2500;

const JUMP_DURATION = 1950;
const HEART_DURATION = 1200;

const IMAGE_LOAD_TIMEOUT = 5000;

const MAX_CACHED_IMAGES = 24;

// 3. TẠO CẤU HÌNH HOẠT ẢNH WEBP
function createImageAnimation(name, duration = DEFAULT_DURATION) {
  return {
    id: name,
    type: "image",
    file: `${name}.webp`,
    duration,
  };
}

// 4. TẠO HIỆU ỨNG DÙNG CHUNG
function createCommonAnimations() {
  return [
    {
      id: "jump",
      type: "effect",
      className: "mascot-jump",
      duration: JUMP_DURATION,
    },

    {
      id: "hearts",
      type: "effect",
      className: "mascot-hearts",
      duration: HEART_DURATION,
    },
  ];
}

// 5. CẤU HÌNH CÁC NHÂN VẬT
const mascotCharacters = {
  pink: {
    id: "pochi",

    name: "Pochi",

    image: "pochi.webp",

    animations: [
      createImageAnimation("wave"),
      createImageAnimation("map"),
      createImageAnimation("ride"),
      createImageAnimation("cat"),
      createImageAnimation("compass"),
      createImageAnimation("search"),

      ...createCommonAnimations(),
    ],
  },

  green: {
    id: "zoro",

    name: "Zoro",

    image: "zoro.webp",

    animations: [
      createImageAnimation("wave"),
      createImageAnimation("lost"),
      createImageAnimation("ride"),
      createImageAnimation("sword"),
      createImageAnimation("map"),
      createImageAnimation("sleep"),

      ...createCommonAnimations(),
    ],
  },

  blue: {
    id: "gojo",

    name: "Gojo",

    image: "gojo.webp",

    animations: [
      createImageAnimation("wave"),
      createImageAnimation("map"),
      createImageAnimation("ride"),
      createImageAnimation("glasses"),
      createImageAnimation("blue"),
      createImageAnimation("laugh"),

      ...createCommonAnimations(),
    ],
  },

  yellow: {
    id: "sailor-moon",

    name: "Sailor Moon",

    image: "sailor-moon.webp",

    animations: [
      createImageAnimation("wave"),
      createImageAnimation("map"),
      createImageAnimation("ride"),
      createImageAnimation("cat"),
      createImageAnimation("wand"),
      createImageAnimation("pose"),

      ...createCommonAnimations(),
    ],
  },
};

// 6. BỘ NHỚ QUẢN LÝ
// Quản lý riêng trạng thái của từng linh vật trên giao diện.
const mascotStates = new WeakMap();

// Lưu những ảnh đã tải thành công.
const imageCache = new Map();

// Tránh tải cùng một ảnh nhiều lần khi yêu cầu trước chưa hoàn thành.
const pendingImages = new Map();

// 7. KIỂM TRA CHỦ ĐỀ
function isValidTheme(theme) {
  return Object.hasOwn(mascotCharacters, theme);
}

// 8. CHUẨN HÓA CHỦ ĐỀ
function normalizeTheme(theme) {
  return isValidTheme(theme) ? theme : DEFAULT_THEME;
}

// 9. LẤY CHỦ ĐỀ HIỆN TẠI
function getCurrentTheme() {
  return normalizeTheme(document.documentElement.dataset.theme);
}

// 10. LẤY CẤU HÌNH NHÂN VẬT
function getCharacter(theme = getCurrentTheme()) {
  return mascotCharacters[normalizeTheme(theme)];
}

// 11. LẤY ẢNH MẶC ĐỊNH
export function getMascotImage(theme = getCurrentTheme()) {
  const character = getCharacter(theme);

  return `${CHARACTER_PATH}${character.image}`;
}

// 12. LẤY TÊN NHÂN VẬT
export function getMascotName(theme = getCurrentTheme()) {
  return getCharacter(theme).name;
}

// 13. LẤY ĐƯỜNG DẪN HOẠT ẢNH
function getAnimationImage(theme, animation) {
  if (!animation || animation.type !== "image") {
    return null;
  }

  const character = getCharacter(theme);

  return `${ANIMATION_PATH}` + `${character.id}/` + `${animation.file}`;
}

// 14. LẤY DANH SÁCH HOẠT ẢNH
export function getMascotAnimations(theme = getCurrentTheme()) {
  const character = getCharacter(theme);

  return character.animations.map((animation) => ({
    ...animation,
  }));
}

// 15. KIỂM TRA GIẢM CHUYỂN ĐỘNG
function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// 16. KIỂM TRA PHẦN TỬ ẢNH
function isValidMascotImage(element) {
  return element instanceof HTMLImageElement;
}

// 17. KIỂM TRA PHẦN TỬ TƯƠNG TÁC
function isValidMascotTrigger(element) {
  return element instanceof HTMLElement;
}

// 18. TẠO TRẠNG THÁI LINH VẬT
function createMascotState(image, trigger, theme) {
  return {
    image,

    trigger,

    theme: normalizeTheme(theme),

    isPlaying: false,

    isLoading: false,

    isDestroyed: false,

    currentAnimation: null,

    lastAnimationByTheme: new Map(),

    timer: null,

    requestId: 0,

    effectElements: [],

    eventController: new AbortController(),
  };
}

// 19. LẤY TRẠNG THÁI LINH VẬT
function getMascotState(image) {
  if (!isValidMascotImage(image)) {
    return null;
  }

  return mascotStates.get(image) || null;
}

// 20. LỰA CHỌN HOẠT ẢNH NGẪU NHIÊN
function selectRandomAnimation(state) {
  const character = getCharacter(state.theme);

  const lastAnimationId = state.lastAnimationByTheme.get(state.theme);

  // Không chọn lại hoạt ảnh vừa phát của cùng nhân vật.
  const availableAnimations = character.animations.filter(
    (animation) => animation.id !== lastAnimationId,
  );

  const animations =
    availableAnimations.length > 0 ? availableAnimations : character.animations;

  if (animations.length === 0) {
    return null;
  }

  const randomIndex = Math.floor(Math.random() * animations.length);

  return animations[randomIndex];
}

// 21. GIỚI HẠN BỘ NHỚ ẢNH
function trimImageCache() {
  while (imageCache.size > MAX_CACHED_IMAGES) {
    const oldestKey = imageCache.keys().next().value;

    imageCache.delete(oldestKey);
  }
}

// 22. LƯU ẢNH ĐÃ TẢI
function saveCachedImage(url, image) {
  // Đưa ảnh vừa sử dụng xuống cuối bộ nhớ đệm.
  imageCache.delete(url);

  imageCache.set(url, image);

  trimImageCache();
}

// 23. LẤY ẢNH TỪ BỘ NHỚ
function getCachedImage(url) {
  const image = imageCache.get(url);

  if (!image) {
    return null;
  }

  // Cập nhật thứ tự sử dụng.
  imageCache.delete(url);

  imageCache.set(url, image);

  return image;
}

// 24. TẢI TÀI NGUYÊN ẢNH
function loadImageResource(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    let settled = false;

    let timeoutId = null;

    function cleanup() {
      clearTimeout(timeoutId);

      image.onload = null;

      image.onerror = null;
    }

    function finish(error = null) {
      if (settled) {
        return;
      }

      settled = true;

      cleanup();

      if (error) {
        reject(error);
      } else {
        resolve(image);
      }
    }

    image.onload = () => {
      if (image.naturalWidth > 0) {
        finish();
      } else {
        finish(new Error("Ảnh linh vật không hợp lệ."));
      }
    };

    image.onerror = () => {
      finish(new Error(`Không thể tải ảnh: ${url}`));
    };

    timeoutId = setTimeout(
      () => {
        finish(new Error("Quá thời gian tải ảnh linh vật."));

        image.removeAttribute("src");
      },

      IMAGE_LOAD_TIMEOUT,
    );

    image.decoding = "async";

    image.src = url;
  });
}

// 25. TẢI ẢNH KHI CẦN
async function loadMascotImage(url) {
  if (!url) {
    throw new Error("Đường dẫn ảnh không hợp lệ.");
  }

  const cachedImage = getCachedImage(url);

  if (cachedImage) {
    return cachedImage;
  }

  // Dùng chung yêu cầu đang tải.
  if (pendingImages.has(url)) {
    return pendingImages.get(url);
  }

  const request = loadImageResource(url)
    .then((image) => {
      saveCachedImage(url, image);

      return image;
    })
    .finally(() => {
      pendingImages.delete(url);
    });

  pendingImages.set(url, request);

  return request;
}

// 25A. TẢI TRƯỚC HOẠT ẢNH LINH VẬT
async function preloadMascotAnimations(theme) {
  if (prefersReducedMotion() || document.hidden) {
    return;
  }

  const character = getCharacter(theme);

  for (const animation of character.animations) {
    if (animation.type !== "image") {
      continue;
    }

    // Dừng tải nếu người dùng đã đổi nhân vật.
    if (getCurrentTheme() !== theme) {
      return;
    }

    try {
      const imageUrl = getAnimationImage(theme, animation);

      await loadMascotImage(imageUrl);
    } catch {
      // Ảnh tải thất bại sẽ được xử lý khi phát.
    }
  }
}

// 26. XÓA BỘ NHỚ ẢNH
export function clearMascotImageCache() {
  imageCache.clear();
}

// 27. THỐNG KÊ BỘ NHỚ
export function getMascotCacheStats() {
  return {
    cachedImages: imageCache.size,

    pendingImages: pendingImages.size,

    maxCachedImages: MAX_CACHED_IMAGES,

    characterCount: Object.keys(mascotCharacters).length,

    animationCount: Object.values(mascotCharacters).reduce(
      (total, character) => total + character.animations.length,

      0,
    ),
  };
}

// 28. XÓA BỘ ĐẾM THỜI GIAN
function clearMascotTimer(state) {
  if (state.timer !== null) {
    clearTimeout(state.timer);

    state.timer = null;
  }
}

// 29. XÓA HIỆU ỨNG CŨ
function clearMascotEffects(state) {
  state.image.classList.remove("mascot-jump", "mascot-ride", "mascot-hearts");

  for (const element of state.effectElements) {
    element.remove();
  }

  state.effectElements.length = 0;
}

// 30. HỦY YÊU CẦU HOẠT ẢNH CŨ
function invalidateAnimationRequest(state) {
  state.requestId++;

  clearMascotTimer(state);

  clearMascotEffects(state);

  state.isPlaying = false;

  state.isLoading = false;

  state.currentAnimation = null;
}

// 31. KIỂM TRA YÊU CẦU HIỆN TẠI
function isCurrentAnimationRequest(state, requestId) {
  return !state.isDestroyed && state.requestId === requestId;
}

// 32. KHÔI PHỤC ẢNH MẶC ĐỊNH
function restoreMascotImage(state) {
  const imageUrl = getMascotImage(state.theme);

  state.image.src = imageUrl;

  state.image.alt = getMascotName(state.theme);

  state.image.dataset.character = getCharacter(state.theme).id;
}

// 33. CẬP NHẬT TRẠNG THÁI GIAO DIỆN
function updateMascotStatus(state) {
  const isBusy = state.isPlaying || state.isLoading;

  state.trigger.classList.toggle("is-animating", state.isPlaying);

  state.trigger.classList.toggle("is-loading-animation", state.isLoading);

  state.trigger.setAttribute("aria-busy", String(isBusy));
}

// 34. KẾT THÚC HOẠT ẢNH
function finishMascotAnimation(state, requestId) {
  if (!isCurrentAnimationRequest(state, requestId)) {
    return;
  }

  invalidateAnimationRequest(state);

  restoreMascotImage(state);

  updateMascotStatus(state);
}

// 35. ĐẶT THỜI GIAN KẾT THÚC
function scheduleAnimationEnd(state, animation, requestId) {
  clearMascotTimer(state);

  state.timer = setTimeout(
    () => {
      finishMascotAnimation(state, requestId);
    },

    animation.duration,
  );
}

// 36. GHI NHẬN HOẠT ẢNH ĐANG PHÁT
function markAnimationStarted(state, animation) {
  state.isLoading = false;

  state.isPlaying = true;

  state.currentAnimation = animation.id;

  state.lastAnimationByTheme.set(state.theme, animation.id);

  updateMascotStatus(state);
}

// 37. PHÁT HOẠT ẢNH WEBP
async function playImageAnimation(state, animation, requestId) {
  const imageUrl = getAnimationImage(state.theme, animation);

  state.isLoading = true;

  updateMascotStatus(state);

  try {
    await loadMascotImage(imageUrl);

    if (!isCurrentAnimationRequest(state, requestId)) {
      return false;
    }

    if (prefersReducedMotion() || document.hidden) {
      finishMascotAnimation(state, requestId);
      return false;
    }

    state.image.src = imageUrl;

    markAnimationStarted(state, animation);

    scheduleAnimationEnd(state, animation, requestId);

    return true;
  } catch (error) {
    if (!isCurrentAnimationRequest(state, requestId)) {
      return false;
    }

    console.warn("PochiMap - Không thể phát hoạt ảnh:", error.message);

    if (prefersReducedMotion() || document.hidden) {
      finishMascotAnimation(state, requestId);
      return false;
    }

    // Sử dụng hiệu ứng nhảy nếu không tải được ảnh động.
    return playEffectAnimation(
      state,
      {
        id: "jump",
        type: "effect",
        className: "mascot-jump",
        duration: JUMP_DURATION,
      },
      requestId,
    );
  }
}

// 38. KHỞI ĐỘNG LẠI HIỆU ỨNG CSS
function restartMascotEffect(element, className) {
  element.classList.remove(className);

  // Buộc trình duyệt cập nhật bố cục trước khi thêm lại hiệu ứng.
  void element.offsetWidth;

  element.classList.add(className);
}

// 39. TẠO HIỆU ỨNG NHẢY
function playJumpEffect(state) {
  restartMascotEffect(state.image, "mascot-jump");
}

// 40. CẤU HÌNH TRÁI TIM
const HEART_PARTICLES = [
  {
    x: -28,
    y: -42,
    delay: 0,
    size: 16,
    rotation: -20,
  },

  {
    x: 25,
    y: -48,
    delay: 80,
    size: 20,
    rotation: 15,
  },

  {
    x: -42,
    y: -20,
    delay: 140,
    size: 13,
    rotation: -30,
  },

  {
    x: 40,
    y: -25,
    delay: 180,
    size: 15,
    rotation: 25,
  },

  {
    x: 0,
    y: -58,
    delay: 220,
    size: 18,
    rotation: 0,
  },
];

// 41. TẠO MỘT TRÁI TIM
function createHeartParticle(config) {
  const heart = document.createElement("span");

  heart.className = "mascot-heart";

  heart.textContent = "♥";

  heart.setAttribute("aria-hidden", "true");

  heart.style.setProperty("--heart-x", `${config.x}px`);

  heart.style.setProperty("--heart-y", `${config.y}px`);

  heart.style.setProperty("--heart-delay", `${config.delay}ms`);

  heart.style.setProperty("--heart-size", `${config.size}px`);

  heart.style.setProperty("--heart-rotation", `${config.rotation}deg`);

  return heart;
}

// 42. LẤY KHUNG CHỨA HIỆU ỨNG
function getMascotEffectHost(state) {
  // Không chèn phần tử con trực tiếp vào thẻ img.
  if (state.trigger === state.image) {
    return state.image.parentElement;
  }

  return state.trigger;
}

// 43. TẠO KHUNG TRÁI TIM
function createHeartEffect(state) {
  const host = getMascotEffectHost(state);

  if (!host) {
    return null;
  }

  const container = document.createElement("span");

  container.className = "mascot-heart-container";

  container.setAttribute("aria-hidden", "true");

  const fragment = document.createDocumentFragment();

  for (const config of HEART_PARTICLES) {
    fragment.appendChild(createHeartParticle(config));
  }

  container.appendChild(fragment);

  host.appendChild(container);

  state.effectElements.push(container);

  return container;
}

// 44. PHÁT HIỆU ỨNG TRÁI TIM
function playHeartEffect(state) {
  restartMascotEffect(state.image, "mascot-hearts");

  createHeartEffect(state);
}

// 45. PHÁT HIỆU ỨNG CSS
function playEffectAnimation(state, animation, requestId) {
  if (!isCurrentAnimationRequest(state, requestId)) {
    return false;
  }

  restoreMascotImage(state);

  switch (animation.id) {
    case "jump":
      playJumpEffect(state);
      break;

    case "hearts":
      playHeartEffect(state);
      break;

    default:
      return false;
  }

  markAnimationStarted(state, animation);

  scheduleAnimationEnd(state, animation, requestId);

  return true;
}

// 46. PHÁT HOẠT ẢNH LINH VẬT
export async function playMascotAnimation(image, animationId = null) {
  const state = getMascotState(image);

  if (!state || state.isDestroyed) {
    return false;
  }

  if (prefersReducedMotion() || document.hidden) {
    return false;
  }

  const character = getCharacter(state.theme);

  const animation =
    animationId === null
      ? selectRandomAnimation(state)
      : character.animations.find((item) => item.id === animationId);

  if (!animation) {
    return false;
  }

  // Dừng hoạt ảnh cũ trước khi phát hoạt ảnh mới.
  invalidateAnimationRequest(state);

  restoreMascotImage(state);

  updateMascotStatus(state);

  const requestId = ++state.requestId;

  if (animation.type === "image") {
    return playImageAnimation(state, animation, requestId);
  }

  if (animation.type === "effect") {
    return playEffectAnimation(state, animation, requestId);
  }

  return false;
}

// 47. DỪNG HOẠT ẢNH
export function stopMascotAnimation(image) {
  const state = getMascotState(image);

  if (!state) {
    return false;
  }

  invalidateAnimationRequest(state);

  restoreMascotImage(state);

  updateMascotStatus(state);

  return true;
}

// 48. KIỂM TRA PHẦN TỬ TƯƠNG TÁC
function isNativeInteractiveElement(element) {
  return element.matches("button, a[href], input, select, textarea");
}

// 49. CHUẨN BỊ KHẢ NĂNG TIẾP CẬN
function prepareMascotTrigger(state) {
  const trigger = state.trigger;

  state.originalAttributes = {
    role: trigger.getAttribute("role"),

    tabindex: trigger.getAttribute("tabindex"),

    ariaBusy: trigger.getAttribute("aria-busy"),
  };

  state.hadTriggerClass = trigger.classList.contains(
    "mascot-animation-trigger",
  );

  trigger.classList.add("mascot-animation-trigger");

  // Button đã hỗ trợ Enter và Space. Không cần xử lý bàn phím lần nữa.
  if (!isNativeInteractiveElement(trigger)) {
    if (!trigger.hasAttribute("role")) {
      trigger.setAttribute("role", "button");
    }

    if (trigger.tabIndex < 0) {
      trigger.tabIndex = 0;
    }
  }

  updateMascotStatus(state);
}

// 50. KHÔI PHỤC THUỘC TÍNH
function restoreAttribute(element, name, value) {
  if (value === null) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}

// 51. KHÔI PHỤC PHẦN TỬ TƯƠNG TÁC
function restoreMascotTrigger(state) {
  const trigger = state.trigger;

  const attributes = state.originalAttributes;

  trigger.classList.remove("is-animating", "is-loading-animation");

  if (!state.hadTriggerClass) {
    trigger.classList.remove("mascot-animation-trigger");
  }

  if (!attributes) {
    return;
  }

  restoreAttribute(trigger, "role", attributes.role);

  restoreAttribute(trigger, "tabindex", attributes.tabindex);

  restoreAttribute(trigger, "aria-busy", attributes.ariaBusy);
}

// 52. XỬ LÝ NHẤN LINH VẬT
function handleMascotClick(event, state) {
  alert(
    "Reduced motion: " +
      prefersReducedMotion() +
      "\nDocument hidden: " +
      document.hidden +
      "\nDisabled: " +
      state.trigger.matches(":disabled, [aria-disabled='true']"),
  );

  if (event.defaultPrevented || state.isDestroyed) {
    return;
  }

  if (state.trigger.matches(":disabled, [aria-disabled='true']")) {
    return;
  }

  void playMascotAnimation(state.image);
}
// 53. XỬ LÝ BÀN PHÍM
function handleMascotKeydown(event, state) {
  if (isNativeInteractiveElement(state.trigger)) {
    return;
  }

  if (event.target !== state.trigger || event.defaultPrevented) {
    return;
  }

  if (event.key !== "Enter" && event.key !== " ") {
    return;
  }

  event.preventDefault();

  if (event.repeat) {
    return;
  }

  if (state.trigger.matches("[aria-disabled='true']")) {
    return;
  }

  void playMascotAnimation(state.image);
}

// 54. XỬ LÝ KHI ẨN TRANG WEB
function handlePageVisibility(state) {
  if (document.hidden && (state.isPlaying || state.isLoading)) {
    stopMascotAnimation(state.image);
  }
}

// 55. XỬ LÝ GIẢM CHUYỂN ĐỘNG
function handleMotionPreference(event, state) {
  if (event.matches && (state.isPlaying || state.isLoading)) {
    stopMascotAnimation(state.image);
  }
}

// 56. GẮN CÁC SỰ KIỆN
function bindMascotEvents(state) {
  const signal = state.eventController.signal;

  state.trigger.addEventListener(
    "click",

    (event) => {
      handleMascotClick(event, state);
    },

    { signal },
  );

  state.trigger.addEventListener(
    "keydown",

    (event) => {
      handleMascotKeydown(event, state);
    },

    { signal },
  );

  document.addEventListener(
    "visibilitychange",

    () => {
      handlePageVisibility(state);
    },

    { signal },
  );

  const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  const motionHandler = (event) => {
    handleMotionPreference(event, state);
  };

  // Hỗ trợ cả trình duyệt mới và trình duyệt cũ.
  if (typeof motionPreference.addEventListener === "function") {
    motionPreference.addEventListener("change", motionHandler);
  } else if (typeof motionPreference.addListener === "function") {
    motionPreference.addListener(motionHandler);
  }

  // Gỡ sự kiện khi hủy linh vật.
  signal.addEventListener(
    "abort",
    () => {
      if (typeof motionPreference.removeEventListener === "function") {
        motionPreference.removeEventListener("change", motionHandler);
      } else if (typeof motionPreference.removeListener === "function") {
        motionPreference.removeListener(motionHandler);
      }
    },
    { once: true },
  );

  // Khôi phục ảnh mặc định nếu ảnh hoạt họa gặp lỗi hiển thị.
  state.image.addEventListener(
    "error",

    () => {
      if (state.isPlaying || state.isLoading) {
        stopMascotAnimation(state.image);
      }
    },

    { signal },
  );
}

// 57. KHỞI TẠO LINH VẬT
export function initMascotAnimation(
  image,
  trigger = image,
  theme = getCurrentTheme(),
) {
  if (!isValidMascotImage(image) || !isValidMascotTrigger(trigger)) {
    return false;
  }

  const normalizedTheme = normalizeTheme(theme);

  const existingState = getMascotState(image);

  // Không gắn sự kiện trùng lặp.

  if (existingState) {
    if (existingState.trigger === trigger) {
      setMascotTheme(image, normalizedTheme);

      return true;
    }

    destroyMascotAnimation(image);
  }

  const state = createMascotState(image, trigger, normalizedTheme);

  mascotStates.set(image, state);

  restoreMascotImage(state);

  prepareMascotTrigger(state);

  bindMascotEvents(state);

  return true;
}

// 58. CHUYỂN ĐỔI NHÂN VẬT
export function setMascotTheme(image, theme) {
  if (!isValidMascotImage(image)) {
    return false;
  }

  const normalizedTheme = normalizeTheme(theme);

  const state = getMascotState(image);

  // Hỗ trợ cả ảnh linh vật tĩnh, không cần đăng ký tương tác.
  if (!state) {
    image.src = getMascotImage(normalizedTheme);

    image.alt = getMascotName(normalizedTheme);

    image.dataset.character = getCharacter(normalizedTheme).id;

    return true;
  }

  if (state.theme === normalizedTheme) {
    return true;
  }

  // Hủy hoạt ảnh của nhân vật cũ.
  invalidateAnimationRequest(state);

  state.theme = normalizedTheme;

  restoreMascotImage(state);

  updateMascotStatus(state);

  return true;
}

// 59. ĐỒNG BỘ NHIỀU LINH VẬT
export function syncMascotTheme(images, theme = getCurrentTheme()) {
  if (!images || typeof images[Symbol.iterator] !== "function") {
    return 0;
  }

  let updatedCount = 0;

  for (const image of images) {
    if (setMascotTheme(image, theme)) {
      updatedCount++;
    }
  }

  return updatedCount;
}

// 60. KIỂM TRA ĐANG PHÁT
export function isMascotAnimating(image) {
  const state = getMascotState(image);

  return Boolean(state?.isPlaying || state?.isLoading);
}

// 61. LẤY TRẠNG THÁI LINH VẬT
export function getMascotAnimationState(image) {
  const state = getMascotState(image);

  if (!state) {
    return null;
  }

  return {
    theme: state.theme,

    character: getCharacter(state.theme).id,

    name: getMascotName(state.theme),

    isPlaying: state.isPlaying,

    isLoading: state.isLoading,

    currentAnimation: state.currentAnimation,

    lastAnimation: state.lastAnimationByTheme.get(state.theme) || null,
  };
}

// 62. HỦY LINH VẬT
export function destroyMascotAnimation(image) {
  const state = getMascotState(image);

  if (!state) {
    return false;
  }

  state.isDestroyed = true;

  invalidateAnimationRequest(state);

  state.eventController.abort();

  restoreMascotImage(state);

  restoreMascotTrigger(state);

  mascotStates.delete(image);

  return true;
}
