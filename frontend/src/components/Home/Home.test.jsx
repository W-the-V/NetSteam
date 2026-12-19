import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Routes, Route } from "react-router";
import Home from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { demoUser } from "../../test/fixtures";
import { setVideoStats } from "../../store/videos";
import { server, http, HttpResponse } from "../../test/server";

const noop = () => {};
const renderHome = (state = baseState({ session: { user: demoUser } })) =>
  renderWithProviders(
    <Routes>
      <Route path="/" element={<div>splash page</div>} />
      <Route
        path="/home"
        element={<Home setSearchTerm={noop} setSearchState={noop} />}
      />
    </Routes>,
    { preloadedState: state, route: "/home" }
  );

describe("Home", () => {
  it("redirects to the splash page when logged out", () => {
    renderHome(baseState());
    expect(screen.getByText("splash page")).toBeInTheDocument();
  });

  it("loads videos and shows a Trending row plus one row per genre", async () => {
    const { store } = renderHome();
    await waitFor(() => expect(Object.keys(store.getState().home.videos)).toHaveLength(2));
    const rowTitles = [...document.querySelectorAll(".carouselTitle")].map((el) => el.textContent);
    expect(rowTitles).toEqual(["Trending", "Action", "RPG"]);
  });

  it("features the first trending video (10+ reviews) in the header", async () => {
    renderHome();
    // Title appears in the header; the player gets that video's link.
    await waitFor(() => expect(document.querySelector(".homeFocusShell .focusTitle")).toHaveTextContent("Alpha Quest"));
    expect(screen.getAllByTestId("player")[0]).toHaveAttribute("data-src", "https://www.youtube.com/watch?v=video1");
    expect(screen.getByText("(10 Reviews)")).toBeInTheDocument();
    // 5 of 10 reviews positive = 0.5, which the app labels "Mostly Positive".
    expect(screen.getByText("Mostly Positive", { exact: false })).toBeInTheDocument();
  });

  it("opens a video's detail modal and loads its reviews when its thumbnail is clicked", async () => {
    const user = userEvent.setup();
    const { store } = renderHome();
    await waitFor(() => expect(document.querySelectorAll(".slide").length).toBeGreaterThan(0));
    await user.click(document.querySelector(".slide"));
    expect(store.getState().modal.focus).toEqual({ status: true, id: 1 });
    await waitFor(() => expect(Object.keys(store.getState().reviews)).toHaveLength(1));
  });

  it("updates the header score and Trending row when a review changes (B8)", async () => {
    const { store } = renderHome();
    await waitFor(() => expect(screen.getByText("(10 Reviews)")).toBeInTheDocument());

    // A new review on the featured video updates its header immediately.
    store.dispatch(setVideoStats(1, { reviewCount: 11, positiveCount: 11 }));
    expect(await screen.findByText("(11 Reviews)")).toBeInTheDocument();
    expect(screen.getByText("Overwhelmingly Positive", { exact: false })).toBeInTheDocument();

    // Beta Saga reaching 10+ reviews joins the Trending row.
    store.dispatch(setVideoStats(2, { reviewCount: 12, positiveCount: 0 }));
    await waitFor(() => expect(document.querySelectorAll(".carouselOuterShell")[0].querySelectorAll(".slide")).toHaveLength(2));
  });

  it("shows a fallback image when a thumbnail fails to load (B1)", async () => {
    const { fireEvent } = await import("@testing-library/react");
    renderHome();
    await waitFor(() => expect(document.querySelectorAll(".slide").length).toBeGreaterThan(0));
    const slide = document.querySelector(".slide img");
    fireEvent.error(slide);
    expect(slide).toHaveAttribute("src", "/thumbnail-unavailable.svg");
  });

  it("says so when the videos can't be loaded (B10)", async () => {
    server.use(http.get("/api/home", () => HttpResponse.json({}, { status: 500 })));
    renderHome();
    expect(await screen.findByText("Videos couldn't be loaded. Please reload the page.")).toBeInTheDocument();
  });

  it("lets keyboard users open a video from its thumbnail (A1)", async () => {
    renderHome();
    expect(await screen.findAllByRole("button", { name: /Alpha Quest/ })).not.toHaveLength(0);
  });
});
