import { fetch } from "./csrf.js";

const SET_USER = "session/setUser";
const REMOVE_USER = "session/removeUser";

const setUser = (user) => ({
  type: SET_USER,
  payload: user,
});

const removeUser = () => ({
  type: REMOVE_USER,
});

export const login = ({ credential, password }) => async (dispatch) => {
  const res = await fetch("/api/session", {
    method: "POST",
    body: JSON.stringify({ credential, password }),
  });
  dispatch(setUser(res.data.user));
  return res;
};

// Changes the logged-in user's username and profile picture.
// Resolves to { errors } when the server rejects the change.
export const edit = (info) => async (dispatch) => {
  const res = await fetch("/api/session/edit", {
    method: "POST",
    body: JSON.stringify({ info }),
  });
  if (res.data.errors) {
    return res.data;
  }
  dispatch(setUser(res.data.user));
  return res;
};

export const restoreUser = () => async (dispatch) => {
  const res = await fetch("/api/session");
  dispatch(setUser(res.data.user ?? null));
  return res;
};

export const signup = (user) => async (dispatch) => {
  const { username, email, password } = user;
  const response = await fetch("/api/users", {
    method: "POST",
    body: JSON.stringify({
      username,
      email,
      password,
    }),
  });

  dispatch(setUser(response.data.user));
  return response;
};

// Logs out locally even if the request fails, so the UI never shows a
// logged-in state the user asked to leave.
export const logout = () => async (dispatch) => {
  try {
    return await fetch("/api/session", { method: "DELETE" });
  } finally {
    dispatch(removeUser());
  }
};

const initialState = { user: null };

function reducer(state = initialState, action) {
  switch (action.type) {
    case SET_USER:
      return { ...state, user: action.payload };
    case REMOVE_USER:
      return { ...state, user: null };
    default:
      return state;
  }
}

export default reducer;
