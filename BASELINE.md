# Warnings & issues baseline

Recorded **2026-12-09** after upgrading every dependency to its latest stable version, with Node 24.24.0 and npm 11.21.3.

Use this as the reference point: new work shouldn't add to these numbers, and each fix should remove an entry.

How to re-check:

```powershell
npm audit --prefix backend; npm audit --prefix frontend
```

```powershell
npm outdated --prefix backend; npm outdated --prefix frontend
```

```powershell
npm run lint
```

```powershell
npm run build
```

## Summary

| Check | Result |
|-------|--------|
| `npm audit` (backend / frontend / root) | **0 / 0 / 0** vulnerabilities |
| `npm outdated` (backend / frontend) | **none** |
| npm deprecation warnings on clean install | **1** (transitive, no fix available) |
| ESLint (`npm run lint`) | Backend **0** and frontend **0** problems (frontend was 76 at baseline). Both are enforced in CI. |
| `vite build` | Succeeds. **0 warnings** (the chunk-size warning went with the unused players in Phase 7). JS output 382 kB, was 2.43 MB |
| Backend startup / runtime log | **No warnings** |
| Browser console (normal use) | **0 errors** from app code. 3 network 404s for the removed trailers' thumbnails (§5) |
| Automated tests (`npm test`) | Backend **131 pass**; frontend **126 pass**, including axe-core checks of every screen and dialog. **0 expected-fail** (see §6) |
| Accessibility (axe-core in the browser, incl. contrast) | **0 violations** on the splash page, home page, search, header menus, video dialog (with review form) and profile dialog. Reflow: no sideways scrolling from 320 px up (A15) |

---

## 1. Dependencies

### Security advisories: 0

Two transitive packages are pinned with npm `overrides` to clear advisories that their parents haven't fixed yet:

| Where | Override | Reason |
|-------|----------|--------|
| `backend/package.json` | `uuid ^11.1.1` | `sequelize@6` depends on `uuid@8` (GHSA-w5hq-g745-h8pq). |
| `backend/package.json` | `js-beautify ^2.0.3`, `glob ^15.0.3`, `editorconfig ^4.0.3` | `sequelize-cli@6` → `js-beautify@1` → vulnerable `glob` and `minimatch` (GHSA-3g3m-2fjr-6pw4, GHSA-g3hv-75wg-m249, and others). |
| `frontend/package.json` | `eslint-plugin-jsx-a11y` → `eslint: $eslint` | The plugin's peer range stops at ESLint 9, but it works with ESLint 10. |

Remove each override once the parent package ships a fixed release. Check with `npm ls <pkg>`.

### Deprecation warnings on install: 1

| Package | Pulled in by | Notes |
|---------|-------------|-------|
| `dottie@2.0.7` (backend) | `sequelize@6` | No Sequelize 6 release drops it. Sequelize 7 is still alpha. |

### Removed or replaced during the upgrade

| Old | New | Why |
|-----|-----|-----|
| `react-scripts` (CRA) | `vite` + `@vitejs/plugin-react` | CRA is unmaintained and its dependency tree has advisories that will never be patched. |
| `csurf` | `backend/utils/csrf.js` (built on the `csrf` token library) | `csurf` is archived, and its pinned `cookie` dependency is vulnerable. The cookie and header contract (`XSRF-TOKEN`) is unchanged. |
| `aws-sdk` v2, `multer`, `backend/awsS3.js` | removed | Never imported. `aws-sdk` v2 is end-of-life. |
| `faker` | `@faker-js/faker` | `faker` is abandoned. |
| `dotenv`, `dotenv-cli`, `nodemon`, `per-env` | Node built-ins (`process.loadEnvFile`, `node --watch`) | `per-env` silently did nothing on npm 7+. |
| `body-parser` | `express.json()` / `express.urlencoded()` | Built into Express. |
| `react-router-dom` 5 | `react-router` 8 | `Switch`/`Redirect` became `Routes`/`Navigate`, and `NavLink exact` became `end`. |
| `eslint-plugin-react` | `@eslint-react/eslint-plugin` | `eslint-plugin-react` crashes on ESLint 10. |
| `@testing-library/*` | removed | No tests used them. (Re-added as dev dependencies for the Phase 1 tests.) |
| `redux-logger` | Redux DevTools extension (dev only) | Removed in Phase 5. Unmaintained since 2017; it was the source of the `deep-diff` deprecation warning. |
| `express-async-handler` | removed | Removed in Phase 5. Express 5 forwards rejected promises from handlers to the error handler itself. |

---

## 2. Frontend lint: 76 problems at baseline → 0 after Phase 6

Phase 5 fixed every non-accessibility problem (76 → 38). Phase 6 fixed the 38 `jsx-a11y` errors, and CI now fails on any new lint problem.

The original baseline, kept for reference. All of these were in code that existed before the upgrade. CRA showed most of them as "Compiled with warnings".

| Count | Severity | Rule | What it means |
|------:|----------|------|---------------|
| 17 | warn | `no-unused-vars` | Unused imports and variables, spread across most components. |
| 17 | error | `jsx-a11y/click-events-have-key-events` | `onClick` on elements that have no keyboard handler. |
| 9 | error | `jsx-a11y/no-static-element-interactions` | Clickable `<div>`s and `<i>`s that should be `<button>`s. |
| 8 | error | `jsx-a11y/no-noninteractive-element-interactions` | Click handlers on `<img>`, `<p>` and similar elements. |
| 6 | error | `jsx-a11y/label-has-associated-control` | Form labels not linked to their inputs (Login and SignUp modals). |
| 5 | error | `jsx-a11y/alt-text` | `<img>` tags without `alt` (Navigation, Profile, SearchModal). |
| 4 | warn | `@eslint-react/no-array-index-key` | Array index used as `key` (LoginModal:70, Profile:104/112, SignUpModal:83). |
| 3 | warn | `react-hooks/exhaustive-deps` | Missing effect dependencies (Home:21, Profile:45, SearchModal:48). |
| 2 | error | `@eslint-react/no-missing-key` | List items without `key` (**FocusModal:220**, **SearchModal:71**). The FocusModal one also logs a React warning at runtime. |
| 2 | error | `react-hooks/set-state-in-effect` | Synchronous `setState` inside `useEffect` (Profile:43, SearchModal:47). |
| 1 | error | `no-duplicate-case` | **`store/showMenu.js:22` and `:27` both handle `DEVELOPER_CHANGE`**, so the second branch never runs. This is a real bug. |
| 1 | error | `no-empty-pattern` | Empty destructuring `({})` in Profile:9. |
| 1 | warn | `eqeqeq` | `==` comparison in SignUpModal:49. |

Problems per file: Profile 13, SignUpModal 12, SearchModal 9, LoginModal 8, CommentForm 5, DropDown 5, FocusModal 4, Splash 4, Carousel 3, HomeFocus 3, Navigation 3, Home 2, App 1, showMenu 1.

The backend had no linter at baseline. Phase 5 added ESLint (`backend/eslint.config.mjs`, `npm run lint:backend`): 0 problems, and CI fails on any new one.

---

## 3. Build: 1 warning at baseline → 0 after Phase 7

At baseline, `vite build` warned that some chunks were larger than 500 kB: react-player 3 bundled a player for every source type (HLS 580 kB, DASH 820 kB, Mux 540 kB). Phase 7 builds the player with only YouTube (`frontend/src/player/YouTubePlayer.js`), so those chunks and the warning are gone.

---

## 4. Runtime errors in the browser console: 2 at baseline → 0 after Phase 5

Both were fixed in Phase 5 (B3 and B4). At baseline, both were pre-existing bugs that still showed up on the upgraded stack:

1. **`Each child in a list should have a unique "key" prop` (FocusModal)** appears whenever a trailer's detail modal opens. Lint reports the same problem (`FocusModal:220`).
2. **`TypeError: Cannot read properties of null (reading 'classList')` in `DropDown/index.jsx` `devHover`** is thrown on logout. The component reads DOM elements with `document.querySelector`, and `.userNameShell` has already unmounted when `onMouseLeave` fires. Navigation, Profile and the modals use the same pattern of manipulating the DOM directly instead of using React state.

---

## 5. Functional and security issues found during review

These don't produce warnings, but they belong in the baseline:

### Security
- ~~Debug routes are still mounted~~ Removed in Phase 2.
- **Production database settings are hard-coded:** `config/database.js` uses `rejectUnauthorized: false` for SSL. This is acceptable for Heroku-style hosts but should be revisited.

### Data and assets
- ~~Video thumbnails are broken.~~ Fixed in Phase 4: built from each video's YouTube link.
- **3 of the 55 trailers have been removed from YouTube** (Age of Empires: Definitive Edition `Q3rDhoWcVgQ`, Battlefield 4 `sclTMEd7JN8`, Borderlands 3 `d9Gu1PspA3Y`): they show a "Trailer unavailable" thumbnail and won't play. Replacing them needs new trailer links.

### Code quality
- ~~The review routes run one `COUNT` query per review (N+1).~~ Fixed in Phase 3: two queries per request.
- ~~Usernames aren't checked for uniqueness~~ Fixed in Phase 2 (case-insensitive unique indexes, migration 7).
- ~~When an API call fails with a 4xx status, most callers don't catch the error.~~ Fixed in Phase 5: login, sign-up, demo login, profile edit, review create/edit/delete, home loading and session restore all catch errors and show a message.
- ~~The error handler logs a full stack trace for every 404.~~ Only 5xx errors are logged since Phase 2.
- ~~`frontend/public/manifest.json` is a leftover template file.~~ Deleted in Phase 5; `site.webmanifest` now has the app name and colors.

### Repository
- ~~`.DS_Store` is committed.~~ Removed from git in Phase 5 and added to `.gitignore`.
- ~~No automated tests and no CI.~~ Added in Phase 1 (§6). ~~The backend has no linter.~~ Added in Phase 5.
- Production mode (`NODE_ENV=production`) was checked for routing and static file serving, but not against a real SSL Postgres database.

---

## 6. Automated tests (Phase 1, added 2026-12-10)

Run everything from the repository root with `npm test`, or one package with `npm run test:backend` / `npm run test:frontend`. CI (`.github/workflows/ci.yml`) runs both suites, the production build and `npm audit` on every pull request. Lint for both packages fails the build.

| Suite | Tools | What it covers |
|-------|-------|----------------|
| Backend (`backend/test`) | Vitest + Supertest against a real PostgreSQL test database | CSRF (including the first-load race), login/restore/logout, signup validation, profile pictures, `/api/home`, review read/create/edit/delete with authorization (401/403/404, body `userId` ignored), profile edit rules |
| Frontend (`frontend/src/**/*.test.*`) | Vitest + React Testing Library + jsdom + MSW + axe-core | `csrf.js` fetch wrapper, every reducer, session/video/review thunks, App startup, LoginModal, SignUpModal, Profile, Navigation (menus, search, logout, demo login), Home, FocusModal (review create/edit/cancel/delete and errors), score/thumbnail/date utilities. `src/test/accessibility.test.jsx` runs axe on every screen and dialog and checks keyboard behavior (menus, search, focus after closing forms, skip link, tab titles) |

**Backend test database:** the tests use `netsteam_test` (override with `DB_TEST_DATABASE`) on the same server and login as development. The first run creates it; every run rebuilds its schema with `db:migrate:undo:all` + `db:migrate`, and each test starts from a small fixed data set (`backend/test/helpers/db.js`). The tests refuse to run if the test and development database names match. Postgres must be running.

**Expected-fail tests:** known bugs from ACTION_PLAN.md are written as tests of the *intended* behavior and marked `it.fails`, so they pass while the bug exists. When a fix lands, the test starts failing with "Expect test to fail"; change `it.fails` to `it`. Phase 2 turned all 9 backend ones into regular tests, Phase 5 four frontend ones, and Phase 6 the last four (A1 ×2, A2, A4). **None remain.** Use the same pattern for the next known bug.

Test-only changes to app code: `backend/config/database.js` has a `test` block, `backend/app.js` skips request logging when `NODE_ENV=test`, `backend/vitest.config.mjs` raises the login and sign-up rate limits, and `frontend/src/store/index.js` only connects Redux DevTools in development.

## Fixed in Phase 7: frontend performance and hardening (2026-12-10)

| ID | Change |
|----|--------|
| O7 | `frontend/src/player/YouTubePlayer.js` builds react-player with only its YouTube player (every trailer is a YouTube link; the model rejects others). Removed the HLS, DASH and Mux chunks: JavaScript output went from **2.43 MB to 382 kB** across all chunks, and the build warning is gone. `youtube-video-element` is now a direct dependency. Lazy-loading the dialogs wasn't needed: react-modal only mounts a dialog's contents (and its player) while it's open. |
| O9 | Font Awesome 5.5 (a CDN stylesheet plus web fonts, for 8 icons) is replaced by inline SVG icons drawn for this app (`frontend/src/components/Icon.jsx`). That removes a third-party request and the last non-YouTube origin. |
| O8 | Thumbnails have `width`/`height` (480×360) and `loading="lazy"`, so off-screen rows and carousel pages don't load until needed. The share image `netsteam.png` (1921×1009, 2.07 MB) is now `netsteam-og.jpg` (1200×630, 130 kB). The splash background was re-encoded (378 → 234 kB). Deleted four unused images (`background-img`, `-img2`, `-img3`, `header.jpg`, about 900 kB). |
| O11 | `compression` middleware: `/api/home` on the seeded data is 31.5 kB, **9.3 kB gzipped**. In production, Vite's hashed files under `/assets` are served with `Cache-Control: max-age=31536000, immutable`; `index.html` is still revalidated. |
| S7 | Content Security Policy on (`backend/utils/csp.js`): `default-src 'self'`; scripts from this origin and `www.youtube.com` only (no inline scripts, no eval); frames from YouTube; images from this origin and `i.ytimg.com`; `object-src 'none'`; `frame-ancestors 'self'`; `upgrade-insecure-requests` in production (set `CSP_UPGRADE_INSECURE=false` to run the production build over plain http). `style-src` allows `'unsafe-inline'` because the YouTube player element puts a `<style>` in its shadow root. |

**Checked:** the production build served behind the CSP in the browser (home page, search, opening a video, playing a trailer): no CSP violations. Asset and index cache headers were checked on the production router. Backend tests cover the CSP header and compression negotiation.

**Found and fixed during the check (Phase 6 regression):** renaming the search box's ref in Phase 6 also renamed its CSS class (`searchInputBox` → `searchInputRefBox`), so the collapsed search box showed as a white sliver. The class is restored, and the Navigation test now checks it.

## Fixed in Phase 6: accessibility (2026-12-10)

Checked with axe-core in the component tests (everything except color contrast, which jsdom can't measure) and in the browser against the running app (including contrast), plus a keyboard pass in the browser.

| ID | Change |
|----|--------|
| A1 | Every control is a real `<button>` or link: thumbnails (`components/VideoThumb.jsx`), "Show more", the search toggle, close icons, thumbs up/down, profile pictures, menu items and the modal footer links. Thumbnails are reachable with Tab; off-screen carousel pages are inert, and the arrow keys or Previous/Next page through them. Focusing a Trending thumbnail features it, like hovering does. |
| A2 | The account and About menus are disclosure buttons (`aria-expanded`, `aria-controls`). Click, Enter or Space opens one and moves focus to its first item; Escape closes it and returns focus; tabbing out or clicking elsewhere closes it. Hover still works. |
| A3 | Removed `outline: none` from every control; one `:focus-visible` ring (3px `#66c0f4`) shows for keyboard focus only. |
| A4 | Labels are linked to inputs (`htmlFor`/`id`, or a hidden label for the splash email, search box and review text). Added `autocomplete` (`email`, `username`, `current-password`, `new-password`). The splash email field is `type="email"` inside a form, so Enter submits. |
| A5 | Useful alt text (game titles on thumbnails, "Avatar 1"–"Avatar 5" for profile pictures); duplicate and decorative images and all Font Awesome icons are hidden from screen readers. |
| A6 | Icon-only buttons have names: Search / Close search, Account menu, Close, "Previous/Next Action videos". New-tab links say "(opens in a new tab)". |
| A7 | Every dialog moves focus into itself when it opens and returns it when it closes (to the thumbnail or button that opened it; Profile returns to the Account menu button). Dialog names are correct. Search results are no longer a modal (it hid the search box from screen readers while you typed): they're a labelled region after the search box, and Escape closes them. |
| A8 | Form errors are in an `role="alert"` region (`components/FormErrors.jsx`), as a real list, linked to the inputs with `aria-describedby`. The results count is a polite live region. After saving, cancelling or deleting a review, focus moves to its Edit button or Create Review instead of being lost. |
| A9 | Recommend / Not recommended are toggle buttons with `aria-pressed`. The chosen one also gets a white outline and its name is shown as text, so the choice isn't shown by color alone. |
| A10 | `<header>`, `<nav>`, `<main>` landmarks, a "Skip to content" link, an `<h1>` on each page, and `<h2>`/`<h3>` for the featured video, carousel rows, dialogs and the reviews list. The details block (Release Date, Developer, …) was read as all labels then all values; each value now carries its own label (`components/VideoFacts.jsx`). |
| A11 | Tab titles per page and per open video (`hooks/useDocumentTitle.js`), for example "Valheim – NetSteam". |
| A12 | Contrast measured with axe in the browser. Review counts were `#556772` (2.7:1): now `#9aa6b1` (6.4:1), or `#c7d5e0` on the darker strip. Hover states used white on `#66c0f4` (2.0:1): now `#171a21` (8.7:1). |
| A13 | Trailer iframes are titled "&lt;game&gt; trailer" (`components/Trailer.jsx`; react-player keeps the iframe in a shadow root, so it's set once the player is ready). Edit/Delete buttons say "Edit your review of Valheim". |
| A14 | Transitions and animations are turned off under `prefers-reduced-motion: reduce`. |

**Tests:** the last 4 expected-fail tests now pass as regular tests, and `src/test/accessibility.test.jsx` adds 15 more (axe on each screen and dialog, focus management, skip link, tab titles, toggle state) and the Navigation tests 4 (keyboard menus, search). `axe-core` is now a direct dev dependency.

**Still open:**
- Not done from the Phase 6 plan: browser tests with Playwright, and a screen-reader (NVDA) pass. Both need a person or a browser download; axe and the keyboard pass cover the automated part.

## Fixed in Phase 5: frontend correctness and dead code (2026-12-10)

| ID | Change |
|----|--------|
| B4 | Menus, search and modals use React state instead of `document.querySelector` and `classList`. Fixes the `classList` of null error on logout. The avatar menu, About menu and search box close each other, and search closes the open video. |
| B5, O4 | FocusModal renders one edit form, only for the review being edited, pre-filled, with Save and Cancel (it used to render a hidden form per review). Only your own reviews show Edit and Delete. |
| B2, B9 | FocusModal no longer crashes when profile pictures haven't loaded (avatars come from each review's author). Dates use `Intl` (`utils/formatDate.js`), so noon shows as 12:00 PM. |
| B3 | Every list has a stable `key`; the React key warning is gone. |
| B10 | Failed calls are caught and shown: login, sign-up, demo login, profile edit, review create/edit/delete, home loading (with a "couldn't be loaded" message) and session restore. `getAllVideos` uses the checked fetch wrapper. |
| B11 | CommentForm owns its draft text, so the textarea is always controlled. |
| B12 | Review thunks use absolute API paths, so they work from any page URL, and no longer send `userId` (the server ignores it). |
| B13 | SearchModal's `isOpen` is a boolean; each modal has its own `contentLabel`. |
| B14 | Profile selects a picture by its id, not its array position. |
| B16 | Demo login is awaited in the sign-up and login modals; failures show an error instead of being lost. |
| B17 | The NetSteam logo is a single link with an accessible name (no button inside a link). |
| O6 | Search results, genre rows and Trending are computed with `useMemo` instead of on every render or via `useEffect` + `setState`. |
| O10 | The reviews reducer replaces the list on each fetch instead of merging every video's reviews into one growing map. |
| Dead code | Deleted `store/showMenu.js` (with its duplicate `case`), `store/userList.js`, `public/manifest.json`, `User.getCurrentUserById`, `redux-logger`, `express-async-handler`, unused imports and commented-out blocks. |
| Lint | Frontend 76 → 38 (all `jsx-a11y`). Backend ESLint added at 0 and enforced in CI. |

**Checked in the browser** (dev servers, seeded data): demo login, avatar menu, Profile (demo username read-only), open a video, create → edit (pre-filled) → delete a review, search ("rpg" → 9 results), logout. No console errors from app code; no backend errors.

**Still open:** the `UserList` model and its migration are still in place (no frontend uses them) until you decide whether to build a watch list or delete them. B20 (3 removed trailers) needs replacement links.

## Fixed in Phase 4: video thumbnails and embed links (2026-12-10)

| ID | Change |
|----|--------|
| B1 | Thumbnails are built from each video's YouTube link (`https://i.ytimg.com/vi/<id>/hqdefault.jpg`, `backend/utils/youtube.js`). `Video.imageURL` is now a virtual field, so the API response shape is unchanged, and migration `9-derive-video-thumbnails.js` drops the stored column, which pointed at the deleted S3 bucket. The parser accepts `watch?v=`, `youtu.be/`, `/embed/`, `/shorts/` and `/live/` links. The frontend crops the 4:3 thumbnails to fill (`object-fit: cover`). |
| B15 | Embed links are stored as plain `https://www.youtube.com/watch?v=<id>`. Migration 9 rewrote the 55 existing rows, the seeder now uses clean links, and the model normalizes and validates new ones (non-YouTube links are rejected). |
| — | For a removed video, YouTube serves a 120x90 grey image with a 404, which browsers display without firing `onError`. Thumbnails now check for that on load (and on error) and show `frontend/public/thumbnail-unavailable.svg` instead. The browser console still logs those 3 network 404s. |

Your existing data was kept: migration 9 updates the rows in place, so `db:reset` isn't needed (all 640 dev reviews are still there). Also checked: the full seed runs on an empty database (55 videos, 20 users, reviews) and undoes cleanly, and migration 9's down/up round-trip is tested.

**Checked in the browser:** all 95 thumbnails on the home page load. 52 distinct videos show their YouTube thumbnail; the 3 removed ones show the fallback.

## Fixed in Phase 3: backend performance (2026-12-10)

| ID | Change |
|----|--------|
| O1 | `GET /api/home` returns each video with `reviewCount` and `positiveCount` (one `COUNT`/`SUM … GROUP BY` query) instead of every review row, and drops `createdAt`/`updatedAt`. |
| O2 | `GET/POST/DELETE` review routes get every author's review total with one grouped query, so a request is always 2 queries instead of 1 + one per review. |
| O3 | Migration `8-add-review-and-video-indexes.js`: `Reviews (videoId, createdAt)`, `Reviews (userId)`, `Videos (genreId)`. |
| B8 | The home header score and the Trending row now update when a review is added, edited or deleted. The review thunks recompute the video's totals from each response (`DELETE` now also returns `videoId`). Score labels come from one shared `frontend/src/utils/reviewScore.js` instead of two copies, which also handles 0 reviews explicitly instead of relying on `NaN`. |

Measured on the seeded development database (55 videos, 640 reviews), warm, on localhost:

| Request | Before | After |
|---------|--------|-------|
| `GET /api/home` | 159,124 bytes, ~27–58 ms | 33,911 bytes (−79%), ~6 ms |
| `GET /api/reviews/video/1` (12 reviews) | 13 queries, ~10 ms | 2 queries, ~5 ms |

Checked in the browser: posting a review on the featured video changed the header from "(12 Reviews)" to "(13 Reviews)" without a reload, and deleting it changed it back. No console errors after a fresh page load. Migration 8 was applied to the development database.

## Fixed in Phase 2: backend security and validation (2026-12-10)

| ID | Change |
|----|--------|
| S1 | Removed the `POST /api/test` and `GET /api/restore-user` debug routes. |
| S2 | Rate limits (`express-rate-limit`, in memory): 10 **failed** logins per IP per 15 minutes (successful logins, including Demo, don't count) and 10 sign-ups per IP per hour. Override with `LOGIN_RATE_LIMIT` / `SIGNUP_RATE_LIMIT`. Over the limit returns `429` with a message. In production `trust proxy` is set so the client IP comes from `X-Forwarded-For`. |
| S3 | Usernames and emails are unique ignoring case (migration `7-unique-user-names.js`, plus friendly checks in sign-up and profile edit). Emails are stored lowercased. Login matches username or email ignoring case and spaces. The user seeder now generates unique, valid usernames. |
| S4 | Reviews are validated: `recommend` true/false, `score` 0 or 1, text 1–2000 characters (trimmed), ids must be positive integers (`400`), and the video must exist (`404`). |
| S5 | In production, 5xx responses return a generic message with no stack. Only 5xx errors are logged. |
| S6 | The demo account (`demo@demo.com`) can still log in, post reviews and change its picture, but the server rejects username changes, and the Profile modal shows the username as read-only with an explanation. There is no password-change route; `User#isDemo()` is there for one if it's added. |
| S8 | JWTs hold only the user id and are signed and verified with HS256 only. `JWT_EXPIRES_IN` defaults to one week. |
| S9 | `XSRF-TOKEN`, `_csrf` and `token` cookies are `SameSite=Lax`, and `Secure` in production. |
| S10 | Password hashing and checking are async. Unknown-user logins still run a hash comparison, so response time doesn't reveal whether an account exists. New passwords must be 8–72 bytes (existing passwords keep working). |
| S12 | `morgan` uses `combined` logs in production and is off in tests. |
| B6 | Sequelize validation errors return `400` and unique violations `409`, instead of `500`. The SignUp modal shows the server's messages directly. |
| B7 | One set of username rules everywhere (`utils/accountRules.js`): 4–30 characters, no `@`. |
| B18 | `bin/www` exits with an error if `JWT_SECRET` is missing or the database can't be reached. |
| B19 | Login with missing fields no longer returns the extra `"Invalid value"` message. |
| O5 | Sign-up no longer returns the full video list (the frontend never used it). |
| — | Removed `express-async-handler`; Express 5 passes rejected promises to the error handler itself. |

**Checked in the browser** (dev servers, demo account): Demo login, the read-only username in the Profile modal, a rejected demo rename, an allowed demo picture change, posting and deleting a review, a `409` for a duplicate email typed in a different case, and a `400` for an invalid review score. Migration 7 was applied to the development database without conflicts.

## Fixed after the baseline: authorization

Write routes now act only as the logged-in user. Any `userId` or `id` sent in the request body is ignored.

| Route | Before | Now |
|-------|--------|-----|
| `POST /api/reviews/video/:videoId` | Saved the review under the `userId` from the body | Requires login. The author is `req.user`. |
| `POST /api/reviews/:reviewId` (edit) | Compared the body's `userId` with the owner; on a mismatch the request hung with no response; a missing review caused a 500 error | Requires login. Returns `403` if the review isn't yours and `404` if it doesn't exist. |
| `DELETE /api/reviews/:reviewId` | Same as edit | Same as edit |
| `POST /api/session/edit` | Edited whichever user `id` the body named; had no login check | Requires login and edits `req.user`. Rejects profile picture IDs that don't exist. The response keeps the user's email, which used to be dropped from the session. |

Unauthenticated calls return `401`. I checked this with curl using two seeded accounts (anonymous, user A acting on user B's data, and each user on their own data), and checked posting, deleting and profile changes in the browser.

## Fixed after the baseline: CSRF race on first visit

**Symptom:** on a fresh browser session, the Demo button (or any first POST) sometimes failed with `403 Invalid or missing CSRF token`. A reload usually fixed it.

**Cause:** `backend/utils/csrf.js` created a new `_csrf` secret cookie on every request that arrived without one. On first load the app sends `/api/csrf/restore` and `/api/session` at the same time, so each response set a different secret. If the `/api/session` response arrived last, the browser kept that secret while `XSRF-TOKEN` had been derived from the other one, and every later POST failed.

**Fix:** the secret is now created only when a token is actually issued (`req.csrfToken()`, which `/api/csrf/restore` and, in production, the `index.html` routes call). Requests without a valid secret and token are still rejected with `403`.

**Testing:** a curl simulation of the first visit (parallel page-load requests, cookies applied last-write-wins, then the Demo login) failed 6 of 12 times with the old code and passed 20 of 20 with the fix. In the browser, Demo login works from a fresh cookie jar and after logging out.

## Fixed during the upgrade (for reference)

- `backend/routes/api/session.js` used implicit globals (`user`, `oldUser`) that were shared across concurrent requests, and passed an invalid `where: id` clause.
- `backend/utils/validation.js` called `next()` twice after a validation error.
- The JWT was logged to the console on every login.
- helmet's default `Referrer-Policy: no-referrer` would stop the YouTube embeds from playing when Express serves the app. The policy is now `strict-origin-when-cross-origin`.
- The scripts in the root `package.json` were broken. They now cover install, dev, db, lint, build and start.
- An empty `readme.md` was tracked alongside `README.md`. On Windows and macOS, which treat them as one file, every README edit showed up as a change to both. The lowercase copy has been removed from git.

## Fixed: A15 (reflow, WCAG 1.4.10)

- All 13 fixed `min-width` rules are gone, and `100vw` widths are now `100%`, so the page never scrolls sideways (checked at 320, 768 and 1440 px).
- Carousels show 5, 4, 3, 2 or 1 thumbnails per page depending on width (`hooks/useThumbsPerPage.js`, tested). Thumbnails keep their 232×180 shape.
- Below 900 px the featured video, video dialog, review cards and profile dialog stack in one column. The header shrinks, and the account and About menus now sit next to their buttons so they stay on screen.
- Splash, login and sign-up forms fit at 320 px. Text inputs use `box-sizing: border-box`, which also stops them spilling past the dialog edge on desktop.
- Desktop (1440 px) looks the same as before; content is about 10 px narrower because it no longer runs under the vertical scrollbar.
