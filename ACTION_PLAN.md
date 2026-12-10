# NetSteam audit and action plan

Audit date: **2026-12-09**, on branch `modernize-stack` (commit `0ef8ed1`). This builds on [BASELINE.md](BASELINE.md); items already listed there are referenced rather than repeated in full.

Severity: **P0** = broken or exploitable now, **P1** = real defect or significant risk, **P2** = quality, performance or cleanup.

---

## 1. Bugs and functional errors

| # | Sev | Where | Problem |
|---|-----|-------|---------|
| B1 | P0 | `db/seeders/4-videoSeeder.js` | All 55 `imageURL`s point to the dead S3 bucket. Every carousel, search result and detail image is broken, so the main browsing UI shows only alt text ("slide1"). **Decision:** derive thumbnails from the video's `embedURL` (YouTube id → `https://i.ytimg.com/vi/<id>/hqdefault.jpg`), so no image needs to be stored. |
| B2 | P1 | `FocusModal/index.jsx:225` | `pictures[rev.User.profilePictureId].imageLink` throws if `/api/users/profile` hasn't returned yet (both load in parallel on `/home`). The review already includes `User.ProfilePicture`; use that. |
| B3 | P1 | `FocusModal/index.jsx:220` | Review list items have no `key` (React warning on every open). |
| B4 | P1 | `DropDown/index.jsx:29` | `devHover` reads `.userNameShell` after logout unmounts it → `TypeError`. Root cause: menus are driven by `document.querySelector` + `classList` instead of React state (Navigation, DropDown, DeveloperButton, CommentForm, Profile, SearchModal, FocusModal). |
| B5 | P1 | `CommentForm/index.jsx:45-53` | `document.querySelector(".addUp")` always hits the *first* comment form in the modal (FocusModal renders one hidden edit form per review), so the thumbs toggle styles the wrong form. All edit forms also share one `recommend/score/commentText` state. |
| B6 | P1 | `app.js:58-65` | Sequelize `ValidationError`s (duplicate email, username > 30 chars) get no `status`, so they return **500**. The SignUp modal then compares an array with `==` to a string (`SignUpModal:49`) to detect duplicates. |
| B7 | P1 | `routes/api/users.js`, `session.js:73`, `models/user.js:13` | Username rules disagree: signup ≥ 4, profile edit ≥ 5, model 3–30. Usernames are not unique (see S3). |
| B8 | P1 | `HomeFocus/index.jsx` | Header score and "Trending" (≥ 10 reviews) are computed from the `/home` snapshot and never update after a review is added/edited/deleted, contrary to the README's "update live" claim. |
| B9 | P1 | `FocusModal/index.jsx:48-62` | Hand-rolled `getDate` shows UTC, never marks noon as pm (`"12" === 12` is false), and shows midnight as `00:xx am`. Replace with `Intl.DateTimeFormat`. |
| B10 | P1 | `store/session.js`, `Profile`, `Navigation`, `LoginModal`, `SignUpModal`, `store/videos.js` | Unhandled promise rejections: demo login, profile edit (`res` is undefined on 401/403 → crash at `res.errors`), `getAllVideos` (uses raw `fetch`, no status check). Users see nothing when a call fails. |
| B11 | P2 | `FocusModal/index.jsx:96` | `setCommentText()` sets `undefined` → controlled/uncontrolled textarea warning. |
| B12 | P2 | `store/reviews.js:61` | `deleteComment` uses a relative URL (`api/reviews/…`); works only because the page is at `/home`. `postComment` returns `res.data.review`, which doesn't exist. |
| B13 | P2 | `SearchModal/index.jsx:51` | `isOpen={searchTerm}` passes a string; Profile and Search modals both have `contentLabel="Signup"`. |
| B14 | P2 | `Profile/index.jsx:102` | Selected picture is found with `i === pictureId - 1`, assuming ids are contiguous from 1. |
| B15 | P2 | `4-videoSeeder.js` | `embedURL`s are malformed (`…&ab_channel=IGN?rel=0&modestbranding=1`, a second `?`). |
| B16 | P2 | `SignUpModal/index.jsx:27` | Demo login isn't awaited, so the modal closes before login completes and errors are lost. |
| B17 | P2 | `Navigation/index.jsx:105` | `<NavLink><button>`: interactive element nested in a link (invalid HTML, double tab stop). |
| B18 | P2 | `bin/www` | On DB connection failure the process logs and keeps running without listening; it should exit non-zero. No check that `JWT_SECRET` is set (signing throws on first login). |
| B19 | P2 | `routes/api/session.js:16-19` | Found by the Phase 1 tests: logging in with an empty credential returns an extra generic `"Invalid value"` error (the `exists()` check has no `withMessage`), which the Login modal shows to the user. |
| B20 | P2 | `4-videoSeeder.js` | Found in Phase 4: 3 trailers were removed from YouTube (Age of Empires: Definitive Edition, Battlefield 4, Borderlands 3). They now show a "Trailer unavailable" thumbnail but can't play. Needs replacement links (a content choice), via a seeder change plus a data migration. |

---

## 2. Security

| # | Sev | Where | Problem / fix |
|---|-----|-------|---------------|
| S1 | P0 | `routes/api/index.js:24-32` | Debug routes `POST /api/test` and `GET /api/restore-user` are live. Remove. |
| S2 | P1 | `session.js`, `users.js` | No rate limiting on login/signup → credential stuffing and brute force. Add `express-rate-limit` on `/api/session` and `/api/users`. |
| S3 | P1 | `models/user.js:72-81`, migration 2 | Usernames aren't unique and login matches `username OR email` with `findOne`, so two accounts with the same username make login ambiguous (and enable impersonation in review lists). Emails are case-sensitive (`Demo@demo.com` ≠ `demo@demo.com`). Add a unique (case-insensitive) index on `username` and `lower(email)`; normalize email on signup/login. |
| S4 | P1 | `routes/api/reviews.js:63-94` | No server-side validation on reviews: `score` can be any integer, `recommend` any type, `body` any length, `videoId` nonexistent (→ FK error → 500). Add express-validator rules (score ∈ {0,1}, boolean, 1–2000 chars, video exists). |
| S5 | P1 | `app.js:68-77` | Error formatter returns raw `err.message` for 500s even in production (can leak DB/SQL details) and logs every 404 with a stack. Return a generic message for 5xx in production; log only 5xx. |
| S6 | P1 | demo account | Anyone can log in as the demo user and rename it, defacing the shared demo. **Decision:** anyone may still log in as the demo user, but the server must reject changes to the demo user's username and password (any future password-change route included). Other actions (reviews, profile picture) stay allowed. |
| S7 | P2 | `app.js:30` | CSP is disabled. Enable helmet's CSP with an allowlist for `youtube.com`, `i.ytimg.com`, and the Font Awesome CDN (or self-host icons, see O9). |
| S8 | P2 | `utils/auth.js:33` | `jwt.verify` has no `algorithms: ["HS256"]` pin; add it. JWT payload stores email/username that go stale after an edit (harmless today because `restoreUser` reloads from DB; store only `id`). |
| S9 | P2 | `routes/index.js:13,30` | `XSRF-TOKEN` cookie is set without `secure`/`sameSite` in production. |
| S10 | P2 | `models/user.js:65,88` | `bcrypt.hashSync`/`compareSync` block the event loop on every login/signup. Use async versions. Password minimum is 6 with no maximum (bcrypt ignores bytes past 72). Raise min to 8, cap at 72 bytes. |
| S11 | P2 | `config/database.js:24` | `rejectUnauthorized: false` for production SSL (already in BASELINE). |
| S12 | P2 | `app.js:16` | `morgan("dev")` in production; use `combined`/`tiny` and skip in tests. |

`npm audit` is clean in both packages (BASELINE §1). CSRF and the review/profile authorization were fixed in the last commit and look correct.

---

## 3. Performance and optimization

| # | Sev | Where | Change |
|---|-----|-------|--------|
| O1 | P1 | `routes/api/home.js` | `/home` returns every review row for every video (~600 rows with bodies) just so the client can average scores and count them. Return `reviewCount` and `positiveCount` per video via one aggregate query (`COUNT`, `SUM(score)` + `GROUP BY`). Fixes B8 too if the client updates the counts after review CRUD. |
| O2 | P1 | `routes/api/reviews.js:18` | N+1: one `COUNT` per review for author totals. Replace with one `GROUP BY userId` query over the authors on the page. |
| O3 | P1 | migrations | No indexes on `Reviews.videoId`, `Reviews.userId`, `Videos.genreId` (Postgres doesn't index FKs automatically). Add a migration. |
| O4 | P1 | `FocusModal` | Renders a hidden `CommentModal` for every review. Render a single edit form only for the review being edited (also fixes B5). |
| O5 | P2 | `users.js:37-45` | Signup returns the full video list, which the frontend ignores. Remove. |
| O6 | P2 | `Home`, `HomeFocus`, `Carousel`, `SearchModal` | `Object.values(...).filter(...)` on every render and per genre; selectors return new arrays. Memoize with `useMemo` / memoized selectors; compute search results with `useMemo` instead of `useEffect` + `setState`. |
| O7 | P2 | `HomeFocus`, `FocusModal` | Two `ReactPlayer` instances mounted at once; lazy-load the modal (`React.lazy`) and import only the YouTube player. Also clears the 500 kB build warning. |
| O8 | P2 | images | Add `loading="lazy"`, `width`/`height` to thumbnails. `frontend/public/netsteam.png` (OG image) is 2 MB; compress to < 200 kB. `background-img`, `-img2`, `-img3`, `header.jpg` in `src/images` are unused (~1.2 MB in the repo). |
| O9 | P2 | `index.html:7` | Whole Font Awesome 5.5 (2018) CSS + fonts from a CDN for ~10 icons. Replace with inline SVG icons (also removes a third-party dependency for CSP). |
| O10 | P2 | `store/reviews.js:74` | Reviews reducer merges every video's reviews into one growing map. Key by `videoId` or replace on fetch. |
| O11 | P2 | `app.js` | Responses aren't compressed (`/api/home` is 34 kB uncompressed). Add `compression` middleware unless the host already compresses. |

---

## 4. Outdated and dead code to remove

- `express-async-handler`: Express 5 forwards rejected promises natively.
- `frontend/src/store/showMenu.js`: reducer is never read (`state.menu` unused). The duplicate-case lint error in BASELINE is moot once it's deleted.
- `frontend/src/store/userList.js` (empty), `UserList` model and migration (no FKs, never used). Decide: delete, or build a "watch list" feature.
- `User.getCurrentUserById`, `validateEdit` in `session.js`, unused imports (`Video`, `requireAuth`, `getAllVideos`, `useEffect`, `React` default imports, etc.; 17 `no-unused-vars` warnings).
- Commented-out blocks: `routes/api/index.js:7-22`, `store/profile.js`, `store/session.js`, `HomeFocus:46-49`, seeder boilerplate comments.
- `redux-logger` (deprecated dep, BASELINE §1). Optionally migrate `legacy_createStore` + hand-written reducers to Redux Toolkit (`configureStore`, `createSlice`), which removes ~150 lines of boilerplate.
- `frontend/public/manifest.json` (template leftover); fill in `site.webmanifest` `name`/`short_name`.
- `.DS_Store` (tracked; add to `.gitignore`), `heroku-postbuild` script if Heroku isn't coming back.

---

## 5. Accessibility (ADA / WCAG 2.1 AA)

| # | Sev | WCAG | Problem |
|---|-----|------|---------|
| A1 | P0 | 2.1.1 Keyboard | The only way to open a trailer is clicking an `<img>` (carousel, search results) or a `<div>` ("Show more"). None are focusable, so **keyboard and switch users can't reach any video**. Same for the search toggle (`div`), close icons (`<i>`), thumbs up/down (`div`), dropdown items (`div`), profile pictures (`img`), and modal footer links (`<p>`). 34 jsx-a11y errors. Convert to `<button>`/`<a>`. |
| A2 | P0 | 2.1.1, 1.4.13 | Profile and About menus open only on `mouseenter`; there's no click/keyboard/touch way to open them, so Profile and Log Out are unreachable without a mouse. Make them disclosure buttons with `aria-expanded`, Escape to close. |
| A3 | P1 | 2.4.7 Focus Visible | `outline: none` in 30+ rules (including `body`) removes every focus indicator. Remove and add a `:focus-visible` style. |
| A4 | P1 | 1.3.1, 3.3.2, 4.1.2 | Labels not tied to inputs (Login/SignUp `<label>` without `htmlFor`); Splash email, header search and review textarea have only placeholders or nothing; Profile "labels" are `<div>`s. Missing `autocomplete` (`email`, `username`, `current-password`, `new-password`) (1.3.5). |
| A5 | P1 | 1.1.1 | Missing `alt` on nav avatar, profile pickers, search results. Unhelpful alt: "slide1", "focus", "profilePicture", "Logo" (should say e.g. "NetSteam home", the game title, "Avatar 3"). Decorative Font Awesome icons need `aria-hidden="true"`. |
| A6 | P1 | 4.1.2 | Icon-only controls have no accessible name: search toggle, three close icons, carousel back/next (`ButtonBack`/`ButtonNext` contain only an icon). Add `aria-label`. |
| A7 | P1 | 2.4.3, 4.1.2 | Modals: wrong `contentLabel` ("Signup" on Profile and Search, "Focus"); `shouldFocusAfterRender={false}` (Profile, Search) leaves focus behind the overlay; `shouldReturnFocusAfterClose={false}` (Focus) drops focus to `<body>` on close. |
| A8 | P1 | 3.3.1, 4.1.3 | Form errors are `<p>`s inside a `<ul>` (invalid), not announced (`role="alert"`/`aria-live`), and not linked with `aria-describedby`/`aria-invalid`. "Results found" text in search isn't a live region. |
| A9 | P1 | 1.4.1, 4.1.2 | Recommend / not-recommend selection is shown only by color. Use a radio group or `aria-pressed` toggle buttons with visible text. |
| A10 | P2 | 1.3.1, 2.4.1, 2.4.6 | No landmarks (`<header>`, `<nav>`, `<main>`), no skip link, carousel/section titles are `<div>`s not headings, no page `<h1>` on Splash/Home. |
| A11 | P2 | 2.4.2 | Document title is always "NetSteam"; set per route/modal (e.g. "Valheim – NetSteam"). |
| A12 | P2 | 1.4.3 | Low-contrast text to verify with axe: `#556772` labels (`HomeFocus.css:126`), `#66c0f4` on `#2a475e` buttons, white-on-image Splash title. |
| A13 | P2 | 4.1.2 | Trailer iframes need a `title` (game name); edit/delete buttons need context ("Edit your review of Valheim"). |
| A14 | P2 | 2.3.3 / 2.2.2 | Modal slide-in and nav transitions ignore `prefers-reduced-motion`. |
| A15 | P2 | 1.4.10 | Verify reflow at 320 px / 400% zoom (fixed pixel sizes throughout). **Done 2026-12-10.** |

---

## 6. Testing suite (none exists today)

**Backend: Vitest (or `node:test`) + Supertest, against a real Postgres test database.**
- Add a `test` block to `config/database.js` (`netsteam_test`), a `NODE_ENV=test` setup that runs migrations + seeds once and truncates between suites. Export `app` without listening (already the case).
- Coverage targets: signup/login/logout/restore; CSRF (missing/invalid token → 403, first-visit race); review create/edit/delete authorization (401/403/404, body `userId` ignored); review validation (S4); profile edit rules; Sequelize errors → 400 (B6); `/home` aggregate shape (O1); rate limiting (S2).
- Add ESLint for the backend (`eslint-plugin-n`).

**Frontend: Vitest + React Testing Library + jsdom + MSW.**
- Unit tests for reducers/thunks (`session`, `reviews`, `videos`, `Modals`, `csrf.fetch` header logic and error throwing).
- Component tests: login/signup error display, demo login, search filtering, review create/edit/delete flow, profile edit.
- Accessibility assertions with `vitest-axe` on every component render (guards A1–A9 from regressing).

**End-to-end: Playwright + `@axe-core/playwright`.**
- Golden paths: demo login → browse → open trailer → post/edit/delete review → logout; signup with duplicate email; keyboard-only run of the same path (A1/A2).

**CI: GitHub Actions** with a Postgres service: `npm ci`, lint (both packages), unit/integration tests, `vite build`, `npm audit --audit-level=high`, Playwright smoke. Root `npm test` script that runs both packages.

---

## 7. Execution order

Each phase is one reviewable PR; update BASELINE.md numbers at the end of each.

1. **Test harness first** (Phase 1) — **done 2026-12-09**, see BASELINE.md §6. Backend Vitest + Supertest + test DB, frontend Vitest + RTL + MSW, root `npm test`, CI workflow. Write characterization tests for the current API contract so later refactors are safe.
2. **Security quick wins** (Phase 2) — **done 2026-12-10**, see BASELINE.md "Fixed in Phase 2" (O5 and the `express-async-handler` removal were done along the way): S1, S5, S4, S3 (+ migration), S2, S6, S8–S10, S12, B6, B7, B18, B19. Each lands with tests (flip the matching `it.fails` tests to `it`).
3. **Backend performance** (Phase 3) — **done 2026-12-10**, see BASELINE.md "Fixed in Phase 3": O1, O2, O3; update the frontend to consume aggregated scores (fixes B8).
4. **Data fixes** (Phase 4) — **done 2026-12-10**, see BASELINE.md "Fixed in Phase 4": B1 thumbnails, B15 embed URLs (done with an in-place migration, so no `db:reset`). Follow-up: B20.
5. **Frontend correctness + dead code** (Phase 5) — **done 2026-12-10**, see BASELINE.md "Fixed in Phase 5". Frontend lint is down to 38 problems, all jsx-a11y (handed to Phase 6). Open: UserList (keep or delete) and B20. Original scope: replace DOM manipulation with React state (B4, B5, O4), B2, B3, B9–B14, B16, B17, O6, O10; delete dead code from §4; drive ESLint warnings/errors outside jsx-a11y to 0.
6. **Accessibility** (Phase 6) — **done 2026-12-10**, see BASELINE.md "Fixed in Phase 6" and "Fixed: A15". jsx-a11y is at 0 and enforced in CI; axe runs in the component tests. Open: Playwright tests and an NVDA pass. Original scope: A1–A9 first (P0/P1), then A10–A15; jsx-a11y to 0 errors; axe checks in component and Playwright tests; manual keyboard + screen reader (NVDA) pass.
7. **Frontend performance + hardening** (Phase 7) — **done 2026-12-10**, see BASELINE.md "Fixed in Phase 7". Original scope: O7, O8, O9, O11, then enable CSP (S7) once third-party assets are reduced.
8. **Optional**: Redux Toolkit migration; decide the fate of `UserList` (delete or build a watch list).
