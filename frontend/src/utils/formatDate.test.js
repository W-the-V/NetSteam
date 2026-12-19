import { describe, it, expect } from "vitest";
import { formatReviewDate } from "./formatDate";

const utcUS = { locale: "en-US", timeZone: "UTC" };

describe("formatReviewDate (B9)", () => {
  it.each([
    ["2026-03-04T12:15:00.000Z", /Mar 4, 2026, 12:15\sPM/],
    ["2026-03-04T00:05:00.000Z", /Mar 4, 2026, 12:05\sAM/],
    ["2026-03-04T15:30:00.000Z", /Mar 4, 2026, 3:30\sPM/],
  ])("formats %s", (iso, expected) => {
    expect(formatReviewDate(iso, utcUS)).toMatch(expected);
  });

  it("uses the viewer's time zone", () => {
    expect(formatReviewDate("2026-03-04T12:15:00.000Z", { locale: "en-US", timeZone: "America/Chicago" })).toMatch(
      /6:15\sAM/
    );
  });

  it("returns an empty string for a bad date", () => {
    expect(formatReviewDate("not a date")).toBe("");
  });
});
