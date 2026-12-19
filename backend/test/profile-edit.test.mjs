import { describe, it, expect, beforeEach } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { resetDb } = require("./helpers/db");
const { createClient, loggedInClient } = require("./helpers/client");
const { User } = require("../db/models");

describe("POST /api/session/edit (profile edit)", () => {
  let data;
  beforeEach(async () => {
    data = await resetDb();
  });

  const editBody = (info) => ({ info });

  it("requires login", async () => {
    const client = await createClient();
    const res = await client.post("/api/session/edit", editBody({ username: "hacked", profilePictureId: 1 }));
    expect(res.status).toBe(401);
  });

  it("changes the logged-in user's username and picture", async () => {
    const client = await loggedInClient("alice");
    const picture = data.pictures[2];
    const res = await client.post("/api/session/edit", editBody({ username: "alice2", profilePictureId: picture.id }));
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: data.users.alice.id,
      username: "alice2",
      email: "alice@example.com",
      profilePictureId: picture.id,
    });
  });

  it("ignores a user id in the body and only edits the logged-in user", async () => {
    const client = await loggedInClient("alice");
    await client.post("/api/session/edit", {
      id: data.users.bob.id,
      info: { username: "renamed", profilePictureId: data.pictures[0].id },
    });
    const bob = await User.findByPk(data.users.bob.id);
    expect(bob.username).toBe("bobby");
  });

  // The Profile modal expects validation problems as 200 + { errors }.
  it.each([
    [{ username: "abc", profilePictureId: 1 }, "Username must be 4 to 30 characters."],
    [{ username: "x".repeat(31), profilePictureId: 1 }, "Username must be 4 to 30 characters."],
    [{ username: "me@example.com", profilePictureId: 1 }, 'Username cannot contain "@".'],
    [{ username: "BOBBY", profilePictureId: 1 }, "That username is already taken."],
    [{ username: "validname", profilePictureId: 9999 }, "Please choose a valid profile picture"],
    [{ username: "validname", profilePictureId: "abc" }, "Please choose a valid profile picture"],
  ])("returns { errors } for %j", async (info, message) => {
    const client = await loggedInClient("alice");
    const res = await client.post("/api/session/edit", editBody(info));
    expect(res.status).toBe(200);
    expect(res.body.errors).toBe(message);
    const alice = await User.findByPk(data.users.alice.id);
    expect(alice.username).toBe("alice");
  });

  it("accepts a 4-character username, the same minimum as sign up", async () => {
    const client = await loggedInClient("alice");
    const res = await client.post("/api/session/edit", editBody({ username: "abcd", profilePictureId: data.pictures[0].id }));
    expect(res.body.user.username).toBe("abcd");
  });

  it("lets a user change the case of their own username", async () => {
    const client = await loggedInClient("alice");
    const res = await client.post("/api/session/edit", editBody({ username: "Alice", profilePictureId: data.pictures[0].id }));
    expect(res.body.user.username).toBe("Alice");
  });

  it("lets the demo user change their profile picture", async () => {
    const client = await loggedInClient("demo@demo.com");
    const picture = data.pictures[2];
    const res = await client.post("/api/session/edit", editBody({ username: "demoUser", profilePictureId: picture.id }));
    expect(res.status).toBe(200);
    expect(res.body.user.profilePictureId).toBe(picture.id);
  });

  it("does not let the demo user change their username (S6)", async () => {
    const client = await loggedInClient("demo@demo.com");
    const res = await client.post(
      "/api/session/edit",
      editBody({ username: "defaced", profilePictureId: data.pictures[2].id })
    );
    expect(res.body.errors).toBe("The demo account's username can't be changed.");
    const demo = await User.findByPk(data.users.demo.id);
    expect(demo.username).toBe("demoUser");
    // The rejected request changes nothing, including the picture.
    expect(demo.profilePictureId).toBe(data.pictures[0].id);
  });

  it("still lets anyone log in as the demo user", async () => {
    const client = await createClient();
    expect((await client.login("demo@demo.com")).status).toBe(200);
  });
});
