import { test, expect } from "@playwright/test";
import { demoLogin, logOut, watchPageErrors } from "./helpers.js";

// @smoke tests only read data, so they are safe to run against production
// after every deploy (azure-deploy.yml) as well as in CI.

test.describe("@smoke", () => {
  test("splash page loads without errors", async ({ page }) => {
    const errors = watchPageErrors(page);
    await page.goto("/");
    await expect(page).toHaveTitle("Video game trailers – NetSteam");
    await expect(
      page.getByRole("heading", { name: "Video game trailers, information, discussion, and more." })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Login", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Demo", exact: true })).toBeVisible();
    expect(errors, "console errors / CSP violations").toEqual([]);
  });

  test("API serves the seeded catalog", async ({ request }) => {
    const res = await request.get("/api/home");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(Object.keys(body.videoObj).length).toBeGreaterThan(0);
    expect(body.genres.length).toBeGreaterThan(0);
  });

  test("security and caching headers are set", async ({ request, baseURL }) => {
    const page = await request.get("/");
    const headers = page.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    if (baseURL.startsWith("https://")) {
      expect(headers["strict-transport-security"]).toBeTruthy();
    }

    // Vite's content-hashed assets are cached for a year.
    const html = await page.text();
    const asset = html.match(/\/assets\/[^"]+\.js/)?.[0];
    expect(asset, "hashed JS asset in index.html").toBeTruthy();
    const assetRes = await request.get(asset);
    expect(assetRes.ok()).toBeTruthy();
    expect(assetRes.headers()["cache-control"]).toContain("immutable");
  });

  test("logged-out visitors are sent from /home to the splash page", async ({ page }) => {
    await page.goto("/home");
    await expect(page).toHaveURL(/\/$/);
  });

  test("demo user can log in, browse and log out", async ({ page }) => {
    const errors = watchPageErrors(page);
    await demoLogin(page);
    await expect(page).toHaveTitle("Home – NetSteam");
    await expect(page.getByRole("region", { name: "Featured video" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Trending" })).toBeVisible();
    // At least one genre row with thumbnails
    const survival = page.getByRole("region", { name: "Survival" });
    await expect(survival).toBeVisible();
    await expect(survival.getByRole("button").first()).toBeVisible();
    await logOut(page);
    await expect(page).toHaveURL(/\/$/);
    const csp = errors.filter((e) => /Content Security Policy/i.test(e));
    expect(csp, "CSP violations").toEqual([]);
  });
});
