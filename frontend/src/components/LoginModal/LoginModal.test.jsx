import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginModal from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { demoUser } from "../../test/fixtures";

const openLogin = () =>
  renderWithProviders(<LoginModal />, {
    preloadedState: baseState({ modal: { ...baseState().modal, login: true } }),
  });

// The labels aren't linked to their inputs yet (A4), so find the inputs by type.
const credentialInput = () => document.querySelector('input[type="text"]');
const passwordInput = () => document.querySelector('input[type="password"]');

describe("LoginModal", () => {
  it("is hidden until the login modal is opened", () => {
    renderWithProviders(<LoginModal />, { preloadedState: baseState() });
    expect(screen.queryByRole("heading", { name: "Login" })).not.toBeInTheDocument();
  });

  it("logs in and closes on valid credentials", async () => {
    const user = userEvent.setup();
    const { store } = openLogin();
    await user.type(credentialInput(), "demo@demo.com");
    await user.type(passwordInput(), "password");
    await user.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => expect(store.getState().session.user).toEqual(demoUser));
    expect(store.getState().modal.login).toBe(false);
  });

  it("shows the server's error and stays open on bad credentials", async () => {
    const user = userEvent.setup();
    const { store } = openLogin();
    await user.type(credentialInput(), "demo@demo.com");
    await user.type(passwordInput(), "wrong");
    await user.click(screen.getByRole("button", { name: "Login" }));

    expect(await screen.findByText("The provided credentials were invalid.")).toBeInTheDocument();
    expect(store.getState().modal.login).toBe(true);
    expect(store.getState().session.user).toBeNull();
  });

  it("switches to the sign-up modal", async () => {
    const user = userEvent.setup();
    const { store } = openLogin();
    await user.click(screen.getByText(/Don't have an account yet\?/));
    expect(store.getState().modal).toMatchObject({ login: false, signup: true });
  });

  it("logs in as the demo user", async () => {
    const user = userEvent.setup();
    const { store } = openLogin();
    await user.click(screen.getByText("Login as Demo User"));
    await waitFor(() => expect(store.getState().session.user).toEqual(demoUser));
  });

  it("labels its inputs so they can be found by name (A4)", () => {
    openLogin();
    expect(screen.getByLabelText("Username or Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("makes the footer actions keyboard-reachable buttons or links (A1)", () => {
    openLogin();
    expect(screen.getByRole("button", { name: "Login as Demo User" })).toBeInTheDocument();
  });
});
