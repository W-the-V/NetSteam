import { useState, useEffect, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Navigate } from "react-router";
import "./Home.css";
import HomeFocus from "../HomeFocus";
import Carousel from "../Carousel";
import FocusModal from "../FocusModal";
import Profile from "../Profile";
import { getAllVideos } from "../../store/videos";
import { getPictures } from "../../store/profile";
import useDocumentTitle from "../../hooks/useDocumentTitle";

function Home({ setSearchTerm, setSearchState }) {
  const dispatch = useDispatch();
  const sessionUser = useSelector((state) => state.session.user);
  const videos = useSelector((state) => state.home.videos);
  const genres = useSelector((state) => state.home.genres);
  const [loadError, setLoadError] = useState(false);
  useDocumentTitle("Home");

  useEffect(() => {
    dispatch(getAllVideos()).catch(() => setLoadError(true));
    // Reviews carry their authors' pictures, so a failure here only affects
    // the header avatar and the Profile modal.
    dispatch(getPictures()).catch(() => {});
  }, [dispatch]);

  // Videos grouped by genre id, recomputed only when the videos change.
  const videosByGenre = useMemo(() => {
    const groups = {};
    Object.values(videos).forEach((video) => {
      (groups[video.genreId] ||= []).push(video);
    });
    return groups;
  }, [videos]);

  if (!sessionUser) {
    return <Navigate to="/" replace />;
  }
  return (
    <div className="homeOuterShell">
      <Profile />
      <FocusModal setSearchTerm={setSearchTerm} setSearchState={setSearchState} />
      <h1 className="visuallyHidden">NetSteam trailers</h1>
      <div role="alert">
        {loadError && <p className="modalErrors">Videos couldn&apos;t be loaded. Please reload the page.</p>}
      </div>
      <HomeFocus setSearchTerm={setSearchTerm} setSearchState={setSearchState} />
      {genres.map((genre) => (
        <Carousel key={genre.id} title={genre.type} videos={videosByGenre[genre.id] || []} />
      ))}
    </div>
  );
}
export default Home;
