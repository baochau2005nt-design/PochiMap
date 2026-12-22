import { defineConfig } from "vite";

export default defineConfig({
  // Đường dẫn triển khai trên GitHub Pages
  base: "/PochiMap/",

  // Cấu hình máy chủ phát triển
  server: {
    host: true,
    port: 5173,
  },

  // Cấu hình bản phát hành
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
