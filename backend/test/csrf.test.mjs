import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { request, app, createClient, cookieValue } = require("./helpers/client");

describe("CSRF protection", () => {
  beforeEach(resetDb);

  it("issues an XSRF-TOKEN cookie and an httpOnly _csrf secret from /api/csrf/restore", async () => {
    const res = await request(app).get("/api/csrf/restore");
    expect(res.status).toBe(201);
    expect(cookieValue(res, "XSRF-TOKEN")).toBeTruthy();
    const secret = res.headers["set-cookie"].find((c) => c.startsWith("_csrf="));
    expect(secret).toMatch(/HttpOnly/i);
  });

  it("does not create a secret on requests that don't issue a token (first-load race fix)", async () => {
    const res = await request(app).get("/api/session");
    expect(res.status).toBe(200);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("rejects unsafe requests without a token", async () => {
    const client = await createClient();
    const res = await client.agent.post("/api/session").send({ credential: "demo@demo.com", password: "password" });
    expect(res.status).toBe(403);
    expect(res.body.errors).toEqual(["Invalid or missing CSRF token."]);
  });

  it("rejects unsafe requests with a wrong token", async () => {
    const client = await createClient();
    const res = await client.agent
      .post("/api/session")
      .set("XSRF-Token", "not-a-real-token")
      .send({ credential: "demo@demo.com", password: "password" });
    expect(res.status).toBe(403);
  });

  it("rejects a token when the _csrf secret cookie is missing", async () => {
    const { csrfToken } = await createClient();
    const res = await request(app)
      .post("/api/session")
      .set("XSRF-Token", csrfToken)
      .send({ credential: "demo@demo.com", password: "password" });
    expect(res.status).toBe(403);
  });

  it("accepts unsafe requests with a valid token", async () => {
    const client = await createClient();
    const res = await client.login("demo@demo.com");
    expect(res.status).toBe(200);
  });
});
