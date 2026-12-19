// Rate limits for the login and sign-up routes, to slow down password
// guessing and mass account creation. Counts are kept in memory per server
// process, which is enough for a single instance.
const { rateLimit, MINUTE, HOUR } = require("express-rate-limit");
const { rateLimits } = require("../config");
const { httpError } = require("./errors");

const tooMany = (what) => (_req, _res, next, options) => {
  const minutes = Math.ceil(options.windowMs / MINUTE);
  next(httpError(429, "Too many requests", [`Too many ${what}. Please try again in ${minutes} minutes.`]));
};

const createLoginLimiter = ({ max, windowMs = 15 * MINUTE }) =>
  rateLimit({
    windowMs,
    limit: max,
    // Only failed logins count, so the Demo button and normal users aren't
    // locked out by their own successful logins.
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: tooMany("failed login attempts"),
  });

const createSignupLimiter = ({ max, windowMs = HOUR }) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: tooMany("sign-up attempts"),
  });

module.exports = {
  createLoginLimiter,
  createSignupLimiter,
  loginLimiter: createLoginLimiter({ max: rateLimits.login }),
  signupLimiter: createSignupLimiter({ max: rateLimits.signup }),
};
