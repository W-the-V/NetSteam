const fs = require("fs");
const path = require("path");

// Load backend/.env into process.env when present (local development).
// In production the variables are expected to be set by the host.
// Uses Node's built-in loader (Node 21.7+), so no dotenv dependency is needed.
// Variables already set in the environment take precedence over the file.
const envFile = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

module.exports = {
  environment: process.env.NODE_ENV || "development",
  port: process.env.PORT || 5000,
  db: {
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    host: process.env.DB_HOST,
  },
  jwtConfig: {
    secret: process.env.JWT_SECRET,
    // Seconds. Defaults to one week.
    expiresIn: parseInt(process.env.JWT_EXPIRES_IN, 10) || 604800,
  },
  // Requests allowed per IP: failed logins per 15 minutes, sign-ups per hour.
  rateLimits: {
    login: parseInt(process.env.LOGIN_RATE_LIMIT, 10) || 10,
    signup: parseInt(process.env.SIGNUP_RATE_LIMIT, 10) || 10,
  },
};
