// Renders a component with a real Redux store and a router, like main.jsx.
import { render } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router";
import configureStore from "../store";

export function renderWithProviders(ui, { preloadedState, route = "/" } = {}) {
  const store = configureStore(preloadedState);
  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </Provider>
  );
  return { store, ...result };
}

// Default slices, so tests only spell out what they change.
export const baseState = (overrides = {}) => ({
  session: { user: null },
  modal: { login: false, signup: false, focus: { status: false, id: 0 }, comment: false, profile: false },
  home: { videos: {}, genres: [] },
  reviews: {},
  profile: { pictures: {} },
  ...overrides,
});
