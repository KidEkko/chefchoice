import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FavoritesProvider, useFavorites } from "@/components/providers/favorites";
import { GUEST_FAVORITES_KEY } from "@/utils/favorites";
import type { User } from "@/utils/types";

const state = vi.hoisted(() => ({ user: undefined as User | undefined }));
const actions = vi.hoisted(() => ({
  GetFavoriteIds: vi.fn(),
  SetFavorite: vi.fn(),
  MergeGuestFavorites: vi.fn(),
}));
const refresh = vi.hoisted(() => vi.fn());
// One object, like Next's real useRouter, so the provider's load effect doesn't re-run every render
const router = vi.hoisted(() => ({ refresh }));

vi.mock("@/components/providers/user", () => ({ useUser: () => ({ user: state.user }) }));
vi.mock("@/lib/actions/favorites", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));

// Shows whether recipe 7 is a favorite, with a button to toggle it
function Probe() {
  const { isFavorite, toggle, isGuest, ready } = useFavorites();
  return (
    <div>
      <span data-testid="state">{ready ? (isFavorite(7) ? "on" : "off") : "loading"}</span>
      <span data-testid="mode">{isGuest ? "guest" : "account"}</span>
      <button onClick={() => toggle(7)}>toggle</button>
    </div>
  );
}

const renderProbe = () => render(<FavoritesProvider><Probe /></FavoritesProvider>);
const shown = () => screen.getByTestId("state").textContent;
const stored = () => JSON.parse(localStorage.getItem(GUEST_FAVORITES_KEY) ?? "[]");

beforeEach(() => {
  localStorage.clear();
  state.user = undefined;
  vi.clearAllMocks();
  actions.GetFavoriteIds.mockResolvedValue([]);
  actions.SetFavorite.mockResolvedValue(true);
  actions.MergeGuestFavorites.mockResolvedValue(true);
});

describe("FavoritesProvider as a guest", () => {
  it("saves favorites in localStorage, newest first, without calling the server", async () => {
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify([{ id: 3, at: "2026-01-01T00:00:00.000Z" }]));
    renderProbe();
    expect(shown()).toBe("off");
    expect(screen.getByTestId("mode").textContent).toBe("guest");

    await userEvent.click(screen.getByText("toggle"));
    expect(shown()).toBe("on");
    expect(stored().map((g: { id: number }) => g.id)).toEqual([7, 3]);

    await userEvent.click(screen.getByText("toggle"));
    expect(shown()).toBe("off");
    expect(stored().map((g: { id: number }) => g.id)).toEqual([3]);
    expect(actions.SetFavorite).not.toHaveBeenCalled();
  });

  it("picks up changes made in another tab", async () => {
    renderProbe();
    act(() => {
      localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify([{ id: 7, at: "2026-01-01T00:00:00.000Z" }]));
      window.dispatchEvent(new StorageEvent("storage", { key: GUEST_FAVORITES_KEY }));
    });
    expect(shown()).toBe("on");
  });
});

describe("FavoritesProvider when logged in", () => {
  it("loads favorites from the account", async () => {
    state.user = { id: 1, username: "u", email: "u@example.com" };
    actions.GetFavoriteIds.mockResolvedValue([7]);
    renderProbe();
    await waitFor(() => expect(shown()).toBe("on"));
    expect(actions.MergeGuestFavorites).not.toHaveBeenCalled();
  });

  it("moves guest favorites into the account, then clears them from the browser", async () => {
    const guest = [{ id: 7, at: "2026-01-01T00:00:00.000Z" }];
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify(guest));
    state.user = { id: 1, username: "u", email: "u@example.com" };
    actions.GetFavoriteIds.mockResolvedValue([7]);
    renderProbe();
    await waitFor(() => expect(shown()).toBe("on"));
    expect(actions.MergeGuestFavorites).toHaveBeenCalledWith(guest);
    expect(localStorage.getItem(GUEST_FAVORITES_KEY)).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps guest favorites in the browser if the merge fails", async () => {
    localStorage.setItem(GUEST_FAVORITES_KEY, JSON.stringify([{ id: 7, at: "2026-01-01T00:00:00.000Z" }]));
    state.user = { id: 1, username: "u", email: "u@example.com" };
    actions.MergeGuestFavorites.mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderProbe();
    await waitFor(() => expect(actions.MergeGuestFavorites).toHaveBeenCalled());
    expect(stored()).toHaveLength(1);
  });

  it("saves a toggle to the account, and undoes it if the save fails", async () => {
    state.user = { id: 1, username: "u", email: "u@example.com" };
    renderProbe();
    await waitFor(() => expect(shown()).toBe("off"));

    await userEvent.click(screen.getByText("toggle"));
    expect(shown()).toBe("on");
    expect(actions.SetFavorite).toHaveBeenLastCalledWith(7, true);

    actions.SetFavorite.mockResolvedValue(false);
    vi.spyOn(console, "error").mockImplementation(() => {});
    await userEvent.click(screen.getByText("toggle"));
    expect(actions.SetFavorite).toHaveBeenLastCalledWith(7, false);
    await waitFor(() => expect(shown()).toBe("on"));
    expect(localStorage.getItem(GUEST_FAVORITES_KEY)).toBeNull();
  });
});
