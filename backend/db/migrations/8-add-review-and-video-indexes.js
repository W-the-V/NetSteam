"use strict";
// Postgres doesn't index foreign keys automatically (O3 in ACTION_PLAN.md).
// - Reviews (videoId, createdAt): a video's reviews, newest first, and the
//   per-video totals on the home page.
// - Reviews (userId): each author's review count.
// - Videos (genreId): videos by genre.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.addIndex("Reviews", ["videoId", "createdAt"], {
      name: "reviews_video_id_created_at",
    });
    await queryInterface.addIndex("Reviews", ["userId"], { name: "reviews_user_id" });
    await queryInterface.addIndex("Videos", ["genreId"], { name: "videos_genre_id" });
  },
  down: async (queryInterface) => {
    await queryInterface.removeIndex("Videos", "videos_genre_id");
    await queryInterface.removeIndex("Reviews", "reviews_user_id");
    await queryInterface.removeIndex("Reviews", "reviews_video_id_created_at");
  },
};
