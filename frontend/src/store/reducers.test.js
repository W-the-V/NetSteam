import { describe, it, expect } from "vitest";
import sessionReducer from "./session";
import modalReducer, * as modals from "./Modals";
import reviewReducer, { setReviews } from "./reviews";
import videosReducer, { setVideos, setGenres } from "./videos";
import profileReducer, { setPictures } from "./profile";

const init = (reducer) => reducer(undefined, { type: "@@init" });

describe("session reducer", () => {
  it("starts logged out", () => {
    expect(init(sessionReducer)).toEqual({ user: null });
  });
  it("sets and removes the user", () => {
    const user = { id: 1, username: "demoUser" };
    const loggedIn = sessionReducer(undefined, { type: "session/setUser", payload: user });
    expect(loggedIn.user).toEqual(user);
    expect(sessionReducer(loggedIn, { type: "session/removeUser" }).user).toBeNull();
  });
});

describe("modal reducer", () => {
  it("starts with every modal closed", () => {
    expect(init(modalReducer)).toEqual({
      login: false,
      signup: false,
      focus: { status: false, id: 0 },
      comment: false,
      profile: false,
    });
  });

  it.each([
    ["login", modals.activateLogin, modals.deactivateLogin],
    ["signup", modals.activateSignUp, modals.deactivateSignUp],
    ["comment", modals.activateComment, modals.deactivateComment],
    ["profile", modals.activateProfile, modals.deactivateProfile],
  ])("opens and closes %s", (key, open, close) => {
    const opened = modalReducer(undefined, open());
    expect(opened[key]).toBe(true);
    expect(modalReducer(opened, close())[key]).toBe(false);
  });

  it("opens the focus modal for a video and resets it on close", () => {
    const opened = modalReducer(undefined, modals.setFocusModal(7));
    expect(opened.focus).toEqual({ status: true, id: 7 });
    expect(modalReducer(opened, modals.deactivateFocus()).focus).toEqual({ status: false, id: 0 });
  });

  it("does not mutate the previous state", () => {
    const before = init(modalReducer);
    modalReducer(before, modals.activateLogin());
    expect(before.login).toBe(false);
  });
});

describe("reviews reducer", () => {
  it("replaces the stored reviews with the fetched video's list (O10)", () => {
    const state = reviewReducer({ 1: { id: 1, videoId: 9 } }, setReviews({ 2: { id: 2, videoId: 3 } }));
    expect(state).toEqual({ 2: { id: 2, videoId: 3 } });
  });
  it("does not keep a reference to the payload", () => {
    const payload = { 2: { id: 2 } };
    expect(reviewReducer({}, setReviews(payload))).not.toBe(payload);
  });
});

describe("videos reducer: review totals", () => {
  it("updates one loaded video's totals and ignores unknown videos", async () => {
    const { setVideoStats } = await import("./videos");
    const start = videosReducer(undefined, setVideos({ 1: { id: 1, reviewCount: 1, positiveCount: 1 } }));
    const updated = videosReducer(start, setVideoStats(1, { reviewCount: 2, positiveCount: 1 }));
    expect(updated.videos[1]).toEqual({ id: 1, reviewCount: 2, positiveCount: 1 });
    expect(videosReducer(updated, setVideoStats(99, { reviewCount: 5, positiveCount: 5 }))).toBe(updated);
  });
});

describe("videos reducer", () => {
  it("replaces videos and genres", () => {
    let state = videosReducer(undefined, setVideos({ 1: { id: 1 } }));
    state = videosReducer(state, setGenres([{ id: 1, type: "Action" }]));
    expect(state).toEqual({ videos: { 1: { id: 1 } }, genres: [{ id: 1, type: "Action" }] });
  });
});

describe("profile reducer", () => {
  it("stores the picture map", () => {
    expect(profileReducer(undefined, setPictures({ 1: { id: 1 } }))).toEqual({ pictures: { 1: { id: 1 } } });
  });
});
