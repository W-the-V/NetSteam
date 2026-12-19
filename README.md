<p align="center">
  <img src="frontend/src/images/logotext.png" alt="Logo" width="200" height="40">
</p>

# NetSteam

NetSteam combines the ideas of Netflix and Steam: a site for sharing and reviewing video game trailers.

**Stack:**
- **Frontend:** React 19, Redux 5, React Router 8, built with Vite 8
- **Backend:** Express 5, Sequelize 6, PostgreSQL
- **Runtime:** Node.js 24+

> The original Heroku deployment (`netsteam.herokuapp.com`) no longer exists. The steps below run the app locally. To host it on Azure (GitHub Actions deploys every push to `main`), see [infra/README.md](infra/README.md).
>
> For the current list of known warnings, lint results and open issues, see [BASELINE.md](BASELINE.md).

---

## Running locally

You need two terminals: one for the backend (port **5000**) and one for the frontend (port **3000**). In development, the Vite dev server forwards `/api` and `/images` requests to the backend. The proxy is configured in `frontend/vite.config.js`.

### 1. Prerequisites

| Tool | Version | Why |
|------|---------|-----|
| **Node.js** | **24 or newer** (tested with 24.24.0) | Several dependencies require it (for example pure-react-carousel 3 needs Node ≥ 24, and helmet 9 and react-router 8 need Node ≥ 22). The backend also uses Node's built-in `.env` loader and `--watch` mode. |
| **npm** | 11 or newer (ships with Node 24) | |
| **PostgreSQL** | 12 or newer (tested with 16) | Database. The easiest option is Docker (step 2). A native install also works. |
| **Docker Desktop** | any recent version | Only needed if you run Postgres in Docker. |

Check your versions with `node -v` and `npm -v`.

> **Old global npm:** if `npm -v` shows an old version (such as 7.x) after you install Node 24, an old npm installed globally in `%APPDATA%\npm` is taking precedence. Run `npm install -g npm@11` to replace it.

### 2. Start PostgreSQL

**Option A: Docker (recommended).** Start Docker Desktop first, then run:

```powershell
docker run --name netsteam-db -e POSTGRES_USER=netsteam_app -e POSTGRES_PASSWORD=password -e POSTGRES_DB=netsteam_dev -p 5432:5432 -d postgres:16
```

Later, start and stop it with `docker start netsteam-db` and `docker stop netsteam-db`.

**Option B: native PostgreSQL.** Create a login user and a database that match the `.env` values in step 4:

```sql
CREATE USER netsteam_app WITH PASSWORD 'password' CREATEDB;
CREATE DATABASE netsteam_dev WITH OWNER netsteam_app;
```

### 3. Install dependencies

From the repository root. This one command installs the backend and frontend dependencies as well:

```powershell
npm install
```

### 4. Create `backend/.env`

Create a file named `.env` in the `backend/` folder. It is git-ignored. Add these contents:

```env
PORT=5000
DB_USERNAME=netsteam_app
DB_PASSWORD=password
DB_DATABASE=netsteam_dev
DB_HOST=127.0.0.1
JWT_SECRET=replace_with_a_long_random_string
JWT_EXPIRES_IN=604800
```

Notes:
- The backend loads this file itself, with Node's `process.loadEnvFile` in `backend/config/index.js`. The server and the Sequelize CLI both pick it up, so no `dotenv` wrapper is needed.
- Use `DB_HOST=127.0.0.1`, not `localhost`. Node resolves `localhost` to IPv6 `::1` first, which can cause `ECONNREFUSED ::1:5432`.
- `JWT_SECRET` can be any string. You can generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- No AWS credentials are needed.
- Optional: `LOGIN_RATE_LIMIT` (failed logins per IP per 15 minutes, default 10) and `SIGNUP_RATE_LIMIT` (sign-ups per IP per hour, default 10).
- Optional: `CSP_UPGRADE_INSECURE=false` turns off the Content Security Policy's `upgrade-insecure-requests` in production, for running the production build over plain http (for example on localhost).

### 5. Create and seed the database

From the repository root:

```powershell
npm run db:migrate
```

```powershell
npm run db:seed
```

The seed data includes a demo user (**demo@demo.com** / **password**), 19 random users, genres, 55 game trailers and reviews.

After pulling changes that add migrations, run `npm run db:migrate` again.

To drop all data and re-create it, which is also needed after pulling changes to the seed files:

```powershell
npm run db:reset
```

### 6. Start the backend (terminal 1)

From the repository root:

```powershell
npm run dev:backend
```

You should see:

```
Database connection success! Sequelize is ready to use...
Listening on port 5000...
```

The backend restarts automatically when a file changes (`node --watch`).

### 7. Start the frontend (terminal 2)

From the repository root:

```powershell
npm run dev:frontend
```

Open http://localhost:3000 and click **Demo** in the header, or sign up.

---

## Other commands

Run these from the repository root.

| Command | What it does |
|---------|--------------|
| `npm test` | Runs the backend and frontend test suites (`npm run test:backend` / `npm run test:frontend` for one). The backend tests need Postgres running; they use a separate `netsteam_test` database that they create and reset themselves. See [BASELINE.md](BASELINE.md) §6. |
| `npm run test:coverage` | Runs both unit suites with coverage. Fails if coverage drops below the minimums in `backend/vitest.config.mjs` and `frontend/vite.config.js`. HTML reports go to `backend/coverage` and `frontend/coverage`. |
| `npm run test:e2e` | Runs the Playwright end-to-end tests in [`e2e/`](e2e/README.md) against a running server (default `http://localhost:8080`, set `E2E_BASE_URL` to change it). |
| `npm run lint` | Runs ESLint on the frontend. The existing code has known issues; see [BASELINE.md](BASELINE.md). |
| `npm run build` | Builds the frontend for production into `frontend/dist`. |
| `npm start` | Starts the backend without file watching. With `NODE_ENV=production`, it also serves `frontend/dist`. |
| `npm run db:reset` | Undoes all seeds and migrations, then re-runs them. |
| `npm audit --prefix backend` / `npm audit --prefix frontend` | Checks dependencies for security advisories. Both currently report 0 vulnerabilities. |

---

## Profile pictures

Profile pictures are served by the backend from `backend/images/profilePictures/` at `/images/profilePictures/<n>.jpg`. The `ProfilePictures` table stores those relative paths.

To add more pictures:
1. Add images named `6.jpg`, `7.jpg`, and so on (numbered consecutively) to that folder.
2. Update `PROFILE_PICTURE_COUNT` in `backend/db/seeders/1-profilePictureSeeder.js`.
3. Run `npm run db:reset`.

---

## Troubleshooting

| Symptom | Cause / fix |
|---------|-------------|
| `npm install` reports `EBADENGINE`, or the frontend fails to start | Your Node version is too old. Install Node 24 or newer. |
| `npm -v` still shows 7.x after installing Node 24 | An old global npm is taking precedence. Run `npm install -g npm@11`. |
| `Port 3000 is in use` (Vite exits) | Another dev server is running. Stop it. The port is fixed (`strictPort`) so the proxy setup stays predictable. |
| Backend `EADDRINUSE: address already in use :::5000` | Another backend process is still running. Stop it, or set a different `PORT` in `.env` and update the `backend` target in `frontend/vite.config.js` to match. |
| `ECONNREFUSED ::1:5432` or `127.0.0.1:5432` | Postgres isn't running, or `DB_HOST` is `localhost`. Run `docker start netsteam-db` and set `DB_HOST=127.0.0.1`. |
| `ERR_INVALID_ARG_TYPE` from `pg/lib/connection.js` during migrate | `backend/.env` is missing or has no `DB_PASSWORD`. Check that the file exists in `backend/`. |
| `docker: ... dockerDesktopLinuxEngine ... cannot find the file` | Docker Desktop isn't running. Start it and wait until `docker info` succeeds. |
| Profile pictures are broken after pulling these changes | Your database still has the old S3 links. Run `npm run db:reset`. |
| Video thumbnails are broken, or the API errors with `column "imageURL" does not exist` | Your database is missing a migration. Run `npm run db:migrate`. |
| API calls return `403 invalid csrf token` | The `XSRF-TOKEN` cookie is missing or stale. Reload the page; in development the app fetches `/api/csrf/restore` on load. |
| Frontend loads but API calls fail with a proxy error | The backend isn't running on port 5000. |

---

## Features

- User authentication (sign up, log in, demo login)
- Dynamic search by title or genre. Every genre button opens search with that genre, wherever it is clicked from.
- Videos sorted by genre
- Review scores for all videos update live
- "Trending" list that updates the header on hover
- All videos are playable
- Create, read, update and delete reviews, with a live review count and profile pictures next to reviews (no refresh needed)
- Profile picture and username changes update live

![Database schema](images/soloSchema.png)
