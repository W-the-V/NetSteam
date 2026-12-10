const path = require("path");
const express = require("express");
const morgan = require("morgan");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const cookieParser = require("cookie-parser");

const routes = require("./routes");
const { environment } = require("./config");
const { csrfProtection } = require("./utils/csrf");
const { httpError, sequelizeErrors, errorHandler } = require("./utils/errors");
const { contentSecurityPolicy } = require("./utils/csp");
const isProduction = environment === "production";
const isTest = environment === "test";

const app = express();

// Request logging: colored and short in development, standard Apache-style
// lines in production, none in tests.
if (!isTest) app.use(morgan(isProduction ? "combined" : "dev"));

// Behind Heroku-style proxies, use the client's IP from X-Forwarded-For
// (needed for rate limiting and secure cookies).
if (isProduction) app.set("trust proxy", 1);

// O11: gzip/brotli-negotiated compression for JSON, HTML, JS and CSS
// (/api/home is ~34 kB uncompressed). Skip it if the host already compresses.
app.use(compression());

app.use(cookieParser());
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// Security Middleware
if (!isProduction) {
  // enable cors only in development
  app.use(cors());
}
// helmet helps set a variety of headers to better secure your app
app.use(
  helmet({
    contentSecurityPolicy: contentSecurityPolicy({ isProduction }),
    // YouTube embeds refuse to play when no Referer is sent (helmet's default
    // is "no-referrer").
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  })
);

// Static images bundled with the backend (e.g. /images/profilePictures/1.jpg)
app.use(
  "/images",
  express.static(path.join(__dirname, "images"), { maxAge: "1d" })
);

// Set the XSRF token cookie helper and verify tokens on unsafe requests
app.use(csrfProtection({ isProduction }));

app.use(routes); // Connect all the routes

// Catch unhandled requests and forward to error handler.
app.use((_req, _res, next) => {
  next(
    httpError(404, "Resource Not Found", [
      "The requested resource couldn't be found.",
    ])
  );
});

app.use(sequelizeErrors);
app.use(errorHandler({ isProduction }));

module.exports = app;
