// Error helpers and the app's final error-handling middleware.
const { ValidationError, UniqueConstraintError } = require("sequelize");

// An Error carrying an HTTP status and the { title, errors } the frontend shows.
const httpError = (status, title, errors = [title]) => {
  const err = new Error(title);
  err.status = status;
  err.title = title;
  err.errors = errors;
  return err;
};

// Friendly messages for the unique indexes on Users (see migration 7).
const UNIQUE_MESSAGES = {
  email: "An account with that email already exists.",
  username: "That username is already taken.",
};

const uniqueField = (err) => {
  const constraint = err.parent?.constraint || "";
  if (constraint.includes("email")) return "email";
  if (constraint.includes("username")) return "username";
  return err.errors?.[0]?.path;
};

// Turns Sequelize validation problems into 4xx errors instead of 500s.
const sequelizeErrors = (err, _req, _res, next) => {
  if (err instanceof UniqueConstraintError) {
    const message = UNIQUE_MESSAGES[uniqueField(err)] || "That value is already in use.";
    return next(httpError(409, "Conflict", [message]));
  }
  if (err instanceof ValidationError) {
    return next(httpError(400, "Validation error", err.errors.map((e) => e.message)));
  }
  return next(err);
};

// Builds the JSON error response. In production, 5xx errors never reveal
// their message or stack, which can contain database details.
const formatError = (err, { isProduction }) => {
  const status = err.status || 500;
  if (status >= 500 && isProduction) {
    return {
      status,
      body: {
        title: "Server Error",
        message: "Something went wrong. Please try again later.",
        errors: ["Something went wrong. Please try again later."],
        stack: null,
      },
    };
  }
  return {
    status,
    body: {
      title: err.title || "Server Error",
      message: err.message,
      errors: err.errors,
      stack: isProduction ? null : err.stack,
    },
  };
};

const errorHandler = ({ isProduction }) => (err, _req, res, _next) => {
  const { status, body } = formatError(err, { isProduction });
  // 4xx errors are expected (bad input, not logged in); only log failures.
  if (status >= 500) console.error(err);
  res.status(status).json(body);
};

module.exports = { httpError, sequelizeErrors, formatError, errorHandler };
