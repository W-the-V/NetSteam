import { describe, it, expect } from "vitest";
import { showFallbackThumbnail, checkThumbnail, THUMBNAIL_FALLBACK } from "./thumbnail";

const imgWithSize = (width, height) => {
  const img = document.createElement("img");
  img.src = "https://i.ytimg.com/vi/someVideoId/hqdefault.jpg";
  Object.defineProperty(img, "naturalWidth", { value: width });
  Object.defineProperty(img, "naturalHeight", { value: height });
  return img;
};

describe("thumbnail fallback", () => {
  it("swaps in the fallback when the image fails, only once", () => {
    const img = imgWithSize(0, 0);
    showFallbackThumbnail({ currentTarget: img });
    expect(img.getAttribute("src")).toBe(THUMBNAIL_FALLBACK);

    img.src = "/other.png";
    showFallbackThumbnail({ currentTarget: img });
    expect(img.getAttribute("src")).toBe("/other.png");
  });

  it("swaps in the fallback for YouTube's 120x90 'no thumbnail' image", () => {
    const img = imgWithSize(120, 90);
    checkThumbnail({ currentTarget: img });
    expect(img.getAttribute("src")).toBe(THUMBNAIL_FALLBACK);
  });

  it("keeps a real thumbnail", () => {
    const img = imgWithSize(480, 360);
    checkThumbnail({ currentTarget: img });
    expect(img.getAttribute("src")).toMatch(/hqdefault\.jpg$/);
  });
});
