const express = require("express");
const asyncHandler = require("express-async-handler");

const { requireAuth } = require("../../utils/auth");
const { User, Review, ProfilePicture } = require("../../db/models");

const router = express.Router();

// All reviews for a video, newest first, keyed by review id. Each review
// includes its author (with profile picture) and the author's total number
// of reviews as `totalCount`.
const getReviewObj = async (videoId) => {
  const reviews = await Review.findAll({
    where: { videoId },
    include: [{ model: User, include: ProfilePicture }],
    order: [["createdAt", "DESC"]],
  });
  const reviewCounts = await Promise.all(
    reviews.map((review) => Review.count({ where: { userId: review.userId } }))
  );
  const reviewObj = {};
  reviews.forEach((review, i) => {
    review.dataValues.totalCount = reviewCounts[i];
    reviewObj[review.id] = review.dataValues;
  });
  return reviewObj;
};

const notFound = () => {
  const err = new Error("Review not found");
  err.status = 404;
  err.title = "Review not found";
  err.errors = ["The requested review couldn't be found."];
  return err;
};

const forbidden = () => {
  const err = new Error("Forbidden");
  err.status = 403;
  err.title = "Forbidden";
  err.errors = ["You can only change your own reviews."];
  return err;
};

// Loads the review in :reviewId into res.locals.review and checks that it
// belongs to the logged-in user.
const loadOwnReview = asyncHandler(async (req, res, next) => {
  const review = await Review.findByPk(req.params.reviewId);
  if (!review) return next(notFound());
  if (review.userId !== req.user.id) return next(forbidden());
  res.locals.review = review;
  return next();
});

router.get(
  "/video/:videoId",
  asyncHandler(async (req, res) => {
    return res.json({ reviewObj: await getReviewObj(req.params.videoId) });
  })
);

// Create a review as the logged-in user. Any userId in the body is ignored.
router.post(
  "/video/:videoId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { videoId } = req.params;
    const { recommend, score, commentText } = req.body;
    await Review.create({
      score,
      recommended: recommend,
      userId: req.user.id,
      body: commentText,
      videoId,
    });
    return res.json({ reviewObj: await getReviewObj(videoId) });
  })
);

// Edit one of the logged-in user's reviews.
router.post(
  "/:reviewId",
  requireAuth,
  loadOwnReview,
  asyncHandler(async (req, res) => {
    const { review } = res.locals;
    const { recommend, score, commentText } = req.body;
    review.score = score;
    review.recommended = recommend;
    review.body = commentText;
    await review.save();
    return res.json({ reviewObj: await getReviewObj(review.videoId) });
  })
);

// Delete one of the logged-in user's reviews.
router.delete(
  "/:reviewId",
  requireAuth,
  loadOwnReview,
  asyncHandler(async (req, res) => {
    const { review } = res.locals;
    const { id: reviewId, videoId } = review;
    await review.destroy();
    return res.json({ reviewObj: await getReviewObj(videoId), reviewId });
  })
);

module.exports = router;
