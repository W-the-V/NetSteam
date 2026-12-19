import { fetch } from "./csrf.js";
const GET_PICTURES = "pictures/get";

export const setPictures = (pictures) => {
  return {
    type: GET_PICTURES,
    payload: pictures,
  };
};

export const getPictures = () => async (dispatch) => {
  const res = await fetch(`/api/users/profile`);
  dispatch(setPictures(res.data.pictures));
  return res;
};

const initialState = { pictures: {} };
const profileReducer = (state = initialState, action) => {
  let newState;
  switch (action.type) {
    case GET_PICTURES:
      newState = Object.assign({}, state, { pictures: action.payload });
      return newState;
    default:
      return state;
  }
};
export default profileReducer;
