// CSRF protection (replacement for the deprecated `csurf` package, cookie mode).
//
// A per-browser secret is kept in an httpOnly `_csrf` cookie. `req.csrfToken()`
// derives a token from that secret; the frontend reads it from the
// `XSRF-TOKEN` cookie and echoes it back in the `XSRF-Token` header on every
// non-GET request (see frontend/src/store/csrf.js).
const Tokens = require("csrf");

const tokens = new Tokens();
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const SECRET_COOKIE = "_csrf";

const csrfProtection = ({ isProduction }) => {
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
  };

  return (req, res, next) => {
    let secret = req.cookies[SECRET_COOKIE];

    // The secret is only created when a token is actually issued. Creating it
    // on every cookie-less request lets parallel requests on first page load
    // (e.g. /api/csrf/restore and /api/session) each set a different secret;
    // whichever Set-Cookie lands last wins, the XSRF-TOKEN no longer matches,
    // and the next POST fails with 403.
    req.csrfToken = () => {
      if (!secret) {
        secret = tokens.secretSync();
        res.cookie(SECRET_COOKIE, secret, cookieOptions);
      }
      return tokens.create(secret);
    };

    // Sets the XSRF-TOKEN cookie the frontend reads (so it can't be httpOnly).
    res.setXsrfCookie = () => {
      res.cookie("XSRF-TOKEN", req.csrfToken(), {
        secure: isProduction,
        sameSite: "lax",
      });
    };

    if (SAFE_METHODS.has(req.method)) return next();

    const token =
      req.get("xsrf-token") ||
      req.get("x-xsrf-token") ||
      req.get("csrf-token") ||
      req.get("x-csrf-token");

    if (!secret || !token || !tokens.verify(secret, token)) {
      const err = new Error("invalid csrf token");
      err.status = 403;
      err.title = "Forbidden";
      err.errors = ["Invalid or missing CSRF token."];
      return next(err);
    }

    return next();
  };
};

module.exports = { csrfProtection };
