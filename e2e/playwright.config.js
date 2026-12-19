import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run in a real browser against a running NetSteam server:
//   - in CI: the production Docker image, booted against a seeded Postgres
//   - after a deploy: the live site (only the read-only @smoke tests)
//   - locally: whatever E2E_BASE_URL points at (default http://localhost:8080)
const baseURL = process.env.E2E_BASE_URL || "http://localhost:8080";
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: "./tests",
  // Each test that writes data signs up its own user, so tests can run in parallel.
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [["github"], ["html", { open: "never" }], ["list"]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    {
      // Narrow screens: the read-only smoke checks only.
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
      grep: /@smoke/,
    },
  ],
});
