import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FocusModal from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { server, http, HttpResponse } from "../../test/server";
import { alice, demoUser, videoObj, genres, pictures, reviewObj } from "../../test/fixtures";
import { formatReviewDate } from "../../utils/formatDate";

const noop = () => {};
const renderFocus = ({ user = demoUser, picturesLoaded = true, reviews = reviewObj } = {}) =>
  renderWithProviders(<FocusModal setSearchTerm={noop} setSearchState={noop} />, {
    preloadedState: baseState({
      session: { user },
      modal: { ...baseState().modal, focus: { status: true, id: 1 } },
      home: { videos: videoObj, genres },
      reviews,
      profile: { pictures: picturesLoaded ? pictures : {} },
    }),
  });

const review = (id, overrides = {}) => ({ ...reviewObj[501], id, ...overrides });

describe("FocusModal", () => {
  it("shows the video's details and its reviews", () => {
    renderFocus();
    expect(screen.getAllByText("Alpha Quest").length).toBeGreaterThan(0);
    expect(screen.getByText("Alice likes Alpha")).toBeInTheDocument();
    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByText("3 reviews")).toBeInTheDocument();
    expect(screen.getAllByText("Recommended").length).toBeGreaterThan(0);
  });

  it("shows Edit and Delete only on the logged-in user's own reviews", () => {
    renderFocus({ user: demoUser });
    expect(screen.queryByRole("button", { name: /^Edit your review/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Delete your review/ })).not.toBeInTheDocument();
  });

  it("shows Edit and Delete on the author's review", () => {
    renderFocus({ user: alice });
    expect(screen.getByRole("button", { name: /^Edit your review/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Delete your review/ })).toBeInTheDocument();
  });

  it("renders reviews before profile pictures have loaded, using the review's own picture (B2)", () => {
    renderFocus({ picturesLoaded: false });
    expect(screen.getByText("Alice likes Alpha")).toBeInTheDocument();
    expect(document.querySelector(".userProfileImg")).toHaveAttribute("src", pictures[2].imageLink);
  });

  it("shows the review date in the viewer's locale and time zone (B9)", () => {
    const iso = "2026-03-04T12:15:00.000Z";
    renderFocus({ reviews: { 501: review(501, { updatedAt: iso }) } });
    expect(screen.getByText(formatReviewDate(iso))).toBeInTheDocument();
  });

  it("renders no hidden edit forms (O4)", () => {
    renderFocus({ user: alice, reviews: { 501: review(501), 502: review(502, { body: "Second" }) } });
    expect(document.querySelectorAll("form")).toHaveLength(0);
  });

  it("creates a review and closes the form", async () => {
    let body;
    server.use(
      http.post("/api/reviews/video/:videoId", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ reviewObj: { ...reviewObj, 600: review(600, { body: "Brand new", userId: demoUser.id }) } });
      })
    );
    const user = userEvent.setup();
    const { store } = renderFocus();
    await user.click(screen.getByRole("button", { name: "Create Review" }));
    await user.click(document.querySelector(".addDown"));
    await user.type(document.querySelector("textarea"), "Brand new");
    await user.click(screen.getByRole("button", { name: "Post" }));

    await waitFor(() => expect(screen.getByText("Brand new")).toBeInTheDocument());
    expect(body).toEqual({ recommend: false, score: 0, commentText: "Brand new" });
    expect(store.getState().modal.comment).toBe(false);
    expect(store.getState().home.videos[1]).toMatchObject({ reviewCount: 2 });
  });

  it("shows the server's validation errors in the form and keeps it open (B10)", async () => {
    server.use(
      http.post("/api/reviews/video/:videoId", () =>
        HttpResponse.json({ errors: ["Reviews must be 1 to 2000 characters."] }, { status: 400 })
      )
    );
    const user = userEvent.setup();
    const { store } = renderFocus();
    await user.click(screen.getByRole("button", { name: "Create Review" }));
    await user.type(document.querySelector("textarea"), " ");
    await user.click(screen.getByRole("button", { name: "Post" }));
    expect(await screen.findByText("Reviews must be 1 to 2000 characters.")).toBeInTheDocument();
    expect(store.getState().modal.comment).toBe(true);
  });

  it("edits a review in place with its current values, one form at a time (B5)", async () => {
    let body;
    server.use(
      http.post("/api/reviews/:id", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ reviewObj: { 501: review(501, { body: "Edited", recommended: false, score: 0 }) } });
      })
    );
    const user = userEvent.setup();
    renderFocus({ user: alice });
    await user.click(screen.getByRole("button", { name: /^Edit your review/ }));

    expect(document.querySelectorAll("form")).toHaveLength(1);
    const textarea = document.querySelector("textarea");
    expect(textarea).toHaveValue("Alice likes Alpha");
    expect(document.querySelector(".addUp")).toHaveClass("active");

    await user.click(document.querySelector(".addDown"));
    expect(document.querySelector(".addDown")).toHaveClass("active");
    expect(document.querySelector(".addUp")).not.toHaveClass("active");
    await user.clear(textarea);
    await user.type(textarea, "Edited");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(screen.getByText("Edited")).toBeInTheDocument());
    expect(body).toEqual({ recommend: false, score: 0, commentText: "Edited" });
    expect(document.querySelectorAll("form")).toHaveLength(0);
  });

  it("cancels an edit without saving", async () => {
    const user = userEvent.setup();
    renderFocus({ user: alice });
    await user.click(screen.getByRole("button", { name: /^Edit your review/ }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(document.querySelectorAll("form")).toHaveLength(0);
    expect(screen.getByText("Alice likes Alpha")).toBeInTheDocument();
  });

  it("deletes a review", async () => {
    server.use(http.delete("/api/reviews/:id", () => HttpResponse.json({ reviewObj: {}, reviewId: 501, videoId: 1 })));
    const user = userEvent.setup();
    const { store } = renderFocus({ user: alice });
    await user.click(screen.getByRole("button", { name: /^Delete your review/ }));
    await waitFor(() => expect(screen.queryByText("Alice likes Alpha")).not.toBeInTheDocument());
    expect(screen.getAllByText("No Reviews Yet").length).toBeGreaterThan(0);
    expect(store.getState().home.videos[1]).toMatchObject({ reviewCount: 0, positiveCount: 0 });
  });

  it("says so when a delete fails", async () => {
    server.use(http.delete("/api/reviews/:id", () => HttpResponse.json({}, { status: 500 })));
    const user = userEvent.setup();
    renderFocus({ user: alice });
    await user.click(screen.getByRole("button", { name: /^Delete your review/ }));
    expect(await screen.findByText("That review couldn't be deleted. Please try again.")).toBeInTheDocument();
    expect(within(document.body).getByText("Alice likes Alpha")).toBeInTheDocument();
  });
});
