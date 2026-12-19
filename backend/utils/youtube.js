// Helpers for the YouTube links stored in Videos.embedURL. Thumbnails are
// built from the link, so no image has to be stored or hosted.

// Matches the 11-character video id in the usual link shapes:
// youtube.com/watch?v=ID (anywhere in the query), youtu.be/ID,
// youtube.com/embed/ID, /shorts/ID and /v/ID. Tolerates the malformed query
// strings in older seed data ("...&ab_channel=IGN?rel=0").
const YOUTUBE_ID = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|v\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

const youtubeId = (url) => {
  if (typeof url !== "string") return null;
  const match = url.match(YOUTUBE_ID);
  return match ? match[1] : null;
};

const watchURL = (id) => `https://www.youtube.com/watch?v=${id}`;

// hqdefault (480x360) exists for every public video. It's 4:3 with
// letterboxing for widescreen trailers, so the frontend shows it with
// `object-fit: cover`.
const thumbnailURL = (url) => {
  const id = youtubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
};

// The canonical watch link for any supported YouTube link, or null.
const normalizeYoutubeURL = (url) => {
  const id = youtubeId(url);
  return id ? watchURL(id) : null;
};

module.exports = { youtubeId, thumbnailURL, normalizeYoutubeURL, watchURL };
