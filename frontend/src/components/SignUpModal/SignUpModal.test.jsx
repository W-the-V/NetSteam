import { describe, it, expect } from "vitest";
import { useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignUpModal from ".";
import { renderWithProviders, baseState } from "../../test/render";
import { server, http, HttpResponse } from "../../test/server";

function SignUpWithEmail() {
  const [email, setEmail] = useState("");
  return <SignUpModal email={email} setEmail={setEmail} />;
}

const openSignUp = () =>
  renderWithProviders(<SignUpWithEmail />, {
    preloadedState: baseState({ modal: { ...baseState().modal, signup: true } }),
  });

const fill = async (user, { email, username, password, confirm = password }) => {
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Username"), username);
  await user.type(screen.getByLabelText("Password"), password);
  await user.type(screen.getByLabelText("Confirm Password"), confirm);
  await user.click(screen.getByRole("button", { name: "Sign Up" }));
};

describe("SignUpModal", () => {
  it("signs up and closes", async () => {
    const newUser = { id: 9, username: "newbie", email: "new@example.com", profilePictureId: 1 };
    server.use(http.post("/api/users", () => HttpResponse.json({ user: newUser })));
    const user = userEvent.setup();
    const { store } = openSignUp();
    await fill(user, { email: "new@example.com", username: "newbie", password: "password1" });
    await waitFor(() => expect(store.getState().session.user).toEqual(newUser));
    expect(store.getState().modal.signup).toBe(false);
  });

  it("shows the server's messages, such as a taken email (409)", async () => {
    server.use(
      http.post("/api/users", () =>
        HttpResponse.json(
          { title: "Conflict", errors: ["An account with that email already exists."] },
          { status: 409 }
        )
      )
    );
    const user = userEvent.setup();
    const { store } = openSignUp();
    await fill(user, { email: "alice@example.com", username: "another", password: "password1" });
    expect(await screen.findByText("An account with that email already exists.")).toBeInTheDocument();
    expect(store.getState().modal.signup).toBe(true);
  });

  it("shows a rate-limit message (429)", async () => {
    server.use(
      http.post("/api/users", () =>
        HttpResponse.json({ errors: ["Too many sign-up attempts. Please try again in 60 minutes."] }, { status: 429 })
      )
    );
    const user = userEvent.setup();
    openSignUp();
    await fill(user, { email: "new@example.com", username: "newbie", password: "password1" });
    expect(await screen.findByText(/Too many sign-up attempts/)).toBeInTheDocument();
  });

  it("checks that the passwords match before calling the server", async () => {
    const user = userEvent.setup();
    openSignUp();
    await fill(user, { email: "new@example.com", username: "newbie", password: "password1", confirm: "different1" });
    expect(screen.getByText("Passwords must match")).toBeInTheDocument();
  });
});
