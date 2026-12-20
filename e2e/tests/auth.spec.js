import { test, expect } from "@playwright/test";
import { newAccount, logOut } from "./helpers.js";

test.describe("accounts", () => {
  test("sign up from the splash page, log out, and log back in", async ({ page }) => {
    const account = newAccount("signup");
    await page.goto("/");

    // "Get started" carries the email into the sign-up dialog.
    await page.getByRole("textbox", { name: "Email address" }).fill(account.email);
    await page.getByRole("button", { name: "Get started" }).click();
    const signUp = page.getByRole("dialog", { name: "Sign up" });
    await expect(signUp.getByLabel("Email")).toHaveValue(account.email);
    await signUp.getByLabel("Username").fill(account.username);
    await signUp.getByLabel("Password", { exact: true }).fill(account.password);
    await signUp.getByLabel("Confirm Password").fill(account.password);
    await signUp.getByRole("button", { name: "Sign Up" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await logOut(page);

    await page.getByRole("button", { name: "Log in", exact: true }).click();
    const login = page.getByRole("dialog", { name: "Login" });
    await login.getByLabel("Username or Email").fill(account.username);
    await login.getByLabel("Password").fill(account.password);
    await login.getByRole("button", { name: "Login", exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("session survives a page reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Try the demo account" }).click();
    await expect(page).toHaveURL(/\/home$/);
    await page.reload();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("button", { name: "Account menu" })).toBeVisible();
  });

  test("wrong password shows an error and stays logged out", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    const login = page.getByRole("dialog", { name: "Login" });
    await login.getByLabel("Username or Email").fill("demo@demo.com");
    await login.getByLabel("Password").fill("not-the-password");
    await login.getByRole("button", { name: "Login", exact: true }).click();
    await expect(login.getByRole("alert")).toContainText(/./);
    await expect(page).toHaveURL(/\/$/);
  });

  test("sign-up form rejects mismatched passwords", async ({ page }) => {
    const account = newAccount("mismatch");
    await page.goto("/");
    await page.getByRole("button", { name: "Get started" }).click();
    const signUp = page.getByRole("dialog", { name: "Sign up" });
    await signUp.getByLabel("Email").fill(account.email);
    await signUp.getByLabel("Username").fill(account.username);
    await signUp.getByLabel("Password", { exact: true }).fill(account.password);
    await signUp.getByLabel("Confirm Password").fill(`${account.password}x`);
    await signUp.getByRole("button", { name: "Sign Up" }).click();
    await expect(signUp.getByText("Passwords must match")).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });

  test("duplicate username is rejected by the server", async ({ page }) => {
    const account = newAccount("dupe");
    await page.goto("/");
    await page.getByRole("button", { name: "Get started" }).click();
    const signUp = page.getByRole("dialog", { name: "Sign up" });
    await signUp.getByLabel("Email").fill(account.email);
    await signUp.getByLabel("Username").fill("demoUser");
    await signUp.getByLabel("Password", { exact: true }).fill(account.password);
    await signUp.getByLabel("Confirm Password").fill(account.password);
    await signUp.getByRole("button", { name: "Sign Up" }).click();
    await expect(signUp.getByText("That username is already taken.")).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
});
