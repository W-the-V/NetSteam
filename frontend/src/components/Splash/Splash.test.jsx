import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Splash from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { demoUser } from "../../test/fixtures";
import { server, http, HttpResponse } from "../../test/server";

describe("Splash", () => {
  it("shows the pitch and the sign-up bar", () => {
    renderWithProviders(<Splash />, { preloadedState: baseState() });
    expect(
      screen.getByRole("heading", { level: 1, name: "Your next favorite game starts with a trailer." })
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Email address" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get started" })).toBeInTheDocument();
  });

  it("carries the email into the sign-up dialog", async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<Splash />, { preloadedState: baseState() });
    await user.type(screen.getByRole("textbox", { name: "Email address" }), "new@example.com");
    await user.click(screen.getByRole("button", { name: "Get started" }));
    expect(store.getState().modal.signup).toBe(true);
    expect(screen.getByLabelText("Email")).toHaveValue("new@example.com");
  });

  it("opens the login dialog", async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<Splash />, { preloadedState: baseState() });
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(store.getState().modal.login).toBe(true);
    expect(store.getState().modal.signup).toBe(false);
  });

  it("logs in as the demo user", async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<Splash />, { preloadedState: baseState() });
    await user.click(screen.getByRole("button", { name: "Try the demo account" }));
    await waitFor(() => expect(store.getState().session.user).toEqual(demoUser));
  });

  it("opens the login dialog when the demo login fails (B10)", async () => {
    server.use(http.post("/api/session", () => HttpResponse.json({ errors: ["Too many"] }, { status: 429 })));
    const user = userEvent.setup();
    const { store } = renderWithProviders(<Splash />, { preloadedState: baseState() });
    await user.click(screen.getByRole("button", { name: "Try the demo account" }));
    await waitFor(() => expect(store.getState().modal.login).toBe(true));
  });
});
