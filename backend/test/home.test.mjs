import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { createClient } = require("./helpers/client");

describe("GET /api/home", () => {
  let data;
  beforeEach(async () => {
    data = await resetDb();
  });

  it("returns every video keyed by id with its genre and review totals, plus the genre list", async () => {
    const client = await createClient();
    const res = await client.get("/api/home");
    expect(res.status).toBe(200);

    const { videoA, videoB } = data.videos;
    expect(Object.keys(res.body.videoObj)).toEqual([String(videoA.id), String(videoB.id)]);
    expect(res.body.videoObj[videoA.id]).toEqual({
      id: videoA.id,
      title: "Alpha Quest",
      embedURL: videoA.embedURL,
      imageURL: "https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg",
      about: "About text",
      developer: "Dev Co",
      publisher: "Pub Co",
      releaseDate: "Jan 1, 2020",
      genreId: data.genres.action.id,
      Genre: { id: data.genres.action.id, type: "Action" },
      // Alice recommends, Bob doesn't.
      reviewCount: 2,
      positiveCount: 1,
    });
    expect(res.body.videoObj[videoB.id]).toMatchObject({ reviewCount: 1, positiveCount: 1 });
    expect(res.body.genres).toEqual([
      { id: data.genres.action.id, type: "Action" },
      { id: data.genres.rpg.id, type: "RPG" },
    ]);
  });

  it("builds every thumbnail from the video's YouTube link (B1)", async () => {
    const client = await createClient();
    const res = await client.get("/api/home");
    expect(res.body.videoObj[data.videos.videoB.id].imageURL).toBe("https://i.ytimg.com/vi/bbbbbbbbbbb/hqdefault.jpg");
  });

  it("no longer sends individual review rows (O1)", async () => {
    const client = await createClient();
    const res = await client.get("/api/home");
    for (const video of Object.values(res.body.videoObj)) expect(video).not.toHaveProperty("Reviews");
  });

  it("reports zero totals, as numbers, for a video without reviews", async () => {
    const { Video } = require("../db/models");
    const extra = await Video.create({ ...data.videos.videoA.get({ plain: true }), id: undefined, title: "Gamma" });
    const client = await createClient();
    const res = await client.get("/api/home");
    expect(res.body.videoObj[extra.id]).toMatchObject({ reviewCount: 0, positiveCount: 0 });
  });

  it("reflects new reviews in the totals", async () => {
    const { Review } = require("../db/models");
    await Review.create({ score: 0, recommended: false, body: "Meh", userId: data.users.demo.id, videoId: data.videos.videoB.id });
    const client = await createClient();
    const res = await client.get("/api/home");
    expect(res.body.videoObj[data.videos.videoB.id]).toMatchObject({ reviewCount: 2, positiveCount: 1 });
  });

  it("does not require login", async () => {
    const client = await createClient();
    const res = await client.get("/api/home");
    expect(res.status).toBe(200);
  });
});

describe("unknown routes", () => {
  it("return a 404 JSON error", async () => {
    const client = await createClient();
    const res = await client.get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ title: "Resource Not Found", errors: ["The requested resource couldn't be found."] });
  });
});
