import { legacy_createStore as createStore, combineReducers, applyMiddleware, compose } from "redux";
import { thunk } from "redux-thunk";
import session from "./session";
import modalReducer from "./Modals";
import videosReducer from "./videos";
import reviewReducer from "./reviews";
import profileReducer from "./profile";

const rootReducer = combineReducers({
  session,
  modal: modalReducer,
  home: videosReducer,
  reviews: reviewReducer,
  profile: profileReducer,
});

// In development, actions and state can be inspected with the Redux DevTools
// browser extension.
const composeEnhancers =
  (import.meta.env.DEV && typeof window !== "undefined" && window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__) || compose;
const enhancer = composeEnhancers(applyMiddleware(thunk));

const configureStore = (preloadedState) => {
  return createStore(rootReducer, preloadedState, enhancer);
};

export default configureStore;
