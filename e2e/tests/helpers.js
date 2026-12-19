import { expect } from "@playwright/test";

// A unique, valid account for one test (usernames: 4-30 chars, no "@").
export function newAccount(prefix = "e2e") {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    email: `${prefix}-${id}@example.test`,
    username: `${prefix}_${id}`.slice(0, 30),
    password: `Pw-${id}-long`,
  };
}

// Reads the XSRF-TOKEN cookie the server sets on page loads.
async function xsrfToken(context) {
  const cookies = await context.cookies();
  return cookies.find((c) => c.name === "XSRF-TOKEN")?.value;
}

// Signs up through the API (faster than the UI) and leaves the browser
// context logged in as the new user. Returns the account.
export async function signUpViaApi(page, account = newAccount()) {
  await page.goto("/");
  const token = await xsrfToken(page.context());
  expect(token, "XSRF-TOKEN cookie after loading /").toBeTruthy();
  const res = await page.request.post("/api/users", {
    data: account,
    headers: { "XSRF-Token": token },
  });
  expect(res.status(), await res.text()).toBe(200);
  return account;
}

// Logs in as the seeded demo user with the header's Demo button.
export async function demoLogin(page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
}

export async function logOut(page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Log Out" }).click();
  await expect(page.getByRole("button", { name: "Login", exact: true })).toBeVisible();
}

// Opens a video's detail dialog by searching for its exact title.
export async function openVideo(page, title) {
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search videos by title or genre" }).fill(title);
  const results = page.getByRole("region", { name: "Search results" });
  await results.getByRole("button", { name: title, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: `${title} details` });
  await expect(dialog).toBeVisible();
  return dialog;
}

// Collects console errors and CSP violations so a test can assert there are none.
export function watchPageErrors(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}
