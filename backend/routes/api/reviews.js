const express = require("express");
const { check, param } = require("express-validator");
const { fn, col } = require("sequelize");

const { requireAuth } = require("../../utils/auth");
const { handleValidationErrors } = require("../../utils/validation");
const { httpError } = require("../../utils/errors");
const { User, Review, Video, ProfilePicture } = require("../../db/models");

const REVIEW_MAX_LENGTH = 2000;

const router = express.Router();

// All reviews for a video, newest first, keyed by review id. Each review
// includes its author (with profile picture) and the author's total number
// of reviews as `totalCount`. Two queries, however many reviews there are.
const getReviewObj = async (videoId) => {
  const reviews = await Review.findAll({
    where: { videoId },
    include: [{ model: User, include: ProfilePicture }],
    order: [["createdAt", "DESC"]],
  });
  const authorIds = [...new Set(reviews.map((review) => review.userId))];
  const counts = authorIds.length
    ? await Review.findAll({
        attributes: ["userId", [fn("COUNT", col("id")), "count"]],
        where: { userId: authorIds },
        group: ["userId"],
        raw: true,
      })
    : [];
  const countByUser = new Map(counts.map((row) => [row.userId, Number(row.count)]));

  const reviewObj = {};
  reviews.forEach((review) => {
    review.dataValues.totalCount = countByUser.get(review.userId) || 0;
    reviewObj[review.id] = review.dataValues;
  });
  return reviewObj;
};

const validId = (name) =>
  param(name).isInt({ min: 1 }).withMessage(`${name} must be a positive whole number.`).toInt();

// Body of a create or edit. `score` is 1 for recommended and 0 for not.
const validateReview = [
  check("recommend").isBoolean({ strict: true }).withMessage("recommend must be true or false.").toBoolean(),
  check("score").isIn([0, 1]).withMessage("score must be 0 or 1.").toInt(),
  check("commentText")
    .isString()
    .withMessage("Please write a review.")
    .bail()
    .trim()
    .isLength({ min: 1, max: REVIEW_MAX_LENGTH })
    .withMessage(`Reviews must be 1 to ${REVIEW_MAX_LENGTH} characters.`),
];

// Loads the review in :reviewId into res.locals.review and checks that it
// belongs to the logged-in user.
const loadOwnReview = async (req, res, next) => {
  const review = await Review.findByPk(req.params.reviewId);
  if (!review) return next(httpError(404, "Review not found", ["The requested review couldn't be found."]));
  if (review.userId !== req.user.id) return next(httpError(403, "Forbidden", ["You can only change your own reviews."]));
  res.locals.review = review;
  return next();
};

router.get("/video/:videoId", validId("videoId"), handleValidationErrors, async (req, res) => {
  return res.json({ reviewObj: await getReviewObj(req.params.videoId) });
});

// Create a review as the logged-in user. Any userId in the body is ignored.
router.post(
  "/video/:videoId",
  requireAuth,
  validId("videoId"),
  validateReview,
  handleValidationErrors,
  async (req, res, next) => {
    const { videoId } = req.params;
    if (!(await Video.findByPk(videoId))) {
      return next(httpError(404, "Video not found", ["The requested video couldn't be found."]));
    }
    const { recommend, score, commentText } = req.body;
    await Review.create({
      score,
      recommended: recommend,
      userId: req.user.id,
      body: commentText,
      videoId,
    });
    return res.json({ reviewObj: await getReviewObj(videoId) });
  }
);

// Edit one of the logged-in user's reviews.
router.post(
  "/:reviewId",
  requireAuth,
  validId("reviewId"),
  validateReview,
  handleValidationErrors,
  loadOwnReview,
  async (req, res) => {
    const { review } = res.locals;
    const { recommend, score, commentText } = req.body;
    review.score = score;
    review.recommended = recommend;
    review.body = commentText;
    await review.save();
    return res.json({ reviewObj: await getReviewObj(review.videoId) });
  }
);

// Delete one of the logged-in user's reviews.
router.delete(
  "/:reviewId",
  requireAuth,
  validId("reviewId"),
  handleValidationErrors,
  loadOwnReview,
  async (req, res) => {
    const { review } = res.locals;
    const { id: reviewId, videoId } = review;
    await review.destroy();
    return res.json({ reviewObj: await getReviewObj(videoId), reviewId, videoId });
  }
);

module.exports = router;
