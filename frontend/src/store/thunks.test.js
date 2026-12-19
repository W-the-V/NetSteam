import { describe, it, expect } from "vitest";
import configureStore from "./index";
import * as session from "./session";
import { getAllVideos } from "./videos";
import { getPictures } from "./profile";
import { getVideoComments, postComment, editComment, deleteComment } from "./reviews";
import { server, http, HttpResponse } from "../test/server";
import { demoUser, videoObj, genres, pictures, reviewObj } from "../test/fixtures";

describe("session thunks", () => {
  it("login posts the credentials and stores the user", async () => {
    let body;
    server.use(
      http.post("/api/session", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ user: demoUser });
      })
    );
    const store = configureStore();
    await store.dispatch(session.login({ credential: "demo@demo.com", password: "password" }));
    expect(body).toEqual({ credential: "demo@demo.com", password: "password" });
    expect(store.getState().session.user).toEqual(demoUser);
  });

  it("login rejects with the response on bad credentials and leaves the user logged out", async () => {
    const store = configureStore();
    await expect(
      store.dispatch(session.login({ credential: "demo@demo.com", password: "wrong" }))
    ).rejects.toMatchObject({ status: 401 });
    expect(store.getState().session.user).toBeNull();
  });

  it("restoreUser stores the user from /api/session (null when logged out)", async () => {
    const store = configureStore();
    await store.dispatch(session.restoreUser());
    expect(store.getState().session.user).toBeNull();

    server.use(http.get("/api/session", () => HttpResponse.json({ user: demoUser })));
    await store.dispatch(session.restoreUser());
    expect(store.getState().session.user).toEqual(demoUser);
  });

  it("logout clears the user", async () => {
    const store = configureStore({ session: { user: demoUser } });
    await store.dispatch(session.logout());
    expect(store.getState().session.user).toBeNull();
  });

  it("logout clears the user locally even if the request fails (B10)", async () => {
    server.use(http.delete("/api/session", () => HttpResponse.json({}, { status: 500 })));
    const store = configureStore({ session: { user: demoUser } });
    await expect(store.dispatch(session.logout())).rejects.toMatchObject({ status: 500 });
    expect(store.getState().session.user).toBeNull();
  });

  it("edit returns { errors } without changing the user when the server rejects the change", async () => {
    server.use(http.post("/api/session/edit", () => HttpResponse.json({ errors: "Username cannot be an email" })));
    const store = configureStore({ session: { user: demoUser } });
    const res = await store.dispatch(session.edit({ username: "a@b.com", profilePictureId: 1 }));
    expect(res.errors).toBe("Username cannot be an email");
    expect(store.getState().session.user).toEqual(demoUser);
  });
});

describe("data thunks", () => {
  it("getAllVideos stores videos and genres", async () => {
    const store = configureStore();
    await store.dispatch(getAllVideos());
    expect(store.getState().home).toEqual({ videos: videoObj, genres });
  });

  it("getPictures stores profile pictures", async () => {
    const store = configureStore();
    await store.dispatch(getPictures());
    expect(store.getState().profile.pictures).toEqual(pictures);
  });

  it("getVideoComments stores a video's reviews", async () => {
    const store = configureStore();
    await store.dispatch(getVideoComments(1));
    expect(store.getState().reviews).toEqual(reviewObj);
  });

  it("postComment posts to the video's review route, without a user id", async () => {
    let url, body;
    server.use(
      http.post("/api/reviews/video/:videoId", async ({ request }) => {
        url = new URL(request.url).pathname;
        body = await request.json();
        return HttpResponse.json({ reviewObj });
      })
    );
    const store = configureStore();
    await store.dispatch(postComment(true, 1, "Nice", 1));
    expect(url).toBe("/api/reviews/video/1");
    expect(body).toEqual({ recommend: true, score: 1, commentText: "Nice" });
    expect(store.getState().reviews).toEqual(reviewObj);
  });

  describe("keep the home page's review totals current (B8)", () => {
    const homeState = () => ({ home: { videos: videoObj, genres } });
    const review = (id, score) => ({ ...reviewObj[501], id, score, recommended: score === 1 });

    it("after loading a video's reviews", async () => {
      const store = configureStore(homeState());
      await store.dispatch(getVideoComments(1));
      expect(store.getState().home.videos[1]).toMatchObject({ reviewCount: 1, positiveCount: 1 });
      // Other videos are untouched.
      expect(store.getState().home.videos[2]).toEqual(videoObj[2]);
    });

    it("after posting a review", async () => {
      server.use(
        http.post("/api/reviews/video/:videoId", () =>
          HttpResponse.json({ reviewObj: { 1: review(1, 1), 2: review(2, 0), 3: review(3, 1) } })
        )
      );
      const store = configureStore(homeState());
      await store.dispatch(postComment(false, 0, "Meh", 1));
      expect(store.getState().home.videos[1]).toMatchObject({ reviewCount: 3, positiveCount: 2 });
    });

    it("after editing a review", async () => {
      server.use(http.post("/api/reviews/:id", () => HttpResponse.json({ reviewObj: { 501: review(501, 0) } })));
      const store = configureStore(homeState());
      await store.dispatch(editComment(false, 0, "Changed", 501));
      expect(store.getState().home.videos[1]).toMatchObject({ reviewCount: 1, positiveCount: 0 });
    });

    it("after deleting a video's last review", async () => {
      server.use(http.delete("/api/reviews/:id", () => HttpResponse.json({ reviewObj: {}, reviewId: 501, videoId: 1 })));
      const store = configureStore({ ...homeState(), reviews: reviewObj });
      await store.dispatch(deleteComment(501));
      expect(store.getState().home.videos[1]).toMatchObject({ reviewCount: 0, positiveCount: 0 });
    });

    it("ignores videos that aren't loaded", async () => {
      const store = configureStore();
      await store.dispatch(getVideoComments(1));
      expect(store.getState().home.videos).toEqual({});
    });
  });

  it("deleteComment calls /api/reviews/:id from any page (B12)", async () => {
    window.history.pushState({}, "", "/some/nested/page");
    server.use(http.delete("/api/reviews/:id", () => HttpResponse.json({ reviewObj: {}, reviewId: 501, videoId: 1 })));
    try {
      const store = configureStore({ reviews: reviewObj });
      await store.dispatch(deleteComment(501));
      expect(store.getState().reviews).toEqual({});
    } finally {
      window.history.pushState({}, "", "/");
    }
  });
});
