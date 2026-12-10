import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { createClient, loggedInClient, cookieValue } = require("./helpers/client");

describe("session: login, restore, logout", () => {
  let data;
  beforeEach(async () => {
    data = await resetDb();
  });

  it("logs in by email and returns the user with email and profile picture, never the password hash", async () => {
    const client = await createClient();
    const res = await client.login("alice@example.com");
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: data.users.alice.id,
      username: "alice",
      email: "alice@example.com",
      profilePictureId: data.pictures[1].id,
      ProfilePicture: { imageLink: "/images/profilePictures/2.jpg" },
    });
    expect(res.body.user).not.toHaveProperty("hashedPassword");
  });

  it("logs in by username", async () => {
    const client = await createClient();
    const res = await client.login("alice");
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(data.users.alice.id);
  });

  it("sets an httpOnly token cookie on login", async () => {
    const client = await createClient();
    const res = await client.login("demo@demo.com");
    expect(cookieValue(res, "token")).toBeTruthy();
    const tokenCookie = res.headers["set-cookie"].find((c) => c.startsWith("token="));
    expect(tokenCookie).toMatch(/HttpOnly/i);
  });

  it("returns 401 for a wrong password", async () => {
    const client = await createClient();
    const res = await client.login("alice", "wrong-password");
    expect(res.status).toBe(401);
    expect(res.body.errors).toEqual(["The provided credentials were invalid."]);
  });

  it("returns 401 for an unknown user", async () => {
    const client = await createClient();
    const res = await client.login("nobody@example.com");
    expect(res.status).toBe(401);
  });

  it("returns 400 with messages when credential or password is missing", async () => {
    const client = await createClient();
    const res = await client.post("/api/session", {});
    expect(res.status).toBe(400);
    expect(res.body.errors).toContain("Please provide a valid email or username.");
    expect(res.body.errors).toContain("Please provide a password.");
  });

  it("returns only the user-facing messages when fields are missing (B19)", async () => {
    const client = await createClient();
    const res = await client.post("/api/session", {});
    expect(res.body.errors).toEqual([
      "Please provide a valid email or username.",
      "Please provide a password.",
    ]);
  });

  it("matches the username and email ignoring case and surrounding spaces", async () => {
    const client = await createClient();
    expect((await client.login("  ALICE ")).status).toBe(200);
    expect((await (await createClient()).login("Alice@Example.COM")).status).toBe(200);
  });

  it("puts only the user id in the token", async () => {
    const jwt = require("jsonwebtoken");
    const client = await createClient();
    const res = await client.login("alice");
    const payload = jwt.decode(cookieValue(res, "token"));
    expect(payload.data).toEqual({ id: data.users.alice.id });
  });

  it("rejects a token signed with a different algorithm", async () => {
    const jwt = require("jsonwebtoken");
    const token = jwt.sign({ data: { id: data.users.alice.id } }, "test-secret", { algorithm: "HS512" });
    const client = await createClient();
    const res = await client.agent.get("/api/session").set("Cookie", `token=${token}`);
    expect(res.body).toEqual({});
  });

  it("restores the logged-in user from the token cookie", async () => {
    const client = await loggedInClient("alice");
    const res = await client.get("/api/session");
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: data.users.alice.id,
      username: "alice",
      email: "alice@example.com",
      profilePictureId: data.pictures[1].id,
    });
  });

  it("returns an empty object when nobody is logged in", async () => {
    const client = await createClient();
    const res = await client.get("/api/session");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({});
  });

  it("ignores a forged token cookie", async () => {
    const client = await createClient();
    const res = await client.agent.get("/api/session").set("Cookie", "token=forged.jwt.value");
    expect(res.body).toEqual({});
  });

  it("logs out by clearing the token cookie", async () => {
    const client = await loggedInClient("alice");
    const res = await client.delete("/api/session");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "success" });
    const after = await client.get("/api/session");
    expect(after.body).toEqual({});
  });
});
