import { showFallbackThumbnail, checkThumbnail } from "../utils/thumbnail";

// A video thumbnail that opens the video (A1). It's a real button, so it can
// be reached with Tab and pressed with Enter or Space; the image's alt text
// (the title) is its name. `onActive` runs on hover and on keyboard focus.
function VideoThumb({ video, onOpen, onActive }) {
  return (
    <button
      type="button"
      className="slide thumbButton"
      onClick={() => onOpen(video.id)}
      onMouseEnter={onActive}
      onFocus={onActive}
    >
      <img
        className="thumbImage"
        src={video.imageURL}
        onError={showFallbackThumbnail}
        onLoad={checkThumbnail}
        alt={video.title}
        // O8: YouTube's hqdefault thumbnails are 480x360. The size lets the
        // browser reserve space; lazy loading skips rows below the fold.
        width={480}
        height={360}
        loading="lazy"
        decoding="async"
      ></img>
    </button>
  );
}
export default VideoThumb;
