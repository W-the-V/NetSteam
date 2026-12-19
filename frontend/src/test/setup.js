import "@testing-library/jest-dom/vitest";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { createElement } from "react";
import { server } from "./server";

// react-modal's Modal.setAppElement(document.getElementById("root")) runs
// when the modal components are imported, so #root must exist first.
const root = document.createElement("div");
root.id = "root";
document.body.appendChild(root);

// Node's fetch doesn't resolve relative URLs ("/api/session") the way a
// browser does. Resolve them against the jsdom page URL.
const nodeFetch = globalThis.fetch;
const browserLikeFetch = (input, init) =>
  nodeFetch(typeof input === "string" ? new URL(input, window.location.href) : input, init);
globalThis.fetch = browserLikeFetch;
window.fetch = browserLikeFetch;

// The real player loads YouTube iframes; tests only need to see which video
// it was given.
vi.mock("../player/YouTubePlayer", () => ({
  default: ({ src }) => createElement("div", { "data-testid": "player", "data-src": src }),
}));

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  });
});
afterAll(() => server.close());
