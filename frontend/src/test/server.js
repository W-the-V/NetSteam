// MSW server with default handlers for every endpoint the frontend calls.
// Override per test with server.use(http.post(...)).
import { http, HttpResponse } from "msw/http";
import { setupServer } from "msw/node";
import { demoUser, pictures, videoObj, genres, reviewObj } from "./fixtures";

export const handlers = [
  http.get("/api/csrf/restore", () => HttpResponse.json({}, { status: 201 })),
  http.get("/api/session", () => HttpResponse.json({})),
  http.post("/api/session", async ({ request }) => {
    const { credential, password } = await request.json();
    if (credential === "demo@demo.com" && password === "password") {
      return HttpResponse.json({ user: demoUser });
    }
    return HttpResponse.json(
      { title: "Login failed", errors: ["The provided credentials were invalid."] },
      { status: 401 }
    );
  }),
  http.delete("/api/session", () => HttpResponse.json({ message: "success" })),
  http.get("/api/home", () => HttpResponse.json({ videoObj, genres })),
  http.get("/api/users/profile", () => HttpResponse.json({ pictures })),
  http.get("/api/reviews/video/:videoId", () => HttpResponse.json({ reviewObj })),
];

export const server = setupServer(...handlers);
export { http, HttpResponse };
