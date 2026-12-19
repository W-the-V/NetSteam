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
    // `npm run test:coverage`. CI fails if coverage drops below these floors
    // (set a few points under the measured 90% statements / 88% branches).
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/test/**", "src/**/*.test.{js,jsx}", "src/main.jsx"],
      reporter: ["text-summary", "html", "lcov"],
      thresholds: { statements: 87, branches: 85, functions: 85, lines: 87 },
    },
  },
});
