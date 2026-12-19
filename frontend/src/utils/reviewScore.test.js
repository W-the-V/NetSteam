import { describe, it, expect } from "vitest";
import { scoreSummary, statsFromReviews, NO_REVIEWS } from "./reviewScore";

describe("scoreSummary", () => {
  it("says there are no reviews when the count is 0", () => {
    expect(scoreSummary(0, 0)).toEqual({ score: NO_REVIEWS, total: 0 });
    expect(scoreSummary()).toEqual({ score: NO_REVIEWS, total: 0 });
  });

  it.each([
    [0, 10, "Overwhelmingly Negative"],
    [1, 10, "Very Negative"],
    [2, 10, "Negative"],
    [3, 10, "Mostly Negative"],
    [4, 10, "Mixed"],
    [5, 10, "Mostly Positive"],
    [6, 10, "Positive"],
    [7, 10, "Very Positive"],
    [8, 10, "Overwhelmingly Positive"],
    [10, 10, "Overwhelmingly Positive"],
  ])("%i of %i positive is %s", (positive, total, label) => {
    expect(scoreSummary(positive, total)).toEqual({ score: label, total });
  });
});

describe("statsFromReviews", () => {
  it("counts reviews and positive scores", () => {
    expect(statsFromReviews({ 1: { score: 1 }, 2: { score: 0 }, 3: { score: 1 } })).toEqual({
      reviewCount: 3,
      positiveCount: 2,
    });
  });

  it("handles an empty or missing map", () => {
    expect(statsFromReviews({})).toEqual({ reviewCount: 0, positiveCount: 0 });
    expect(statsFromReviews(undefined)).toEqual({ reviewCount: 0, positiveCount: 0 });
  });
});
