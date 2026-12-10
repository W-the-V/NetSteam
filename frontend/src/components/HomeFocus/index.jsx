import { useState, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Navigate } from "react-router";
import Carousel from "../Carousel";
import Trailer from "../Trailer";
import VideoFacts from "../VideoFacts";
import { setFocusModal } from "../../store/Modals";
import { getVideoComments } from "../../store/reviews";
import { scoreSummary } from "../../utils/reviewScore";
import "./HomeFocus.css";
import { showFallbackThumbnail, checkThumbnail } from "../../utils/thumbnail";

// Videos with at least this many reviews are "Trending".
const TRENDING_MIN_REVIEWS = 10;

// The featured video at the top of the home page, and the Trending row under
// it. Hovering a Trending thumbnail features that video.
function HomeFocus({ setSearchTerm, setSearchState }) {
  const dispatch = useDispatch();
  const sessionUser = useSelector((state) => state.session.user);
  const allVideos = useSelector((state) => state.home.videos);
  const videos = useMemo(
    () => Object.values(allVideos).filter((video) => video.reviewCount >= TRENDING_MIN_REVIEWS),
    [allVideos]
  );
  const [featuredIndex, setFeaturedIndex] = useState(0);
  // If the Trending list shrinks, fall back to its first video.
  const videoOne = videos[featuredIndex] || videos[0];

  const genreClick = (genre) => {
    setSearchTerm(genre);
    setSearchState(true);
  };
  // Totals come from /api/home and are updated whenever a video's reviews
  // change (see store/reviews.js).
  const score = scoreSummary(videoOne?.positiveCount, videoOne?.reviewCount);
  const openVideo = (id) => {
    dispatch(setFocusModal(id));
    dispatch(getVideoComments(id)).catch(() => {});
  };
  if (!sessionUser) {
    return <Navigate to="/" replace />;
  }
  return (
    <>
      <section className="homeFocusShell" aria-label="Featured video">
        <div className="focusTitleBox">
          <h2 className="focusTitle plainHeading">{videoOne?.title}</h2>
        </div>
        <div className="focusInnerShell">
          <Trailer video={videoOne} />
          <div className="focusAboutShell">
            <img
              className="gameImg"
              width={480}
              height={360}
              src={videoOne?.imageURL}
              onError={showFallbackThumbnail}
              onLoad={checkThumbnail}
              alt=""
            ></img>
            <div className="aboutVideoText">{videoOne?.about}</div>
            <VideoFacts video={videoOne} score={score} onGenre={genreClick}>
              <div className="focusButtonShell">
                {videoOne && (
                  <button type="button" className="modalFooterText plainButton" onClick={() => openVideo(videoOne.id)}>
                    Show more<span className="visuallyHidden"> about {videoOne.title}</span>
                  </button>
                )}
              </div>
            </VideoFacts>
          </div>
        </div>
      </section>
      <Carousel title="Trending" videos={videos} onHover={setFeaturedIndex} />
    </>
  );
}
export default HomeFocus;
