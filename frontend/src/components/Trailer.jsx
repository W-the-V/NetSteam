import { useRef, useEffect } from "react";
import ReactPlayer from "../player/YouTubePlayer";
import { titlePlayerFrame } from "../utils/playerTitle";

// The YouTube player used on the home page and in the detail modal. The
// player's iframe is titled after the game (A13).
function Trailer({ video }) {
  const playerRef = useRef(null);
  const title = video?.title;
  const nameFrame = () => titlePlayerFrame(playerRef.current, title);
  useEffect(nameFrame);

  return (
    <div className="videoOuterShell">
      <ReactPlayer
        ref={playerRef}
        className="focusVideo"
        controls={true}
        volume={0.5}
        pip={false}
        width="94%"
        height="100%"
        src={video?.embedURL}
        onReady={nameFrame}
      />
    </div>
  );
}
export default Trailer;
