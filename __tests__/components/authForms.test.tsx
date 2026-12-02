import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/components/auth/LoginForm";
import { SignupForm } from "@/components/auth/SignUpForm";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  login: vi.fn(),
  SubmitLogin: vi.fn(),
  CreateNewUser: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/components/providers", () => ({ useUser: () => ({ login: mocks.login }) }));
vi.mock("@/utils/api/endpoints", () => ({ SubmitLogin: mocks.SubmitLogin, CreateNewUser: mocks.CreateNewUser }));

const user = { id: 3, username: "chef", email: "chef@example.com" };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("LoginForm", () => {
  async function fillAndSubmit() {
    const ui = userEvent.setup();
    render(<LoginForm />);
    await ui.type(screen.getByLabelText("Email"), "chef@example.com");
    await ui.type(screen.getByLabelText("Password"), "password123");
    await ui.click(screen.getByRole("button", { name: "Log In" }));
  }

  it("logs in and goes home on success", async () => {
    mocks.SubmitLogin.mockResolvedValue({ ok: true, data: user });
    await fillAndSubmit();
    expect(mocks.SubmitLogin).toHaveBeenCalledWith({ email: "chef@example.com", password: "password123" });
    expect(mocks.login).toHaveBeenCalledWith(user);
    expect(mocks.push).toHaveBeenCalledWith("/");
  });

  it("shows the server's error message and stays on the page", async () => {
    mocks.SubmitLogin.mockResolvedValue({ ok: false, error: new Error("Incorrect email/password") });
    await fillAndSubmit();
    expect(await screen.findByText("Incorrect email/password")).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Log In" })).toBeEnabled();
  });
});

describe("SignupForm", () => {
  async function fill(fields: { username?: string; email?: string; password?: string; confirm?: string }) {
    const ui = userEvent.setup();
    render(<SignupForm />);
    await ui.type(screen.getByLabelText("Username"), fields.username ?? "newchef");
    await ui.type(screen.getByLabelText("Email"), fields.email ?? "new@example.com");
    await ui.type(screen.getByLabelText("Password"), fields.password ?? "longenough");
    await ui.type(screen.getByLabelText("Confirm Password"), fields.confirm ?? fields.password ?? "longenough");
    await ui.click(screen.getByRole("button", { name: "Create Account" }));
  }

  it("rejects a password under 8 characters without calling the server", async () => {
    await fill({ password: "short", confirm: "short" });
    expect(screen.getByText("Password must be at least 8 characters long.")).toBeInTheDocument();
    expect(mocks.CreateNewUser).not.toHaveBeenCalled();
  });

  it("rejects passwords that don't match without calling the server", async () => {
    await fill({ password: "longenough", confirm: "different1" });
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(mocks.CreateNewUser).not.toHaveBeenCalled();
  });

  it("creates the account, logs in and goes home", async () => {
    mocks.CreateNewUser.mockResolvedValue({ ok: true, data: user });
    await fill({});
    expect(mocks.CreateNewUser).toHaveBeenCalledWith({ username: "newchef", email: "new@example.com", password: "longenough" });
    expect(mocks.login).toHaveBeenCalledWith(user);
    expect(mocks.push).toHaveBeenCalledWith("/");
  });

  it("shows the server's error message (e.g. email taken)", async () => {
    mocks.CreateNewUser.mockResolvedValue({ ok: false, error: new Error("An account with this email already exists.") });
    await fill({});
    expect(await screen.findByText("An account with this email already exists.")).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
