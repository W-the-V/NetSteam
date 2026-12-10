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
    expiresIn: process.env.JWT_EXPIRES_IN,
  },
};
