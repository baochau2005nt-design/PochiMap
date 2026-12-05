import { dijkstra } from "./dijkstra.js";

// Kiểm tra tìm đường ngắn nhất theo khoảng cách
const distanceResult = dijkstra(1, 3, "distance");

console.log("Kết quả tìm đường ngắn nhất:");
console.log(distanceResult);

// Kiểm tra tìm đường nhanh nhất theo thời gian
const timeResult = dijkstra(1, 3, "time");

console.log("Kết quả tìm đường nhanh nhất:");
console.log(timeResult);
