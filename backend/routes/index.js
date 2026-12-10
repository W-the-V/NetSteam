const path = require("path");
const express = require("express");
const router = express.Router();
const apiRouter = require("./api");

router.use("/api", apiRouter);

// Static routes
// Serve the Vite production build (frontend/dist) in production
if (process.env.NODE_ENV === "production") {
  const distDir = path.resolve(__dirname, "../../frontend/dist");
  const sendIndex = (req, res) => {
    res.cookie("XSRF-TOKEN", req.csrfToken());
    res.sendFile(path.join(distDir, "index.html"));
  };

  // Serve the frontend's index.html file at the root route
  router.get("/", sendIndex);

  // Serve the static assets in the frontend's build folder
  router.use(express.static(distDir));

  // Serve the frontend's index.html file at all other routes NOT starting with /api
  router.get(/^(?!\/?api).*/, sendIndex);
}

// Add a XSRF-TOKEN cookie in development
if (process.env.NODE_ENV !== "production") {
  router.get("/api/csrf/restore", (req, res) => {
    res.cookie("XSRF-TOKEN", req.csrfToken());
    res.status(201).json({});
  });
}

module.exports = router;
