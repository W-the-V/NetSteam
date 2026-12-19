# End-to-end tests

Playwright tests that drive NetSteam in a real browser against a running server:
the production build, the real API and a seeded PostgreSQL database.

| File | Covers |
|------|--------|
| `tests/smoke.spec.js` | `@smoke`: splash page with no console errors or CSP violations, `/api/home`, security and cache headers, `/home` redirect when logged out, demo login, browsing and logout. **Read-only**, so it also runs against production after every deploy, on desktop and mobile viewports. |
| `tests/auth.spec.js` | Sign up from the splash page, log out, log back in; session survives a reload; wrong password; mismatched passwords; duplicate username |
| `tests/search.spec.js` | Search by title (case-insensitive) and genre, zero results, Escape closes results, a result opens the video |
| `tests/reviews.spec.js` | Write, edit (recommendation and text) and delete a review, persisted across a reload; no edit/delete on other users' reviews; page title after closing the dialog |

Tests that write data sign up their own user (`helpers.js`), so they can run in parallel
and never touch the demo account's reviews.

## Where they run

- **CI (`ci.yml`, job `e2e`):** on every pull request and push. The job builds the production
  Docker image, boots it against a fresh Postgres (which migrates and seeds it), and runs
  everything. The HTML report, plus traces, screenshots and video of failures, is uploaded
  as the `playwright-report` artifact.
- **After deploy (`azure-deploy.yml`):** the `@smoke` tests run against the live site. If
  they fail, the workflow rolls the Container App back to the previous image.

## Run locally

Start the production image against a local Postgres (see the main README for Postgres).
Raise the sign-up rate limit, because the tests create many accounts:

```powershell
docker build -t netsteam .
```
```powershell
docker run --rm -p 8080:8080 -e DATABASE_URL=postgres://netsteam_app:password@host.docker.internal:5432/netsteam_e2e -e DB_SSL=false -e CSP_UPGRADE_INSECURE=false -e JWT_SECRET=local -e SIGNUP_RATE_LIMIT=1000 -e LOGIN_RATE_LIMIT=1000 netsteam
```

Create the `netsteam_e2e` database first. Then, in another terminal:

```powershell
npm ci --prefix e2e
```
```powershell
npx --prefix e2e playwright install chromium
```
```powershell
npm run test:e2e
```

Useful variants, run from `e2e/`: `npx playwright test --ui` (interactive), `npm run test:smoke`
(read-only subset), and `E2E_BASE_URL=https://… npm run test:smoke` (against any deployed site).
`npm run report` opens the last HTML report.
