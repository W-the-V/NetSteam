// S7: Content Security Policy for the production app (helmet).
//
// Everything is served from this origin except YouTube: the player script
// (www.youtube.com/iframe_api, which loads the rest from www.youtube.com),
// the player iframe, and thumbnails from i.ytimg.com.
//
// style-src allows 'unsafe-inline' because the YouTube player element puts a
// <style> in its shadow root. Scripts stay strict: no inline scripts and no
// eval.
const YOUTUBE = ["https://www.youtube.com", "https://www.youtube-nocookie.com"];

function contentSecurityPolicy({ isProduction }) {
  return {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://www.youtube.com"],
      frameSrc: YOUTUBE,
      imgSrc: ["'self'", "data:", "https://i.ytimg.com"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      mediaSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
      scriptSrcAttr: ["'none'"],
      // Upgrading would break plain-http local runs of the production build.
      ...(isProduction && process.env.CSP_UPGRADE_INSECURE !== "false" ? { upgradeInsecureRequests: [] } : {}),
    },
  };
}

module.exports = { contentSecurityPolicy };
