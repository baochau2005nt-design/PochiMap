import { Graph } from "./graph.js";

export const graph = new Graph();

// Thêm các đoạn đường mẫu
graph.addUndirectedEdge("A", "B", {
  distance: 2,
  travelTime: 5,
  trafficLevel: "normal",
});

graph.addUndirectedEdge("A", "C", {
  distance: 4,
  travelTime: 8,
  trafficLevel: "normal",
});

graph.addUndirectedEdge("B", "C", {
  distance: 1,
  travelTime: 3,
  trafficLevel: "normal",
});

graph.addUndirectedEdge("B", "D", {
  distance: 5,
  travelTime: 12,
  trafficLevel: "congested",
});

graph.addUndirectedEdge("C", "D", {
  distance: 2,
  travelTime: 4,
  trafficLevel: "normal",
});

graph.addUndirectedEdge("C", "E", {
  distance: 3,
  travelTime: 6,
  trafficLevel: "normal",
});

graph.addUndirectedEdge("D", "E", {
  distance: 1,
  travelTime: 3,
  trafficLevel: "normal",
});
