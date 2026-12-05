import { fetchRoadNetwork } from "../data/osm.js";

// Khu vực kiểm tra nhỏ tại TP. Hồ Chí Minh
const south = 10.76;
const west = 106.657;
const north = 10.766;
const east = 106.664;

// Lấy dữ liệu đường phố
async function testOSM() {
  try {
    console.log("PochiMap đang lấy dữ liệu OpenStreetMap...");

    const elements = await fetchRoadNetwork(south, west, north, east);

    // Đếm số nút và số tuyến đường
    const nodes = elements.filter((element) => element.type === "node");

    const ways = elements.filter((element) => element.type === "way");

    console.log("Lấy dữ liệu OSM thành công!");
    console.log("Tổng số nút:", nodes.length);
    console.log("Tổng số tuyến đường:", ways.length);
    console.log("Dữ liệu mẫu:", elements.slice(0, 5));
  } catch (error) {
    console.error("Không thể kiểm tra dữ liệu OSM:", error);
  }
}

testOSM();
