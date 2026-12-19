// Checks indexes the migrations are expected to create.
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { sequelize } = require("../db/models");

const indexesOn = async (table) => {
  const [rows] = await sequelize.query("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = :table", {
    replacements: { table },
  });
  return Object.fromEntries(rows.map((r) => [r.indexname, r.indexdef]));
};

describe("database indexes", () => {
  it("has case-insensitive unique indexes on Users (migration 7)", async () => {
    const indexes = await indexesOn("Users");
    expect(indexes.users_username_lower_unique).toMatch(/UNIQUE INDEX .* \(lower\(\(username\)::text\)\)/);
    expect(indexes.users_email_lower_unique).toMatch(/UNIQUE INDEX .* \(lower\(\(email\)::text\)\)/);
  });

  it("indexes Reviews by video (newest first) and by author (migration 8)", async () => {
    const indexes = await indexesOn("Reviews");
    expect(indexes.reviews_video_id_created_at).toMatch(/\("videoId", "createdAt"\)/);
    expect(indexes.reviews_user_id).toMatch(/\("userId"\)/);
  });

  it("indexes Videos by genre (migration 8)", async () => {
    const indexes = await indexesOn("Videos");
    expect(indexes.videos_genre_id).toMatch(/\("genreId"\)/);
  });
});
