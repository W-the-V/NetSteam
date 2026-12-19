import { test, expect } from "@playwright/test";
import { signUpViaApi } from "./helpers.js";

test.describe("search", () => {
  test.beforeEach(async ({ page }) => {
    await signUpViaApi(page);
    await page.goto("/home");
    await page.getByRole("button", { name: "Search", exact: true }).click();
  });

  const searchBox = (page) => page.getByRole("searchbox", { name: "Search videos by title or genre" });
  const results = (page) => page.getByRole("region", { name: "Search results" });

  test("finds a video by title, case-insensitively", async ({ page }) => {
    await searchBox(page).fill("valHEIM");
    await expect(results(page)).toContainText('results found for "valHEIM"');
    await expect(results(page).getByRole("button", { name: "Valheim", exact: true })).toBeVisible();
  });

  test("finds videos by genre", async ({ page }) => {
    await searchBox(page).fill("RPG");
    await expect(results(page).getByRole("button").filter({ has: page.locator("img") }).first()).toBeVisible();
  });

  test("shows zero results for an unknown term", async ({ page }) => {
    await searchBox(page).fill("zzzz-no-such-game");
    await expect(results(page)).toContainText('0 Results for "zzzz-no-such-game"');
  });

  test("Escape closes the results", async ({ page }) => {
    await searchBox(page).fill("Valheim");
    await expect(results(page)).toBeVisible();
    await searchBox(page).press("Escape");
    await expect(results(page)).toBeHidden();
  });

  test("a result opens the video dialog", async ({ page }) => {
    await searchBox(page).fill("Valheim");
    await results(page).getByRole("button", { name: "Valheim", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Valheim details" })).toBeVisible();
  });
});
