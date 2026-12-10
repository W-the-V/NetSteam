import {
  legacy_createStore as createStore,
  combineReducers,
  applyMiddleware,
  compose,
} from "redux";
import { thunk } from "redux-thunk";
import { createLogger } from "redux-logger";
import session from "./session";
import modalReducer from "./Modals";
import menuReducer from "./showMenu";
import videosReducer from "./videos";
import reviewReducer from "./reviews";
import profileReducer from "./profile";

const rootReducer = combineReducers({
  session,
  modal: modalReducer,
  menu: menuReducer,
  home: videosReducer,
  reviews: reviewReducer,
  profile: profileReducer,
});

let enhancer;

if (import.meta.env.PROD) {
  enhancer = applyMiddleware(thunk);
} else {
  const composeEnhancers =
    window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose;
  enhancer = composeEnhancers(applyMiddleware(thunk, createLogger({ collapsed: true })));
}

const configureStore = (preloadedState) => {
  return createStore(rootReducer, preloadedState, enhancer);
};

export default configureStore;
