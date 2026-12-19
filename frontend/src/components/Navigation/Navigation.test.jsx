import React from "react";
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Navigation from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { demoUser, videoObj, genres, pictures } from "../../test/fixtures";
import { server, http, HttpResponse } from "../../test/server";

function NavigationWithSearch({ initialTerm = "" }) {
  const [searchTerm, setSearchTerm] = React.useState(initialTerm);
  const [searchState, setSearchState] = React.useState(false);
  return (
    <Navigation
      isLoaded
      searchTerm={searchTerm}
      setSearchTerm={setSearchTerm}
      searchState={searchState}
      setSearchState={setSearchState}
    />
  );
}

const loggedInState = () =>
  baseState({
    session: { user: demoUser },
    home: { videos: videoObj, genres },
    profile: { pictures },
  });

describe("Navigation", () => {
  it("shows Login and Demo when logged out", () => {
    renderWithProviders(<NavigationWithSearch />, { preloadedState: baseState() });
    expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Demo" })).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/search/i)).not.toBeInTheDocument();
  });

  it("opens the login modal", async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<NavigationWithSearch />, { preloadedState: baseState() });
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(store.getState().modal.login).toBe(true);
  });

  it("logs in as the demo user", async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<NavigationWithSearch />, { preloadedState: baseState() });
    await user.click(screen.getByRole("button", { name: "Demo" }));
    await waitFor(() => expect(store.getState().session.user).toEqual(demoUser));
  });

  it("shows the search box and avatar when logged in", () => {
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    expect(screen.getByPlaceholderText("Type to search by title or genre")).toBeInTheDocument();
    expect(document.querySelector(".profilePictureNav")).toHaveAttribute("src", pictures[1].imageLink);
  });

  it.each([
    ["alpha", 1],
    ["rpg", 1],
    ["a", 2],
    ["zzz", 0],
  ])('searching "%s" by title or genre finds %i result(s)', async (term, count) => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    await user.type(screen.getByPlaceholderText("Type to search by title or genre"), term);
    const text = count ? `${count} results found for "${term}"` : `0 Results for "${term}"`;
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("opens the profile menu on hover and closes it when the pointer leaves (B4)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    const menu = document.querySelector(".dropDownOuterShell");
    expect(menu).toHaveClass("hiddenComment");
    await user.hover(document.querySelector(".userNameShell"));
    expect(menu).not.toHaveClass("hiddenComment");
    expect(document.querySelector(".userNameShell")).toHaveClass("active");

    // Moving to About swaps menus.
    await user.hover(screen.getByRole("button", { name: "About" }));
    expect(menu).toHaveClass("hiddenComment");
    expect(document.querySelector(".abtDropDownOuterShell")).not.toHaveClass("hiddenComment");
    // Into the menu, then out of it.
    await user.hover(document.querySelector(".abtDropDownOuterShell"));
    await user.unhover(document.querySelector(".abtDropDownOuterShell"));
    expect(document.querySelector(".abtDropDownOuterShell")).toHaveClass("hiddenComment");
  });

  it("logs out from the profile menu without errors (B4)", async () => {
    const user = userEvent.setup();
    const { store } = renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    await user.hover(document.querySelector(".userNameShell"));
    await user.click(screen.getByText("Log Out"));
    await waitFor(() => expect(store.getState().session.user).toBeNull());
    // Logging out unmounts the avatar and its menu without errors.
    expect(document.querySelector(".dropDownOuterShell")).toBeNull();
    expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
  });

  it("widens the search box while searching and clears it when closed", async () => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    const box = document.querySelector(".searchBtnShell");
    await user.type(screen.getByPlaceholderText("Type to search by title or genre"), "beta");
    expect(box).toHaveClass("active");
    await user.click(document.querySelector(".searchIcoShell"));
    expect(box).not.toHaveClass("active");
    expect(screen.getByPlaceholderText("Type to search by title or genre")).toHaveValue("");
  });

  it("opens the login modal when the demo login fails (B10)", async () => {
    server.use(http.post("/api/session", () => HttpResponse.json({ errors: ["Too many"] }, { status: 429 })));
    const user = userEvent.setup();
    const { store } = renderWithProviders(<NavigationWithSearch />, { preloadedState: baseState() });
    await user.click(screen.getByRole("button", { name: "Demo" }));
    await waitFor(() => expect(store.getState().modal.login).toBe(true));
  });

  it("is a single home link, not a button inside a link (B17)", () => {
    renderWithProviders(<NavigationWithSearch />, { preloadedState: baseState() });
    const home = screen.getByRole("link", { name: "NetSteam home" });
    expect(home.querySelector("button")).toBeNull();
  });

  it("opens the account menu from the keyboard and closes it with Escape (A2)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    const button = screen.getByRole("button", { name: "Account menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");

    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Profile" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Log Out" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes a menu when focus tabs out of it (A2)", async () => {
    const user = userEvent.setup();
    // The page's content follows the header, as in the app.
    renderWithProviders(
      <>
        <NavigationWithSearch />
        <button type="button">Page content</button>
      </>,
      { preloadedState: loggedInState() }
    );
    const about = screen.getByRole("button", { name: "About" });
    about.focus();
    await user.keyboard("{Enter}");
    expect(about).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /Wiki/ })).toHaveFocus();
    await user.tab();
    await user.tab();
    await user.tab(); // past LinkedIn, out of the menu
    expect(screen.getByRole("button", { name: "Page content" })).toHaveFocus();
    expect(about).toHaveAttribute("aria-expanded", "false");
  });

  it("opens the menu on click and keeps it open until dismissed (A2)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    const button = screen.getByRole("button", { name: "Account menu" });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("opens search from its button and closes it with Escape (A1, A6)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<NavigationWithSearch />, { preloadedState: loggedInState() });
    await user.click(screen.getByRole("button", { name: "Search" }));
    const box = screen.getByRole("searchbox", { name: "Search videos by title or genre" });
    expect(box).toHaveFocus();
    // Regression: a Phase 6 rename changed this class and unstyled the box.
    expect(box).toHaveClass("searchInputBox");
    await user.keyboard("alpha");
    expect(await screen.findByRole("region", { name: "Search results" })).toBeInTheDocument();
    expect(screen.getByText('1 results found for "alpha"')).toHaveAttribute("aria-live", "polite");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Search results" })).not.toBeInTheDocument();
    expect(box).toHaveValue("");
  });
});
