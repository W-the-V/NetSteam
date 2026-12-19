// A supertest client that behaves like the browser: it keeps cookies and
// sends the XSRF-Token header on unsafe requests, like
// frontend/src/store/csrf.js does.
const request = require("supertest");
const app = require("../../app");
const { PASSWORD } = require("./db");

const cookieValue = (res, name) => {
  const cookies = res.headers["set-cookie"] || [];
  const match = cookies.find((c) => c.startsWith(`${name}=`));
  return match && decodeURIComponent(match.split(";")[0].slice(name.length + 1));
};

const createClient = async () => {
  const agent = request.agent(app);
  const restore = await agent.get("/api/csrf/restore");
  const csrfToken = cookieValue(restore, "XSRF-TOKEN");

  const withToken = (req) => req.set("XSRF-Token", csrfToken);
  return {
    agent,
    csrfToken,
    get: (url) => agent.get(url),
    post: (url, body) => withToken(agent.post(url)).send(body),
    delete: (url, body) => withToken(agent.delete(url)).send(body),
    login: (credential, password = PASSWORD) =>
      withToken(agent.post("/api/session")).send({ credential, password }),
  };
};

// A client that is already logged in as the given user.
const loggedInClient = async (credential) => {
  const client = await createClient();
  const res = await client.login(credential);
  if (res.status !== 200) throw new Error(`Login as ${credential} failed: ${res.status}`);
  return client;
};

module.exports = { app, request, createClient, loggedInClient, cookieValue };
