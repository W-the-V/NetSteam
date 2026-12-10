// Kept in its own file: React prints the missing-key warning only once per
// component, so this must be the first FocusModal render in the process.
import { it, expect, vi } from "vitest";
import FocusModal from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { demoUser, videoObj, genres, pictures, reviewObj } from "../../test/fixtures";

const noop = () => {};

// B3 (ACTION_PLAN.md): review list items used to have no key.
it("renders the review list without React key warnings (B3)", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  renderWithProviders(
    <FocusModal searchTerm="" setSearchTerm={noop} searchState={false} setSearchState={noop} />,
    {
      preloadedState: baseState({
        session: { user: demoUser },
        modal: { ...baseState().modal, focus: { status: true, id: 1 } },
        home: { videos: videoObj, genres },
        reviews: reviewObj,
        profile: { pictures },
      }),
    }
  );
  const keyWarnings = error.mock.calls.filter((args) => args.join(" ").includes('unique "key"'));
  expect(keyWarnings).toHaveLength(0);
});
