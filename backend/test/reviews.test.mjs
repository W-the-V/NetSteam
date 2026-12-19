import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { createClient, loggedInClient } = require("./helpers/client");
const { Review } = require("../db/models");

const reviewBody = { recommend: true, score: 1, commentText: "Great trailer" };

describe("reviews API", () => {
  let data;
  beforeEach(async () => {
    data = await resetDb();
  });

  describe("GET /api/reviews/video/:videoId", () => {
    it("returns the video's reviews keyed by id, with author, avatar and author's review count", async () => {
      const client = await createClient();
      const { videoA } = data.videos;
      const { aliceReview, bobReview } = data.reviews;
      const res = await client.get(`/api/reviews/video/${videoA.id}`);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.reviewObj).sort()).toEqual([String(aliceReview.id), String(bobReview.id)].sort());

      const alices = res.body.reviewObj[aliceReview.id];
      expect(alices).toMatchObject({
        body: "Alice likes Alpha",
        score: 1,
        recommended: true,
        userId: data.users.alice.id,
        videoId: videoA.id,
        totalCount: 2,
        User: { username: "alice", ProfilePicture: { imageLink: "/images/profilePictures/2.jpg" } },
      });
      expect(res.body.reviewObj[bobReview.id].totalCount).toBe(1);
    });

    it("never exposes the author's email or password hash", async () => {
      const client = await createClient();
      const res = await client.get(`/api/reviews/video/${data.videos.videoA.id}`);
      for (const review of Object.values(res.body.reviewObj)) {
        expect(review.User).not.toHaveProperty("email");
        expect(review.User).not.toHaveProperty("hashedPassword");
      }
    });

    it("uses a fixed number of queries however many reviews there are (O2)", async () => {
      const { sequelize, User } = require("../db/models");
      const bcryptHash = "x".repeat(60);
      const extraUsers = await User.bulkCreate(
        Array.from({ length: 8 }, (_, i) => ({ username: `extra${i}`, email: `extra${i}@example.com`, hashedPassword: bcryptHash }))
      );
      await Review.bulkCreate(
        extraUsers.map((u) => ({ score: 1, recommended: true, body: "More", userId: u.id, videoId: data.videos.videoA.id }))
      );

      const client = await createClient();
      const queries = [];
      const original = sequelize.options.logging;
      sequelize.options.logging = (sql) => queries.push(sql);
      try {
        const res = await client.get(`/api/reviews/video/${data.videos.videoA.id}`);
        expect(Object.keys(res.body.reviewObj)).toHaveLength(10);
      } finally {
        sequelize.options.logging = original;
      }
      // One for the reviews (with authors and pictures), one for the counts.
      expect(queries).toHaveLength(2);
    });

    it("returns 400, not 500, for a non-numeric video id", async () => {
      const client = await createClient();
      const res = await client.get("/api/reviews/video/abc");
      expect(res.status).toBe(400);
    });

    it("returns an empty object for a video without reviews", async () => {
      const client = await createClient();
      const res = await client.get("/api/reviews/video/9999");
      expect(res.status).toBe(200);
      expect(res.body.reviewObj).toEqual({});
    });
  });

  describe("POST /api/reviews/video/:videoId (create)", () => {
    it("requires login", async () => {
      const client = await createClient();
      const res = await client.post(`/api/reviews/video/${data.videos.videoB.id}`, reviewBody);
      expect(res.status).toBe(401);
      expect(await Review.count()).toBe(3);
    });

    it("creates the review as the logged-in user, ignoring any userId in the body", async () => {
      const client = await loggedInClient("alice");
      const { videoB } = data.videos;
      const res = await client.post(`/api/reviews/video/${videoB.id}`, { ...reviewBody, userId: data.users.bob.id });
      expect(res.status).toBe(200);

      const created = await Review.findOne({ where: { body: "Great trailer" } });
      expect(created.userId).toBe(data.users.alice.id);
      expect(created.videoId).toBe(videoB.id);
      expect(res.body.reviewObj[created.id]).toMatchObject({ body: "Great trailer", totalCount: 3 });
    });

    it.each([
      [{ ...reviewBody, score: 99 }, "score must be 0 or 1."],
      [{ ...reviewBody, recommend: "yes" }, "recommend must be true or false."],
      [{ ...reviewBody, commentText: "   " }, "Reviews must be 1 to 2000 characters."],
      [{ ...reviewBody, commentText: "x".repeat(2001) }, "Reviews must be 1 to 2000 characters."],
      [{ recommend: true, score: 1 }, "Please write a review."],
    ])("rejects invalid review %# with 400 (S4)", async (body, message) => {
      const client = await loggedInClient("alice");
      const res = await client.post(`/api/reviews/video/${data.videos.videoB.id}`, body);
      expect(res.status).toBe(400);
      expect(res.body.errors).toContain(message);
      expect(await Review.count()).toBe(3);
    });

    it("trims the review text", async () => {
      const client = await loggedInClient("alice");
      await client.post(`/api/reviews/video/${data.videos.videoB.id}`, { ...reviewBody, commentText: "  Spaced  " });
      expect(await Review.findOne({ where: { body: "Spaced" } })).not.toBeNull();
    });

    it("returns 404 for a video that doesn't exist (S4)", async () => {
      const client = await loggedInClient("alice");
      const res = await client.post("/api/reviews/video/9999", reviewBody);
      expect(res.status).toBe(404);
    });

    it("returns 400 for a non-numeric video id", async () => {
      const client = await loggedInClient("alice");
      const res = await client.post("/api/reviews/video/abc", reviewBody);
      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/reviews/:reviewId (edit)", () => {
    const edit = { recommend: false, score: 0, commentText: "Changed my mind" };

    it("requires login", async () => {
      const client = await createClient();
      const res = await client.post(`/api/reviews/${data.reviews.aliceReview.id}`, edit);
      expect(res.status).toBe(401);
    });

    it("edits the user's own review and returns the updated list", async () => {
      const client = await loggedInClient("alice");
      const { aliceReview } = data.reviews;
      const res = await client.post(`/api/reviews/${aliceReview.id}`, edit);
      expect(res.status).toBe(200);
      expect(res.body.reviewObj[aliceReview.id]).toMatchObject({ body: "Changed my mind", score: 0, recommended: false });
    });

    it("returns 403 and changes nothing for someone else's review", async () => {
      const client = await loggedInClient("bob@example.com");
      const { aliceReview } = data.reviews;
      const res = await client.post(`/api/reviews/${aliceReview.id}`, { ...edit, userId: data.users.alice.id });
      expect(res.status).toBe(403);
      await aliceReview.reload();
      expect(aliceReview.body).toBe("Alice likes Alpha");
    });

    it("returns 404 for a review that doesn't exist", async () => {
      const client = await loggedInClient("alice");
      const res = await client.post("/api/reviews/9999", edit);
      expect(res.status).toBe(404);
    });

    it("validates the edited review like a new one (S4)", async () => {
      const client = await loggedInClient("alice");
      const { aliceReview } = data.reviews;
      const res = await client.post(`/api/reviews/${aliceReview.id}`, { ...edit, score: 5 });
      expect(res.status).toBe(400);
      await aliceReview.reload();
      expect(aliceReview.score).toBe(1);
    });
  });

  describe("DELETE /api/reviews/:reviewId", () => {
    it("requires login", async () => {
      const client = await createClient();
      const res = await client.delete(`/api/reviews/${data.reviews.aliceReview.id}`);
      expect(res.status).toBe(401);
      expect(await Review.count()).toBe(3);
    });

    it("deletes the user's own review and returns its id and the remaining list", async () => {
      const client = await loggedInClient("alice");
      const { aliceReview, bobReview } = data.reviews;
      const res = await client.delete(`/api/reviews/${aliceReview.id}`);
      expect(res.status).toBe(200);
      expect(res.body.reviewId).toBe(aliceReview.id);
      expect(res.body.videoId).toBe(aliceReview.videoId);
      expect(Object.keys(res.body.reviewObj)).toEqual([String(bobReview.id)]);
      expect(await Review.findByPk(aliceReview.id)).toBeNull();
    });

    it("returns 403 and keeps someone else's review", async () => {
      const client = await loggedInClient("bob@example.com");
      const { aliceReview } = data.reviews;
      const res = await client.delete(`/api/reviews/${aliceReview.id}`);
      expect(res.status).toBe(403);
      expect(await Review.findByPk(aliceReview.id)).not.toBeNull();
    });

    it("returns 404 for a review that doesn't exist", async () => {
      const client = await loggedInClient("alice");
      const res = await client.delete("/api/reviews/9999");
      expect(res.status).toBe(404);
    });
  });
});
