import { describe, it, expect } from "vitest";
import { fetch } from "./csrf";
import { server, http, HttpResponse } from "../test/server";

const captureRequest = (method, url) => {
  const seen = {};
  server.use(
    http[method](url, async ({ request }) => {
      seen.headers = Object.fromEntries(request.headers);
      seen.body = await request.text();
      return HttpResponse.json({ ok: true });
    })
  );
  return seen;
};

describe("csrf fetch wrapper", () => {
  it("sends GET requests without a CSRF header", async () => {
    const seen = captureRequest("get", "/api/thing");
    document.cookie = "XSRF-TOKEN=abc123";
    await fetch("/api/thing");
    expect(seen.headers["xsrf-token"]).toBeUndefined();
  });

  it("adds the XSRF-Token header from the cookie and a JSON content type on other methods", async () => {
    const seen = captureRequest("post", "/api/thing");
    document.cookie = "XSRF-TOKEN=abc123";
    await fetch("/api/thing", { method: "POST", body: JSON.stringify({ a: 1 }) });
    expect(seen.headers["xsrf-token"]).toBe("abc123");
    expect(seen.headers["content-type"]).toBe("application/json");
    expect(seen.body).toBe('{"a":1}');
  });

  it("keeps a Content-Type the caller set", async () => {
    const seen = captureRequest("post", "/api/thing");
    await fetch("/api/thing", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "hi" });
    expect(seen.headers["content-type"]).toBe("text/plain");
  });

  it("parses JSON responses into res.data", async () => {
    captureRequest("get", "/api/thing");
    const res = await fetch("/api/thing");
    expect(res.data).toEqual({ ok: true });
  });

  it("throws the response, with its parsed data, for 4xx and 5xx statuses", async () => {
    server.use(http.get("/api/fail", () => HttpResponse.json({ errors: ["nope"] }, { status: 401 })));
    await expect(fetch("/api/fail")).rejects.toMatchObject({ status: 401, data: { errors: ["nope"] } });
  });
});
