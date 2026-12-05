import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../styles/map.css";

// Tạo bản đồ tại Thành phố Hồ Chí Minh
const map = L.map("map", {
  minZoom: 5,
  maxZoom: 19,
}).setView([10.8231, 106.6297], 12);

// Thêm dữ liệu bản đồ từ OpenStreetMap
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
  maxZoom: 19,
}).addTo(map);

// ==============================
// POCHIMAP - QUẢN LÝ ĐIỂM DỪNG
// ==============================

// Lưu các dấu đánh dấu địa điểm đã chọn
let selectedPlaceMarkers = [];

// Hiển thị các địa điểm được chọn trên bản đồ
export function displaySelectedPlaces(places) {
  // Xóa các dấu đánh dấu cũ
  selectedPlaceMarkers.forEach((marker) => {
    map.removeLayer(marker);
  });

  selectedPlaceMarkers = [];

  // Nếu không có địa điểm được chọn thì kết thúc
  if (!Array.isArray(places) || places.length === 0) {
    return;
  }

  // Tạo dấu đánh dấu cho từng địa điểm
  places.forEach((place, index) => {
    const placeIcon = L.divIcon({
      className: "pochi-stop-marker",
      html: `
        <div class="pochi-stop-marker-inner">
          <span>${index + 1}</span>
          <div class="pochi-stop-heart">♥</div>
        </div>
      `,
      iconSize: [38, 46],
      iconAnchor: [19, 46],
      popupAnchor: [0, -42],
    });

    const marker = L.marker([place.latitude, place.longitude], {
      icon: placeIcon,
    }).addTo(map);

    marker.bindPopup(`
      <strong>${place.name}</strong>
      <br>
      <span>Điểm dừng ${index + 1}</span>
    `);

    selectedPlaceMarkers.push(marker);
  });
}

// Tạo la bàn có cảm biến phương hướng
const CompassControl = L.Control.extend({
  onAdd: function () {
    const compass = L.DomUtil.create("div", "compass-control");

    compass.innerHTML = `
            <div class="compass-arrow">▲</div>
            <div class="compass-label">N</div>
        `;

    const arrow = compass.querySelector(".compass-arrow");

    // Kiểm tra cảm biến la bàn
    let orientationDetected = false;
    let orientationListenerAdded = false;

    // Ngăn thao tác trên la bàn làm ảnh hưởng bản đồ
    L.DomEvent.disableClickPropagation(compass);

    // Nhấn la bàn để bật cảm biến
    compass.addEventListener("click", async () => {
      // Kiểm tra trình duyệt có hỗ trợ cảm biến không
      if (!("DeviceOrientationEvent" in window)) {
        alert("Thiết bị hoặc trình duyệt không hỗ trợ cảm biến la bàn!");
        return;
      }

      // Xin quyền cảm biến trên một số thiết bị
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        try {
          const permission = await DeviceOrientationEvent.requestPermission();

          if (permission !== "granted") {
            alert("Bạn chưa cấp quyền sử dụng la bàn!");
            return;
          }
        } catch (error) {
          alert("Không thể truy cập cảm biến la bàn!");
          return;
        }
      }

      // Chỉ đăng ký sự kiện một lần
      if (!orientationListenerAdded) {
        orientationListenerAdded = true;

        window.addEventListener("deviceorientation", (event) => {
          let heading = null;

          if (event.webkitCompassHeading !== undefined) {
            heading = event.webkitCompassHeading;
          } else if (event.absolute && event.alpha !== null) {
            heading = 360 - event.alpha;
          }

          if (heading !== null) {
            orientationDetected = true;
            arrow.style.transform = `rotate(${-heading}deg)`;
          }
        });
      }

      // Kiểm tra thiết bị có gửi dữ liệu cảm biến không
      setTimeout(() => {
        if (!orientationDetected) {
          alert(
            "Chưa nhận được dữ liệu cảm biến. Máy tính của bạn có thể không có cảm biến la bàn.",
          );
        }
      }, 2000);
    });

    return compass;
  },
});

// Thêm la bàn vào góc trên bên phải
map.addControl(
  new CompassControl({
    position: "topright",
  }),
);

// Lấy nút định vị
const myLocationButton = document.getElementById("my-location-button");

// Biến lưu vị trí người dùng
let userLocation = null;

// Biến lưu dấu định vị của Pochi
let userMarker = null;

// Khi nhấn nút định vị
myLocationButton.addEventListener("click", () => {
  // Kiểm tra trình duyệt có hỗ trợ định vị không
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Lấy tọa độ hiện tại
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        // Lưu tọa độ người dùng
        // Lưu tọa độ người dùng
        userLocation = [latitude, longitude];

        // Tạo biểu tượng linh vật Pochi
        const pochiIcon = L.icon({
          iconUrl: "/assets/characters/pochi.png",
          iconSize: [50, 60],
          iconAnchor: [25, 60],
          popupAnchor: [0, -55],
        });

        // Nếu đã có dấu định vị cũ thì xóa đi
        if (userMarker !== null) {
          map.removeLayer(userMarker);
        }

        // Tạo dấu định vị mới
        userMarker = L.marker(userLocation, {
          icon: pochiIcon,
        }).addTo(map);

        // Hiển thị thông tin khi nhấn vào Pochi
        userMarker.bindPopup("Bạn đang ở đây! ♡");

        // Đưa bản đồ đến vị trí người dùng
        map.setView(userLocation, 19);
      },

      (error) => {
        alert(
          "Không thể xác định vị trí của bạn. Vui lòng kiểm tra quyền truy cập vị trí!",
        );
      },
    );
  } else {
    alert("Trình duyệt của bạn không hỗ trợ định vị!");
  }
});
export default map;

// Chế độ bản đồ toàn màn hình
const fullscreenButton = document.getElementById("fullscreen-map-button");
const mapContainer = document.querySelector(".map-container");

fullscreenButton.addEventListener("click", () => {
  mapContainer.classList.toggle("map-fullscreen");

  setTimeout(() => {
    map.invalidateSize();
  }, 300);

  if (mapContainer.classList.contains("map-fullscreen")) {
    fullscreenButton.textContent = "✕";
    fullscreenButton.setAttribute("aria-label", "Đóng bản đồ toàn màn hình");
  } else {
    fullscreenButton.textContent = "⛶";
    fullscreenButton.setAttribute("aria-label", "Mở bản đồ toàn màn hình");
  }
});
