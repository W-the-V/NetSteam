import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Profile from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { server, http, HttpResponse } from "../../test/server";
import { alice, demoUser, pictures } from "../../test/fixtures";

const openProfile = (user) =>
  renderWithProviders(<Profile />, {
    preloadedState: baseState({
      session: { user },
      modal: { ...baseState().modal, profile: true },
      profile: { pictures },
    }),
  });

const usernameInputs = () => document.querySelectorAll(".profileInputText");

describe("Profile", () => {
  it("saves a new username and closes", async () => {
    let sent;
    server.use(
      http.post("/api/session/edit", async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ user: { ...alice, username: "alice2" } });
      })
    );
    const user = userEvent.setup();
    const { store } = openProfile(alice);
    const [name, confirm] = usernameInputs();
    await user.clear(name);
    await user.type(name, "alice2");
    await user.clear(confirm);
    await user.type(confirm, "alice2");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(store.getState().session.user.username).toBe("alice2"));
    expect(sent.info).toEqual({ username: "alice2", profilePictureId: alice.profilePictureId });
    expect(store.getState().modal.profile).toBe(false);
  });

  it("shows the server's error and stays open", async () => {
    server.use(http.post("/api/session/edit", () => HttpResponse.json({ errors: "That username is already taken." })));
    const user = userEvent.setup();
    const { store } = openProfile(alice);
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("That username is already taken.")).toBeInTheDocument();
    expect(store.getState().modal.profile).toBe(true);
  });

  it("locks the username fields for the demo account and says why (S6)", () => {
    openProfile(demoUser);
    for (const input of usernameInputs()) expect(input).toHaveAttribute("readonly");
    expect(screen.getByText("The demo account's username can't be changed.")).toBeInTheDocument();
  });

  it("leaves the username editable for other users", () => {
    openProfile(alice);
    for (const input of usernameInputs()) expect(input).not.toHaveAttribute("readonly");
  });
});
