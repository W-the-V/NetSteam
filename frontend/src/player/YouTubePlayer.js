import { lazy } from "react";
import { createReactPlayer } from "react-player/ReactPlayer";
import { canPlay } from "react-player/patterns";

// O7: react-player's default export bundles a player for every source it
// supports (HLS, DASH, Mux, Vimeo, ...), about 2 MB of chunks. Every trailer
// here is a YouTube link (the Video model rejects anything else), so build
// the same component with only the YouTube player.
const players = [
  {
    key: "youtube",
    name: "YouTube",
    canPlay: canPlay.youtube,
    player: lazy(() => import("youtube-video-element/react")),
  },
];

const YouTubePlayer = createReactPlayer(players, null);
export default YouTubePlayer;
