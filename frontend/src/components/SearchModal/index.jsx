import { useMemo, useRef, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import { setFocusModal } from "../../store/Modals";
import { getVideoComments } from "../../store/reviews";
import VideoThumb from "../VideoThumb";
import Icon from "../Icon";
import "./SearchModal.css";

// Videos whose title or genre contains the term (case-insensitive).
export function searchVideos(videos, term) {
  const needle = term.trim().toLowerCase();
  if (!needle) return [];
  return videos.filter(
    (video) =>
      video.title.toLowerCase().includes(needle) || video.Genre?.type.toLowerCase().includes(needle)
  );
}

// Search results, shown over the page while there's a search term. This is a
// plain region, not a modal dialog, so the search box stays usable and
// readable by screen readers while results update (A7, A8).
function SearchModal({ searchTerm, onClose }) {
  const dispatch = useDispatch();
  const videoState = useSelector((state) => state.home.videos);
  const results = useMemo(() => searchVideos(Object.values(videoState), searchTerm), [videoState, searchTerm]);

  const openVideo = (id) => {
    dispatch(setFocusModal(id));
    dispatch(getVideoComments(id)).catch(() => {});
  };
  // Escape inside the results closes them (the search box handles its own).
  const regionRef = useRef(null);
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && regionRef.current?.contains(e.target)) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="searchOuter">
      <section ref={regionRef} className="searchInner" aria-label="Search results">
        <div className="searchOuterShell">
          <div className="searchTopShell">
            <p className="resultsText" aria-live="polite">
              {results.length
                ? `${results.length} results found for "${searchTerm}"`
                : `0 Results for "${searchTerm}"`}
            </p>
            <button type="button" className="searchCloseIco plainButton" onClick={onClose} aria-label="Close search results">
              <Icon name="close" />
            </button>
          </div>
          <ul className="resultsShell">
            {results.map((video) => (
              <li key={video.id}>
                <VideoThumb video={video} onOpen={openVideo} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
export default SearchModal;
