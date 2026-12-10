import { fetch } from "./csrf.js";
import { setVideoStats } from "./videos.js";
import { statsFromReviews } from "../utils/reviewScore.js";

const SET_REVIEWS = "reviews/set";

// Replaces the stored reviews with one video's full list. Only one video's
// reviews are shown at a time, so older lists don't need to be kept.
export const setReviews = (reviews) => {
  return {
    type: SET_REVIEWS,
    payload: reviews,
  };
};

// Every review response holds the video's full review list, so the video's
// totals on the home page can be recomputed from it.
const applyReviewList = (dispatch, videoId, reviewObj) => {
  dispatch(setReviews(reviewObj));
  if (videoId) dispatch(setVideoStats(Number(videoId), statsFromReviews(reviewObj)));
};

export const getVideoComments = (videoId) => async (dispatch) => {
  const res = await fetch(`/api/reviews/video/${videoId}`);
  applyReviewList(dispatch, videoId, res.data.reviewObj);
  return res;
};

// The author is always the logged-in user (the server uses the session).
export const postComment = (recommend, score, commentText, videoId) => async (dispatch) => {
  const res = await fetch(`/api/reviews/video/${videoId}`, {
    method: "POST",
    body: JSON.stringify({ recommend, score, commentText }),
  });
  applyReviewList(dispatch, videoId, res.data.reviewObj);
  return res;
};

export const editComment = (recommend, score, commentText, reviewId) => async (dispatch) => {
  const res = await fetch(`/api/reviews/${reviewId}`, {
    method: "POST",
    body: JSON.stringify({ recommend, score, commentText }),
  });
  applyReviewList(dispatch, res.data.reviewObj[reviewId]?.videoId, res.data.reviewObj);
  return res;
};

export const deleteComment = (reviewId) => async (dispatch) => {
  const res = await fetch(`/api/reviews/${reviewId}`, { method: "DELETE" });
  applyReviewList(dispatch, res.data.videoId, res.data.reviewObj);
  return res;
};

const initialState = {};
const reviewReducer = (state = initialState, action) => {
  switch (action.type) {
    case SET_REVIEWS:
      return { ...action.payload };
    default:
      return state;
  }
};
export default reviewReducer;
