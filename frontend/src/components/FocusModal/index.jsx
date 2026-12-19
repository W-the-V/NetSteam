import { useState, useMemo, useRef, useEffect } from "react";
import Modal from "react-modal";
import { useDispatch, useSelector } from "react-redux";
import { deactivateFocus, activateComment, deactivateComment } from "../../store/Modals";
import { postComment, editComment, deleteComment } from "../../store/reviews";

import CommentForm from "../CommentForm";
import FormErrors from "../FormErrors";
import Trailer from "../Trailer";
import VideoFacts from "../VideoFacts";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { scoreSummary, statsFromReviews } from "../../utils/reviewScore";
import { formatReviewDate } from "../../utils/formatDate";
import { showFallbackThumbnail, checkThumbnail } from "../../utils/thumbnail";
import Icon from "../Icon";
import "./FocusModal.css";

Modal.setAppElement(document.getElementById("root"));

// The detail view for one video: player, details, and its reviews, where the
// logged-in user can write a review and edit or delete their own.
const FocusModal = ({ setSearchTerm, setSearchState }) => {
  const dispatch = useDispatch();
  const commentState = useSelector((state) => state.modal.comment);
  const focusState = useSelector((state) => state.modal.focus.status);
  const focusId = useSelector((state) => state.modal.focus.id);
  const reviewMap = useSelector((state) => state.reviews);
  const userId = useSelector((state) => state.session.user.id);
  const pictures = useSelector((state) => state.profile.pictures);
  const videos = useSelector((state) => state.home.videos);
  const videoOne = videos[focusId];
  // The review being edited, if any. Only one form is shown at a time.
  const [editingId, setEditingId] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  // After a form closes or a review is deleted, the focused element is gone.
  // Put focus somewhere sensible: the review's Edit button, or Create Review.
  // The change that removes the element also re-renders, which runs this.
  const pendingFocusRef = useRef(null);
  const createButtonRef = useRef(null);
  const editButtonsRef = useRef(new Map());
  const setFocusTarget = (target) => {
    pendingFocusRef.current = target;
  };
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;
    const el = target === "create" ? createButtonRef.current : editButtonsRef.current.get(target);
    el?.focus();
  });

  // A11: the tab title names the open video.
  useDocumentTitle(focusState ? videoOne?.title : null);

  const reviews = useMemo(
    () =>
      Object.values(reviewMap)
        .filter((review) => review.videoId === focusId)
        .sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1)),
    [reviewMap, focusId]
  );
  const { positiveCount, reviewCount } = statsFromReviews(reviews);
  const totalScore = scoreSummary(positiveCount, reviewCount);

  const close = () => {
    setEditingId(null);
    dispatch(deactivateComment());
    dispatch(deactivateFocus());
  };
  const genreClick = (genre) => {
    close();
    setSearchTerm(genre);
    setSearchState(true);
  };
  const toggleCreate = () => {
    setEditingId(null);
    if (commentState) setFocusTarget("create");
    dispatch(commentState ? deactivateComment() : activateComment());
  };
  const cancelEdit = () => {
    setFocusTarget(editingId);
    setEditingId(null);
  };
  const startEdit = (reviewId) => {
    dispatch(deactivateComment());
    setEditingId(reviewId);
  };

  const create = async ({ recommend, commentText }) => {
    await dispatch(postComment(recommend, recommend ? 1 : 0, commentText, focusId));
    dispatch(deactivateComment());
    setFocusTarget("create");
  };
  const saveEdit = async ({ recommend, commentText }) => {
    await dispatch(editComment(recommend, recommend ? 1 : 0, commentText, editingId));
    setFocusTarget(editingId);
    setEditingId(null);
  };
  const remove = async (reviewId) => {
    setDeleteError(null);
    // Set before the store update, whose re-render moves focus.
    setFocusTarget("create");
    try {
      await dispatch(deleteComment(reviewId));
    } catch {
      setFocusTarget(null);
      setDeleteError("That review couldn't be deleted. Please try again.");
    }
  };

  // Reviews include the author's picture; the picture list is a fallback.
  const avatarFor = (review) =>
    review.User?.ProfilePicture?.imageLink || pictures[review.User?.profilePictureId]?.imageLink;

  const title = videoOne?.title;

  return (
    <Modal
      isOpen={focusState}
      onRequestClose={close}
      contentLabel={title ? `${title} details` : "Video details"}
      className="focusInner"
      overlayClassName="focusOuter"
    >
      <div className="homeFocusShell">
        <div className="focusTitleBox">
          <h2 className="focusTitle plainHeading">{title}</h2>
          <button type="button" className="focusCloseIco plainButton" onClick={close} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="focusInnerShell">
          <Trailer video={videoOne} />
          <div className="focusAboutShell" id="focusModalAboutShell">
            <img
              className="gameImg"
              width={480}
              height={360}
              alt=""
              src={videoOne?.imageURL}
              onError={showFallbackThumbnail}
              onLoad={checkThumbnail}
            ></img>
            <div className="aboutVideoText" id="focusModalAboutText">
              {videoOne?.about}
            </div>
            <VideoFacts video={videoOne} score={totalScore} onGenre={genreClick} />
          </div>
        </div>
      </div>
      <section className="commentSectionShell" aria-labelledby="reviews-heading">
        <div className="commentSectionTop">
          <div className="commentTopLeft">
            <div className="topText">Overall Reviews: </div>
            <div className="bottomText">
              {totalScore?.score}
              {totalScore?.score !== "No Reviews Yet" ? (
                <div className="totalReviewText">({totalScore?.total} Reviews)</div>
              ) : null}
            </div>
          </div>
        </div>
        <div className="commentSectionBottom">
          <div className="commentBottomLeft">
            <div className="bottomLeftTitle">
              <h3 id="reviews-heading" className="plainHeading">
                Reviews (sorted by: Most Recent)
              </h3>
              <button
                ref={createButtonRef}
                type="button"
                className="commentBtn"
                onClick={toggleCreate}
                aria-expanded={commentState}
              >
                Create Review
              </button>
            </div>
            <div className="commentLeftShell">
              {commentState && (
                <CommentForm key={`new-${focusId}`} videoTitle={title} onSubmit={create} onCancel={toggleCreate} />
              )}
              <FormErrors errors={deleteError} />
              <ul className="reviewList">
                {reviews.map((rev) =>
                  editingId === rev.id ? (
                    <li key={rev.id}>
                      <CommentForm
                        videoTitle={title}
                        initialRecommend={rev.recommended}
                        initialText={rev.body}
                        submitLabel="Save"
                        onSubmit={saveEdit}
                        onCancel={cancelEdit}
                      />
                    </li>
                  ) : (
                    <li className="commentOuterShell" key={rev.id}>
                      <article className="commentInnerShell" aria-label={`Review by ${rev.User?.username}`}>
                        <div className="commentInnerLeft">
                          <img alt="" src={avatarFor(rev)} className="userProfileImg"></img>
                          <div className="commentUserInfo">
                            <div className="commentUserName">{rev.User?.username}</div>
                            <div className="userTotal">{`${rev.totalCount} reviews`}</div>
                          </div>
                        </div>
                        <div className="commentInnerRight">
                          <div className="commentInnerRightTitle">
                            <div className={rev.recommended ? "ratingImageUp" : "ratingImageDown"} aria-hidden="true">
                              <Icon name={rev.recommended ? "thumbs-up" : "thumbs-down"} />
                            </div>
                            <div className="commentTitleText">
                              <div className="ratingText">{rev.recommended ? "Recommended" : "Not Recommended"}</div>
                              <div className="commentDate">{formatReviewDate(rev.updatedAt)}</div>
                            </div>
                          </div>
                          <div className="commentLowerRightShell">
                            <div className="commentText">{rev.body}</div>
                          </div>
                          {userId === rev.userId && (
                            <div className="commentBtnShell">
                              <button
                                ref={(el) => {
                                  if (el) editButtonsRef.current.set(rev.id, el);
                                  else editButtonsRef.current.delete(rev.id);
                                }}
                                type="button"
                                className="commentBtnS"
                                onClick={() => startEdit(rev.id)}
                                aria-label={`Edit your review of ${title}`}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="commentBtnS"
                                onClick={() => remove(rev.id)}
                                aria-label={`Delete your review of ${title}`}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    </li>
                  )
                )}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </Modal>
  );
};
export default FocusModal;
