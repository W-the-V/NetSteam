import { defineConfig } from "vitest/config";

// Backend tests run against a real PostgreSQL database (see test/globalSetup.mjs).
// Test files share that database, so they run one at a time.
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.mjs"],
    globalSetup: ["./test/globalSetup.mjs"],
    setupFiles: ["./test/setup.mjs"],
    fileParallelism: false,
    // Set before the app loads config/index.js. Values already in the
    // environment win over backend/.env, so tests never use the dev secret.
    env: {
      NODE_ENV: "test",
      JWT_SECRET: "test-secret",
      JWT_EXPIRES_IN: "3600",
      // Tests sign up and fail logins far more often than a person would.
      // The limiter itself is tested with low limits in security.test.mjs.
      LOGIN_RATE_LIMIT: "1000",
      SIGNUP_RATE_LIMIT: "1000",
    },
    testTimeout: 20000,
    hookTimeout: 60000,
    // `npm run test:coverage`. CI fails if coverage drops below these floors
    // (set a few points under the measured 91% statements / 82% branches).
    coverage: {
      provider: "v8",
      include: ["app.js", "bin/www", "config/**", "routes/**", "utils/**", "db/models/**"],
      reporter: ["text-summary", "html", "lcov"],
      thresholds: { statements: 88, branches: 78, functions: 85, lines: 89 },
    },
  },
});
