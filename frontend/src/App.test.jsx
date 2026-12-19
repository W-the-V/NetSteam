import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import App from "./App";
import { renderWithProviders } from "./test/render";
import { server, http, HttpResponse } from "./test/server";

describe("App", () => {
  it("shows the splash page when nobody is logged in", async () => {
    renderWithProviders(<App />);
    expect(await screen.findByText("Video game trailers, information, discussion, and more.")).toBeInTheDocument();
  });

  it("still renders when the session check fails (B10)", async () => {
    server.use(http.get("/api/session", () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(<App />);
    expect(await screen.findByText("Video game trailers, information, discussion, and more.")).toBeInTheDocument();
  });
});
