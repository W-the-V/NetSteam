import { useDispatch } from "react-redux";
import { CarouselProvider, Slider, Slide, ButtonBack, ButtonNext } from "pure-react-carousel";
import { setFocusModal } from "../../store/Modals";
import { getVideoComments } from "../../store/reviews";
import VideoThumb from "../VideoThumb";
import useThumbsPerPage from "../../hooks/useThumbsPerPage";
import "pure-react-carousel/dist/react-carousel.es.css";
import Icon from "../Icon";
import "./Carousel.css";

const chunk = (items, size) => {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
};

// A titled, scrollable row of video thumbnails: five per page on desktop,
// fewer on narrower screens (A15). Choosing a
// thumbnail opens its detail modal. `onHover(index)`, if given, is called with
// the video's position when it's hovered or focused (used by Trending).
// Off-screen slides are inert, so Tab only reaches the visible thumbnails;
// the Previous/Next buttons (or the arrow keys) page through the rest.
function Carousel({ title, videos, onHover }) {
  const dispatch = useDispatch();
  const openVideo = (id) => {
    dispatch(setFocusModal(id));
    dispatch(getVideoComments(id)).catch(() => {});
  };
  const perPage = useThumbsPerPage();
  const slides = chunk(videos, perPage);

  return (
    <section className="carouselOuterShell" aria-label={title} style={{ "--per-page": perPage }}>
      <div className="carouselTitleShell">
        <h2 className="carouselTitle plainHeading">{title}</h2>
      </div>
      <CarouselProvider
        naturalSlideWidth={100}
        naturalSlideHeight={125}
        totalSlides={slides.length}
        // Changing the page size regroups the slides; start again at page 1.
        key={perPage}
        infinite={true}
        className="carouselInnerShell"
      >
        <ButtonBack className="carouselButton cbLeft" aria-label={`Previous ${title} videos`}>
          <Icon name="angle-left" className="arrowLeft" />
        </ButtonBack>
        <Slider className="carouselSlider" role="group" ariaLabel={`${title} videos`}>
          {slides.map((group, slideIndex) => (
            <Slide
              className="carouselSlide"
              index={slideIndex}
              key={group[0].id}
              role="group"
              ariaLabel={`Page ${slideIndex + 1} of ${slides.length}`}
            >
              {group.map((video, i) => (
                <VideoThumb
                  key={video.id}
                  video={video}
                  onOpen={openVideo}
                  onActive={onHover ? () => onHover(slideIndex * perPage + i) : undefined}
                />
              ))}
            </Slide>
          ))}
        </Slider>
        <ButtonNext className="carouselButton cbRight" aria-label={`Next ${title} videos`}>
          <Icon name="angle-right" className="arrowRight" />
        </ButtonNext>
      </CarouselProvider>
    </section>
  );
}

export default Carousel;
