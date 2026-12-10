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
| npm deprecation warnings on clean install | **2** (transitive, no fix available) |
| ESLint (`npm run lint`) | **76 problems: 51 errors, 25 warnings** in 14 files |
| `vite build` | Succeeds. **1 warning** (chunk size) |
| Backend startup / runtime log | **No warnings** |
| Browser console (normal use) | **2 errors**, both pre-existing bugs |
| Automated tests | **None exist**, in either package |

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

### Deprecation warnings on install: 2

| Package | Pulled in by | Notes |
|---------|-------------|-------|
| `dottie@2.0.7` (backend) | `sequelize@6` | No Sequelize 6 release drops it. Sequelize 7 is still alpha. |
| `deep-diff@0.3.8` (frontend) | `redux-logger@3.0.6` | `redux-logger` hasn't been maintained since 2017. You can remove it (dev-only action logging in `frontend/src/store/index.js`) and use the Redux DevTools browser extension instead. |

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
| `@testing-library/*` | removed | No tests used them. |

---

## 2. Frontend lint: 76 problems (51 errors, 25 warnings)

All of these are in code that existed before the upgrade. CRA showed most of them as "Compiled with warnings".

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

The backend has no linter configured.

---

## 3. Build: 1 warning

`vite build` warns: `Some chunks are larger than 500 kB after minification`.

react-player 3 bundles separate players for HLS, DASH and other formats (`hls-*.js` at about 580 kB, `dash.all.min-*.js` at about 820 kB). These are loaded on demand and never for YouTube links, so the app's initial download isn't affected. To clear the warning, raise `build.chunkSizeWarningLimit` or load only the YouTube player.

---

## 4. Runtime errors in the browser console: 2

Both are pre-existing bugs that still show up on the upgraded stack:

1. **`Each child in a list should have a unique "key" prop` (FocusModal)** appears whenever a trailer's detail modal opens. Lint reports the same problem (`FocusModal:220`).
2. **`TypeError: Cannot read properties of null (reading 'classList')` in `DropDown/index.jsx` `devHover`** is thrown on logout. The component reads DOM elements with `document.querySelector`, and `.userNameShell` has already unmounted when `onMouseLeave` fires. Navigation, Profile and the modals use the same pattern of manipulating the DOM directly instead of using React state.

---

## 5. Functional and security issues found during review

These don't produce warnings, but they belong in the baseline:

### Security
- **Debug routes are still mounted:** `POST /api/test` (echoes the request body) and `GET /api/restore-user`, in `routes/api/index.js`.
- **Production database settings are hard-coded:** `config/database.js` uses `rejectUnauthorized: false` for SSL. This is acceptable for Heroku-style hosts but should be revisited.

### Data and assets
- **Video thumbnails are broken.** All 55 `imageURL` values in `db/seeders/4-videoSeeder.js` point to the defunct `netsteambucket` S3 bucket, which returns 404. Trailers still play because they are YouTube embeds. (Profile pictures now come from `backend/images/profilePictures/`.)

### Code quality
- The review routes run one `COUNT` query per review to get each author's review total (N+1). The code is now shared in `getReviewObj` in `routes/api/reviews.js`, but it still runs one query per review.
- Usernames aren't checked for uniqueness when a user signs up or edits their profile.
- When an API call fails with a 4xx status, the frontend's `fetch` wrapper (`store/csrf.js`) throws, and most callers don't catch the error. The UI shows nothing and the console shows an unhandled promise rejection.
- The error handler logs a full stack trace for every 404.
- `frontend/public/manifest.json` is a leftover "Authenticate Me" template file and is no longer referenced (`site.webmanifest` is used).

### Repository
- `.DS_Store` is committed.
- No automated tests and no CI.
- Production mode (`NODE_ENV=production`) was checked for routing and static file serving, but not against a real SSL Postgres database.

---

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
