import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { youtubeId, thumbnailURL, normalizeYoutubeURL } = require("../utils/youtube");

const ID = "liQLtCLq3tc";

describe("youtubeId", () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=30s`,
    `https://www.youtube.com/watch?feature=share&v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&ab_channel=IGN?rel=0&modestbranding=1`,
    `https://www.youtube.com/watch?v=${ID}?rel=0&modestbranding=1`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/embed/${ID}?autoplay=1`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}`,
  ])("finds the id in %s", (url) => {
    expect(youtubeId(url)).toBe(ID);
  });

  it.each([
    [undefined],
    [""],
    ["https://vimeo.com/123456789"],
    ["https://www.youtube.com/watch?v=short"],
    [`https://www.youtube.com/watch?v=${ID}x`],
    [`https://example.com/watch?v=${ID}`],
  ])("returns null for %s", (url) => {
    expect(youtubeId(url)).toBeNull();
  });
});

describe("thumbnailURL", () => {
  it("builds the hqdefault thumbnail from the link", () => {
    expect(thumbnailURL(`https://youtu.be/${ID}`)).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  });

  it("returns null when the link isn't a YouTube video", () => {
    expect(thumbnailURL("https://vimeo.com/1")).toBeNull();
  });
});

describe("normalizeYoutubeURL", () => {
  it("returns the plain watch link", () => {
    expect(normalizeYoutubeURL(`https://www.youtube.com/watch?v=${ID}&ab_channel=IGN?rel=0&modestbranding=1`)).toBe(
      `https://www.youtube.com/watch?v=${ID}`
    );
  });
});
