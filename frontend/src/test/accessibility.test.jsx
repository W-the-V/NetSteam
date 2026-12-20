// Phase 6: automated accessibility checks (axe-core) for each screen and
// dialog, plus keyboard behavior that the component tests don't cover.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import FocusModal from "../components/FocusModal";
import Profile from "../components/Profile";
import CommentForm from "../components/CommentForm";
import Carousel from "../components/Carousel";
import { renderWithProviders, baseState } from "./render";
import { server, http, HttpResponse } from "./server";
import { axeViolations, COMPONENT_ONLY } from "./axe";
import { demoUser, videoObj, genres, pictures, reviewObj } from "./fixtures";

const noop = () => {};
const loggedIn = (overrides = {}) =>
  baseState({
    session: { user: demoUser },
    home: { videos: videoObj, genres },
    profile: { pictures },
    ...overrides,
  });

describe("axe: no accessibility violations", () => {
  it("on the splash page", async () => {
    server.use(http.get("/api/session", () => HttpResponse.json({ user: null })));
    renderWithProviders(<App />);
    await screen.findByRole("heading", { level: 1 });
    expect(await axeViolations()).toEqual([]);
  });

  it("on the home page", async () => {
    server.use(http.get("/api/session", () => HttpResponse.json({ user: demoUser })));
    renderWithProviders(<App />, { route: "/home" });
    await screen.findAllByRole("button", { name: "Alpha Quest" });
    expect(await axeViolations()).toEqual([]);
  });

  it("with search results open", async () => {
    const user = userEvent.setup();
    server.use(http.get("/api/session", () => HttpResponse.json({ user: demoUser })));
    renderWithProviders(<App />, { route: "/home" });
    await screen.findAllByRole("button", { name: "Alpha Quest" });
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.keyboard("alpha");
    await screen.findByRole("region", { name: "Search results" });
    expect(await axeViolations()).toEqual([]);
  });

  it("in the login and sign-up dialogs", async () => {
    const user = userEvent.setup();
    server.use(http.get("/api/session", () => HttpResponse.json({ user: null })));
    renderWithProviders(<App />);
    await user.click(await screen.findByRole("button", { name: "Log in" }));
    await screen.findByRole("dialog", { name: "Login" });
    expect(await axeViolations()).toEqual([]);

    await user.click(screen.getByRole("button", { name: /Sign Up/ }));
    await screen.findByRole("dialog", { name: "Sign up" });
    expect(await axeViolations()).toEqual([]);
  });

  it("in the video dialog, with the review form open", async () => {
    const user = userEvent.setup();
    renderWithProviders(<FocusModal setSearchTerm={noop} setSearchState={noop} />, {
      preloadedState: loggedIn({
        modal: { ...baseState().modal, focus: { status: true, id: 1 } },
        reviews: reviewObj,
      }),
    });
    expect(await axeViolations(document.body, { rules: COMPONENT_ONLY })).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Create Review" }));
    expect(await axeViolations(document.body, { rules: COMPONENT_ONLY })).toEqual([]);
  });

  it("in the profile dialog", async () => {
    renderWithProviders(<Profile />, {
      preloadedState: loggedIn({ modal: { ...baseState().modal, profile: true } }),
    });
    await screen.findByRole("dialog", { name: "Edit profile" });
    expect(await axeViolations(document.body, { rules: COMPONENT_ONLY })).toEqual([]);
  });
});

describe("keyboard and screen-reader behavior", () => {
  it("has a skip link to the main content (A10)", async () => {
    server.use(http.get("/api/session", () => HttpResponse.json({ user: null })));
    renderWithProviders(<App />);
    const skip = screen.getByRole("link", { name: "Skip to content" });
    expect(skip).toHaveAttribute("href", "#main");
    expect(document.getElementById("main").tagName).toBe("MAIN");
  });

  it("sets the tab title per page and per open video (A11)", async () => {
    server.use(http.get("/api/session", () => HttpResponse.json({ user: null })));
    renderWithProviders(<App />);
    await waitFor(() => expect(document.title).toBe("Video game trailers – NetSteam"));
  });

  it("names the open video in the tab title (A11)", () => {
    renderWithProviders(<FocusModal setSearchTerm={noop} setSearchState={noop} />, {
      preloadedState: loggedIn({ modal: { ...baseState().modal, focus: { status: true, id: 1 } } }),
    });
    expect(document.title).toBe("Alpha Quest – NetSteam");
  });

  it("labels the carousel's paging buttons (A6)", () => {
    renderWithProviders(<Carousel title="Action" videos={Object.values(videoObj)} />, {
      preloadedState: loggedIn(),
    });
    expect(screen.getByRole("button", { name: "Previous Action videos" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next Action videos" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Action" })).toBeInTheDocument();
  });

  it("shows the recommend choice as pressed toggle buttons, not color alone (A9)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CommentForm onSubmit={noop} onCancel={noop} />, { preloadedState: baseState() });
    // The text box is labelled and gets focus when the form opens.
    expect(screen.getByLabelText("Review text")).toHaveFocus();
    const yes = screen.getByRole("button", { name: "Recommended" });
    const no = screen.getByRole("button", { name: "Not recommended" });
    expect(yes).toHaveAttribute("aria-pressed", "true");
    await user.click(no);
    expect(no).toHaveAttribute("aria-pressed", "true");
    expect(yes).toHaveAttribute("aria-pressed", "false");
  });

  it("announces review form errors and links them to the text box (A8)", async () => {
    const user = userEvent.setup();
    const reject = () => Promise.reject({ data: { errors: ["Review text is required."] } });
    renderWithProviders(<CommentForm onSubmit={reject} />, { preloadedState: baseState() });
    await user.type(screen.getByLabelText("Review text"), "x");
    await user.click(screen.getByRole("button", { name: "Post" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Review text is required.");
    expect(screen.getByLabelText("Review text")).toHaveAttribute("aria-describedby", alert.id);
  });

  it("moves focus to Create Review after a review is deleted", async () => {
    const user = userEvent.setup();
    server.use(
      http.delete("/api/reviews/:id", ({ params }) =>
        HttpResponse.json({ reviewObj: [], reviewId: Number(params.id), videoId: 1 })
      )
    );
    const ownReview = { ...reviewObj[501], id: 900, userId: demoUser.id, User: { ...demoUser } };
    renderWithProviders(<FocusModal setSearchTerm={noop} setSearchState={noop} />, {
      preloadedState: loggedIn({
        modal: { ...baseState().modal, focus: { status: true, id: 1 } },
        reviews: { 900: ownReview },
      }),
    });
    await user.click(screen.getByRole("button", { name: "Delete your review of Alpha Quest" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Create Review" })).toHaveFocus());
  });

  it("returns focus to Edit when an edit is cancelled", async () => {
    const user = userEvent.setup();
    const ownReview = { ...reviewObj[501], id: 900, userId: demoUser.id, User: { ...demoUser } };
    renderWithProviders(<FocusModal setSearchTerm={noop} setSearchState={noop} />, {
      preloadedState: loggedIn({
        modal: { ...baseState().modal, focus: { status: true, id: 1 } },
        reviews: { 900: ownReview },
      }),
    });
    await user.click(screen.getByRole("button", { name: "Edit your review of Alpha Quest" }));
    expect(screen.getByLabelText("Review text")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Edit your review of Alpha Quest" })).toHaveFocus();
  });

  it("lets keyboard users pick a profile picture (A1)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Profile />, {
      preloadedState: loggedIn({ modal: { ...baseState().modal, profile: true } }),
    });
    const group = await screen.findByRole("group", { name: "Select Profile Picture" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
    buttons[1].focus();
    await user.keyboard("{Enter}");
    expect(buttons[1]).toHaveAttribute("aria-pressed", "true");
    expect(buttons[0]).toHaveAttribute("aria-pressed", "false");
  });
});

