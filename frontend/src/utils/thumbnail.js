// Shown when a YouTube thumbnail is missing (for example, the video was
// removed from YouTube).
export const THUMBNAIL_FALLBACK = "/thumbnail-unavailable.svg";

// For a removed video, i.ytimg.com answers 404 but still sends a 120x90 grey
// image, which browsers display, so onError alone never fires.
const isYoutubeMissingImage = (img) => img.naturalWidth === 120 && img.naturalHeight === 90;

const applyFallback = (img) => {
  if (img.dataset.fallback) return; // the fallback itself failed: don't loop
  img.dataset.fallback = "true";
  img.src = THUMBNAIL_FALLBACK;
};

// Use both on every thumbnail:
// <img onError={showFallbackThumbnail} onLoad={checkThumbnail} />

// onError handler for thumbnail <img>s.
export function showFallbackThumbnail(event) {
  applyFallback(event.currentTarget);
}

// onLoad handler for thumbnail <img>s.
export function checkThumbnail(event) {
  const img = event.currentTarget;
  if (isYoutubeMissingImage(img)) applyFallback(img);
}
