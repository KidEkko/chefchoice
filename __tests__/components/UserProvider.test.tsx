import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserProvider, useUser } from "@/components/providers/user";

const nav = vi.hoisted(() => ({ path: "/", push: vi.fn(), refresh: vi.fn() }));
const LogOut = vi.hoisted(() => vi.fn());
// One router object, like Next's real useRouter
const router = vi.hoisted(() => ({ push: nav.push, refresh: nav.refresh }));

vi.mock("@/lib/actions/user", () => ({ LogOut }));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => nav.path }));

function Probe() {
  const { user, logout } = useUser();
  return (
    <div>
      <span data-testid="user">{user?.username ?? "none"}</span>
      <button onClick={logout}>log out</button>
    </div>
  );
}

const renderAt = (path: string) => {
  nav.path = path;
  render(<UserProvider initialUser={{ id: 1, username: "chef", email: "c@example.com" }}><Probe /></UserProvider>);
};

beforeEach(() => {
  vi.clearAllMocks();
  LogOut.mockResolvedValue(undefined);
});

describe("logout", () => {
  it("ends the session on the server, clears the user and refreshes the page", async () => {
    renderAt("/recipes");
    await userEvent.click(screen.getByText("log out"));
    expect(LogOut).toHaveBeenCalledOnce();
    expect(screen.getByTestId("user").textContent).toBe("none");
    expect(nav.refresh).toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it.each(["/profile", "/pantry", "/favorites"])("leaves %s, which shows account data, for the home page", async (path) => {
    renderAt(path);
    await userEvent.click(screen.getByText("log out"));
    expect(nav.push).toHaveBeenCalledWith("/");
  });

  it("still clears the user if the server call fails", async () => {
    LogOut.mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderAt("/");
    await userEvent.click(screen.getByText("log out"));
    expect(screen.getByTestId("user").textContent).toBe("none");
  });
});
