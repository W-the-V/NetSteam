const express = require("express");
const { fn, col } = require("sequelize");

const { Video, Review, Genre } = require("../../db/models");

const router = express.Router();

// Everything the home page needs: each video with its genre and review
// totals, plus the genre list. Review rows themselves are fetched per video
// when its detail modal opens (GET /api/reviews/video/:videoId).
//
// reviewCount   = number of reviews
// positiveCount = number of recommending reviews (score is 1 or 0)
router.get("/home", async (_req, res) => {
  const videos = await Video.findAll({
    attributes: {
      exclude: ["createdAt", "updatedAt"],
      include: [
        [fn("COUNT", col("Reviews.id")), "reviewCount"],
        [fn("COALESCE", fn("SUM", col("Reviews.score")), 0), "positiveCount"],
      ],
    },
    include: [
      { model: Review, attributes: [] },
      { model: Genre, attributes: ["id", "type"] },
    ],
    group: ["Video.id", "Genre.id"],
    order: [["id", "ASC"]],
  });
  const genres = await Genre.findAll({ attributes: ["id", "type"], order: [["id", "ASC"]] });

  const videoObj = {};
  videos.forEach((video) => {
    const data = video.get({ plain: true });
    // Postgres returns COUNT/SUM as strings (bigint).
    data.reviewCount = Number(data.reviewCount);
    data.positiveCount = Number(data.positiveCount);
    videoObj[video.id] = data;
  });
  return res.json({
    videoObj,
    genres: genres.map((genre) => genre.get({ plain: true })),
  });
});

module.exports = router;
