import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { createClient, cookieValue } = require("./helpers/client");

const signup = async (body) => {
  const client = await createClient();
  const res = await client.post("/api/users", body);
  return { client, res };
};

describe("users: sign up and profile pictures", () => {
  let data;
  beforeEach(async () => {
    data = await resetDb();
  });

  it("signs up, logs the new user in, and never returns the password hash", async () => {
    const { client, res } = await signup({ email: "new@example.com", username: "newbie", password: "secret12" });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ username: "newbie", email: "new@example.com", profilePictureId: 1 });
    expect(res.body.user).not.toHaveProperty("hashedPassword");
    expect(cookieValue(res, "token")).toBeTruthy();

    const session = await client.get("/api/session");
    expect(session.body.user.username).toBe("newbie");
  });

  it("lets the new user log in with the chosen password", async () => {
    await signup({ email: "new@example.com", username: "newbie", password: "secret12" });
    const client = await createClient();
    const res = await client.login("new@example.com", "secret12");
    expect(res.status).toBe(200);
  });

  it.each([
    [{ email: "not-an-email", username: "newbie", password: "secret12" }, "Please provide a valid email."],
    [{ email: "new@example.com", username: "abc", password: "secret12" }, "Username must be 4 to 30 characters."],
    [{ email: "new@example.com", username: "x".repeat(31), password: "secret12" }, "Username must be 4 to 30 characters."],
    [{ email: "new@example.com", username: "me@example.com", password: "secret12" }, 'Username cannot contain "@".'],
    [{ email: "new@example.com", username: "newbie", password: "1234567" }, "Password must be at least 8 characters."],
    [{ email: "new@example.com", username: "newbie", password: "x".repeat(73) }, "Password must be at most 72 bytes."],
    [{ email: "new@example.com", username: "newbie" }, "Password must be at least 8 characters."],
  ])("rejects invalid input %j with 400", async (body, message) => {
    const { res } = await signup(body);
    expect(res.status).toBe(400);
    expect(res.body.errors).toContain(message);
  });

  it("rejects a duplicate email with 409 and a friendly message (B6)", async () => {
    const { res } = await signup({ email: "alice@example.com", username: "another", password: "secret12" });
    expect(res.status).toBe(409);
    expect(res.body.errors).toEqual(["An account with that email already exists."]);
  });

  it("treats emails as case-insensitive and stores them lowercased", async () => {
    const dup = await signup({ email: "ALICE@Example.com", username: "another", password: "secret12" });
    expect(dup.res.status).toBe(409);

    const { res } = await signup({ email: "  New@Example.COM ", username: "newbie", password: "secret12" });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("new@example.com");
  });

  it("does not create a second account with a duplicate email", async () => {
    await signup({ email: "alice@example.com", username: "another", password: "secret12" });
    const { User } = require("../db/models");
    expect(await User.count({ where: { email: "alice@example.com" } })).toBe(1);
  });

  it("rejects a username that is already taken, ignoring case (S3)", async () => {
    const { res } = await signup({ email: "other@example.com", username: "ALICE", password: "secret12" });
    expect(res.status).toBe(409);
    expect(res.body.errors).toEqual(["That username is already taken."]);
  });

  it("enforces unique usernames and emails in the database too (migration 7)", async () => {
    const { User } = require("../db/models");
    await expect(
      User.create({ username: "Alice", email: "x@example.com", hashedPassword: "x".repeat(60) })
    ).rejects.toThrow();
    await expect(
      User.create({ username: "unique1", email: "Alice@Example.com", hashedPassword: "x".repeat(60) })
    ).rejects.toThrow();
  });

  it("no longer returns the video list on sign up (unused by the frontend)", async () => {
    const { res } = await signup({ email: "new@example.com", username: "newbie", password: "secret12" });
    expect(res.body).not.toHaveProperty("videoObj");
  });

  it("lists profile pictures keyed by id", async () => {
    const client = await createClient();
    const res = await client.get("/api/users/profile");
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.pictures)).toEqual(data.pictures.map((p) => String(p.id)));
    expect(res.body.pictures[data.pictures[0].id]).toMatchObject({ imageLink: "/images/profilePictures/1.jpg" });
  });
});
