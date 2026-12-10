import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the Vite server (port 3000) forwards API calls and backend
// static images to the Express server (port 5000). In production Express
// serves frontend/dist itself, so no proxy is involved.
const backend = "http://localhost:5000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
    proxy: {
      "/api": { target: backend, changeOrigin: true },
      "/images": { target: backend, changeOrigin: true },
    },
  },
  build: {
    outDir: "dist",
  },
  // Vitest (npm test). Components run in jsdom; API calls are answered by
  // MSW handlers in src/test/server.js, so no backend is needed.
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000/" } },
    setupFiles: ["./src/test/setup.js"],
    include: ["src/**/*.test.{js,jsx}"],
    restoreMocks: true,
  },
});
