import { test, expect } from "@playwright/test";
import { signUpViaApi, openVideo } from "./helpers.js";

const VIDEO = "Valheim";

test.describe("reviews", () => {
  test("write, edit and delete a review", async ({ page }) => {
    const account = await signUpViaApi(page);
    await page.goto("/home");
    let dialog = await openVideo(page, VIDEO);
    await expect(page).toHaveTitle(`${VIDEO} – NetSteam`);

    // Create
    await dialog.getByRole("button", { name: "Create Review" }).click();
    const form = dialog.getByRole("form", { name: `Your review of ${VIDEO}` });
    await form.getByRole("button", { name: "Not recommended" }).click();
    const text = `E2E review ${Date.now()}`;
    await form.getByLabel("Review text").fill(text);
    await form.getByRole("button", { name: "Post" }).click();

    const myReview = dialog.getByRole("article", { name: `Review by ${account.username}` });
    await expect(myReview).toContainText(text);
    await expect(myReview).toContainText("Not Recommended");

    // It was saved: still there after a reload.
    await page.reload();
    dialog = await openVideo(page, VIDEO);
    await expect(myReview).toContainText(text);

    // Edit
    await dialog.getByRole("button", { name: `Edit your review of ${VIDEO}` }).click();
    const editForm = dialog.getByRole("form", { name: `Your review of ${VIDEO}` });
    await editForm.getByRole("button", { name: "Recommended", exact: true }).click();
    await editForm.getByLabel("Review text").fill(`${text} (edited)`);
    await editForm.getByRole("button", { name: "Save" }).click();
    await expect(myReview).toContainText(`${text} (edited)`);
    await expect(myReview).toContainText("Recommended");

    // Delete
    await dialog.getByRole("button", { name: `Delete your review of ${VIDEO}` }).click();
    await expect(myReview).toHaveCount(0);
  });

  test("other users' reviews have no edit or delete buttons", async ({ page }) => {
    await signUpViaApi(page);
    await page.goto("/home");
    const dialog = await openVideo(page, VIDEO);
    // Seeded reviews exist, none written by this brand-new user.
    await expect(dialog.getByRole("article").first()).toBeVisible();
    await expect(dialog.getByRole("button", { name: /^Edit your review/ })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: /^Delete your review/ })).toHaveCount(0);
  });

  test("closing the dialog restores the page title", async ({ page }) => {
    await signUpViaApi(page);
    await page.goto("/home");
    const dialog = await openVideo(page, VIDEO);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveTitle("Home – NetSteam");
  });
});
