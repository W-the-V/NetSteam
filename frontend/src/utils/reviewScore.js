// Steam-style summary of a video's reviews. Each review scores 1
// (recommended) or 0, so positive / total is the share that recommend it.
const LABELS = [
  [0.1, "Overwhelmingly Negative"],
  [0.2, "Very Negative"],
  [0.3, "Negative"],
  [0.4, "Mostly Negative"],
  [0.5, "Mixed"],
  [0.6, "Mostly Positive"],
  [0.7, "Positive"],
  [0.8, "Very Positive"],
];

export const NO_REVIEWS = "No Reviews Yet";

export function scoreSummary(positiveCount = 0, reviewCount = 0) {
  if (!reviewCount) return { score: NO_REVIEWS, total: 0 };
  const share = positiveCount / reviewCount;
  const match = LABELS.find(([limit]) => share < limit);
  return { score: match ? match[1] : "Overwhelmingly Positive", total: reviewCount };
}

// Totals for one video from a { [reviewId]: review } map.
export function statsFromReviews(reviewObj) {
  const reviews = Object.values(reviewObj || {});
  return {
    reviewCount: reviews.length,
    positiveCount: reviews.reduce((sum, review) => sum + (review.score || 0), 0),
  };
}
