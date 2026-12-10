import { describe, it, expect, beforeEach, vi } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const express = require("express");
const { ValidationError, ValidationErrorItem, UniqueConstraintError } = require("sequelize");
const { resetDb } = require("./helpers/db");
const { app, request, createClient } = require("./helpers/client");
const { createLoginLimiter, createSignupLimiter } = require("../utils/rateLimit");
const { httpError, sequelizeErrors, formatError, errorHandler } = require("../utils/errors");

describe("debug routes are removed (S1)", () => {
  it("POST /api/test returns 404", async () => {
    const client = await createClient();
    expect((await client.post("/api/test", { hello: "world" })).status).toBe(404);
  });

  it("GET /api/restore-user returns 404", async () => {
    const client = await createClient();
    expect((await client.get("/api/restore-user")).status).toBe(404);
  });
});

describe("error responses (S5, B6)", () => {
  const boom = Object.assign(new Error('relation "Secret" does not exist'), { status: 500 });

  it("hide a 5xx error's message and stack in production", () => {
    const { status, body } = formatError(boom, { isProduction: true });
    expect(status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("Secret");
    expect(body).toMatchObject({ title: "Server Error", stack: null });
  });

  it("keep the message and stack in development", () => {
    const { body } = formatError(boom, { isProduction: false });
    expect(body.message).toContain("Secret");
    expect(body.stack).toBeTruthy();
  });

  it("keep 4xx messages in production, without a stack", () => {
    const { status, body } = formatError(httpError(403, "Forbidden", ["No."]), { isProduction: true });
    expect(status).toBe(403);
    expect(body).toMatchObject({ title: "Forbidden", errors: ["No."], stack: null });
  });

  it("log only 5xx errors", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    errorHandler({ isProduction: false })(httpError(404, "Not found"), {}, res, () => {});
    expect(log).not.toHaveBeenCalled();
    errorHandler({ isProduction: false })(boom, {}, res, () => {});
    expect(log).toHaveBeenCalledTimes(1);
  });

  it("turn Sequelize validation errors into 400", () => {
    const next = vi.fn();
    const err = new ValidationError("bad", [new ValidationErrorItem("Username is too long", "Validation error", "username")]);
    sequelizeErrors(err, {}, {}, next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 400, errors: ["Username is too long"] });
  });

  it("turn unique-index violations into 409 with a friendly message", () => {
    const next = vi.fn();
    const err = new UniqueConstraintError({ parent: { constraint: "users_email_lower_unique" } });
    sequelizeErrors(err, {}, {}, next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 409, errors: ["An account with that email already exists."] });
  });
});

describe("rate limiting (S2)", () => {
  const appWith = (limiter, status) => {
    const app = express();
    app.post("/", limiter, (_req, res) => res.status(status).json({}));
    app.use(errorHandler({ isProduction: false }));
    return app;
  };

  it("blocks an IP after too many failed logins, with a JSON 429", async () => {
    const app = appWith(createLoginLimiter({ max: 2 }), 401);
    expect((await request(app).post("/")).status).toBe(401);
    expect((await request(app).post("/")).status).toBe(401);
    const blocked = await request(app).post("/");
    expect(blocked.status).toBe(429);
    expect(blocked.body.errors).toEqual(["Too many failed login attempts. Please try again in 15 minutes."]);
  });

  it("doesn't count successful logins", async () => {
    const app = appWith(createLoginLimiter({ max: 2 }), 200);
    for (let i = 0; i < 5; i++) expect((await request(app).post("/")).status).toBe(200);
  });

  it("limits sign-ups per IP, successful or not", async () => {
    const app = appWith(createSignupLimiter({ max: 1 }), 200);
    expect((await request(app).post("/")).status).toBe(200);
    const blocked = await request(app).post("/");
    expect(blocked.status).toBe(429);
    expect(blocked.body.errors[0]).toMatch(/Too many sign-up attempts/);
  });

  describe("on the real routes", () => {
    beforeEach(resetDb);

    it.each([
      ["login", "/api/session", { credential: "alice", password: "password" }],
      ["sign up", "/api/users", { email: "x@example.com", username: "xxxx", password: "password1" }],
    ])("%s sends rate-limit headers", async (_name, url, body) => {
      const client = await createClient();
      const res = await client.post(url, body);
      expect(res.headers["ratelimit-policy"]).toBeTruthy();
    });
  });
});

describe("cookies (S9)", () => {
  it("sets SameSite on the XSRF-TOKEN and _csrf cookies", async () => {
    const res = await request(require("../app")).get("/api/csrf/restore");
    const cookies = res.headers["set-cookie"];
    expect(cookies.find((c) => c.startsWith("XSRF-TOKEN="))).toMatch(/SameSite=Lax/i);
    expect(cookies.find((c) => c.startsWith("_csrf="))).toMatch(/SameSite=Lax/i);
  });

  it("keeps XSRF-TOKEN readable by the frontend (not httpOnly)", async () => {
    const res = await request(require("../app")).get("/api/csrf/restore");
    expect(res.headers["set-cookie"].find((c) => c.startsWith("XSRF-TOKEN="))).not.toMatch(/HttpOnly/i);
  });
});

describe("Content Security Policy (S7)", () => {
  const { contentSecurityPolicy } = require("../utils/csp");

  it("is sent on every response", async () => {
    const res = await request(app).get("/api/csrf/restore");
    const csp = res.headers["content-security-policy"];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' https://www.youtube.com");
    expect(csp).toContain("frame-src https://www.youtube.com https://www.youtube-nocookie.com");
    expect(csp).toContain("img-src 'self' data: https://i.ytimg.com");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
  });

  it("allows no inline scripts or eval", async () => {
    const res = await request(app).get("/api/csrf/restore");
    const scriptSrc = res.headers["content-security-policy"].split(";").find((d) => d.trim().startsWith("script-src "));
    expect(scriptSrc).not.toMatch(/unsafe-inline|unsafe-eval/);
  });

  it("upgrades insecure requests only in production", () => {
    expect(contentSecurityPolicy({ isProduction: true }).directives).toHaveProperty("upgradeInsecureRequests");
    expect(contentSecurityPolicy({ isProduction: false }).directives).not.toHaveProperty("upgradeInsecureRequests");
  });
});

describe("compression (O11)", () => {
  beforeEach(() => resetDb());

  // The test fixtures are smaller than compression's 1 kB threshold, so this
  // checks the middleware is in place; the seeded /api/home (34 kB) is
  // measured in BASELINE.md.
  it("is negotiated on API responses", async () => {
    const res = await request(app).get("/api/home").set("Accept-Encoding", "gzip");
    expect(res.status).toBe(200);
    expect(res.headers.vary).toMatch(/Accept-Encoding/i);
  });

  it("leaves responses alone when the client doesn't accept compression", async () => {
    const res = await request(app).get("/api/csrf/restore").set("Accept-Encoding", "identity");
    expect(res.headers["content-encoding"]).toBeUndefined();
  });
});
