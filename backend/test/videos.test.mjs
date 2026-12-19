import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { Video, sequelize } = require("../db/models");
const migration9 = require("../db/migrations/9-derive-video-thumbnails");
const videoSeeder = require("../db/seeders/4-videoSeeder");

const seededVideos = () => {
  let rows;
  videoSeeder.up({ bulkInsert: (_table, r) => (rows = r) }, {});
  return rows;
};

describe("Video model", () => {
  let data;
  beforeEach(async () => {
    data = await resetDb();
  });

  it("derives imageURL from embedURL (B1)", async () => {
    const video = await Video.findByPk(data.videos.videoA.id);
    expect(video.imageURL).toBe("https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg");
    expect(video.toJSON().imageURL).toBe(video.imageURL);
  });

  it("stores embed links in the canonical watch form (B15)", async () => {
    const video = await Video.create({
      ...data.videos.videoA.get({ plain: true }),
      id: undefined,
      embedURL: "https://youtu.be/ccccccccccc?si=tracking",
    });
    await video.reload();
    expect(video.embedURL).toBe("https://www.youtube.com/watch?v=ccccccccccc");
  });

  it("rejects links that aren't YouTube videos", async () => {
    await expect(
      Video.create({ ...data.videos.videoA.get({ plain: true }), id: undefined, embedURL: "https://vimeo.com/1" })
    ).rejects.toThrow(/YouTube video link/);
  });

  it("no longer has an imageURL column (migration 9)", async () => {
    const columns = await sequelize.getQueryInterface().describeTable("Videos");
    expect(columns).not.toHaveProperty("imageURL");
  });
});

describe("migration 9", () => {
  beforeEach(resetDb);

  it("cleans malformed embed links, and down/up round-trips", async () => {
    const qi = sequelize.getQueryInterface();
    await migration9.down(qi, require("sequelize"));
    const [[before]] = await sequelize.query('SELECT "imageURL" FROM "Videos" ORDER BY id LIMIT 1');
    expect(before.imageURL).toBe("https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg");

    await sequelize.query(
      `UPDATE "Videos" SET "embedURL" = 'https://www.youtube.com/watch?v=aaaaaaaaaaa&ab_channel=IGN?rel=0&modestbranding=1'`
    );
    await migration9.up(qi, require("sequelize"));
    const [rows] = await sequelize.query('SELECT "embedURL" FROM "Videos"');
    expect(rows.map((r) => r.embedURL)).toEqual([
      "https://www.youtube.com/watch?v=aaaaaaaaaaa",
      "https://www.youtube.com/watch?v=aaaaaaaaaaa",
    ]);
    expect(await qi.describeTable("Videos")).not.toHaveProperty("imageURL");
  });
});

describe("video seed data", () => {
  it("has 55 videos with clean, unique YouTube links and no stored images", () => {
    const rows = seededVideos();
    expect(rows).toHaveLength(55);
    for (const row of rows) {
      expect(row.embedURL).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
      expect(row).not.toHaveProperty("imageURL");
    }
    expect(new Set(rows.map((r) => r.embedURL)).size).toBe(55);
  });
});
