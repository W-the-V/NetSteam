import { fetch } from "./csrf.js";

const GET_VIDEOS = "home/videos";
const GET_GENRES = "home/genres";
const SET_VIDEO_STATS = "home/videoStats";

export const setVideos = (videos) => {
  return {
    type: GET_VIDEOS,
    payload: videos,
  };
};
export const setGenres = (genres) => {
  return {
    type: GET_GENRES,
    payload: genres,
  };
};

// Updates one video's review totals ({ reviewCount, positiveCount }) after
// its reviews are fetched or changed, so the home page stays current.
export const setVideoStats = (videoId, stats) => {
  return {
    type: SET_VIDEO_STATS,
    videoId,
    payload: stats,
  };
};

export const getAllVideos = () => async (dispatch) => {
  const res = await fetch("/api/home");
  dispatch(setVideos(res.data.videoObj));
  dispatch(setGenres(res.data.genres));
  return res;
};

const initialState = { videos: {}, genres: [] };
const videosReducer = (state = initialState, action) => {
  let newState;
  switch (action.type) {
    case GET_VIDEOS:
      newState = Object.assign({}, state, { videos: action.payload });
      return newState;
    case SET_VIDEO_STATS: {
      const video = state.videos[action.videoId];
      if (!video) return state;
      return {
        ...state,
        videos: { ...state.videos, [action.videoId]: { ...video, ...action.payload } },
      };
    }
    case GET_GENRES:
      newState = Object.assign({}, state, { genres: action.payload });
      return newState;
    default:
      return state;
  }
};
export default videosReducer;
