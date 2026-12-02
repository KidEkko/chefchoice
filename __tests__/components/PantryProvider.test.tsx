import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PantryProvider, usePantry } from "@/components/providers/pantry";
import { GUEST_PANTRY_KEY } from "@/utils/guestPantry";
import type { Ingredient, User } from "@/utils/types";

const state = vi.hoisted(() => ({ user: undefined as User | undefined }));
const actions = vi.hoisted(() => ({ GetUserPantry: vi.fn(), MergeGuestPantry: vi.fn() }));
const UpdatePantry = vi.hoisted(() => vi.fn());

vi.mock("@/components/providers/user", () => ({ useUser: () => ({ user: state.user }) }));
vi.mock("@/lib/actions/pantry", () => actions);
vi.mock("@/utils/api/endpoints", () => ({ UpdatePantry }));

const user: User = { id: 1, username: "chef", email: "c@example.com" };
const egg: Ingredient = { ingredientId: 2, name: "egg", amount: 6 };
// What the "save" button saves, and the results it got back (set and read by the tests)
const saving = { next: [] as Ingredient[], results: [] as Promise<unknown>[] };

// Lists the pantry's ingredient names, with a button that saves saving.next
function Probe() {
  const { pantry, isGuest, save } = usePantry();
  return (
    <div>
      <span data-testid="names">{pantry ? pantry.ingredients.map((i) => i.name).join(",") || "empty" : "none"}</span>
      <span data-testid="mode">{isGuest ? "guest" : "account"}</span>
      <button onClick={() => saving.results.push(save(saving.next))}>save</button>
    </div>
  );
}

/** Clicks save with these ingredients and returns what save resolved to */
async function saveVia(ingredients: Ingredient[]) {
  saving.next = ingredients;
  await userEvent.click(screen.getByText("save"));
  let result;
  await act(async () => {
    result = await saving.results.at(-1);
  });
  return result;
}

const renderProbe = () => render(<PantryProvider><Probe /></PantryProvider>);
const names = () => screen.getByTestId("names").textContent;
const stored = () => JSON.parse(localStorage.getItem(GUEST_PANTRY_KEY) ?? "[]");

beforeEach(() => {
  localStorage.clear();
  state.user = undefined;
  vi.clearAllMocks();
  actions.GetUserPantry.mockResolvedValue({ ingredients: [{ ingredientId: 1, name: "flour" }] });
  actions.MergeGuestPantry.mockResolvedValue(true);
});

describe("PantryProvider as a guest", () => {
  it("reads and saves the pantry in localStorage, without calling the server", async () => {
    localStorage.setItem(GUEST_PANTRY_KEY, JSON.stringify([egg]));
    renderProbe();
    expect(names()).toBe("egg");
    expect(screen.getByTestId("mode").textContent).toBe("guest");

    const result = await saveVia([egg, { ingredientId: 3, name: "milk", amount: 1 }]);
    expect(result).toMatchObject({ ok: true });
    expect(names()).toBe("egg,milk");
    expect(stored().map((i: Ingredient) => i.ingredientId)).toEqual([2, 3]);
    expect(UpdatePantry).not.toHaveBeenCalled();
    expect(actions.GetUserPantry).not.toHaveBeenCalled();
  });
});

describe("PantryProvider when logged in", () => {
  it("loads the account pantry", async () => {
    state.user = user;
    renderProbe();
    await waitFor(() => expect(names()).toBe("flour"));
    expect(actions.MergeGuestPantry).not.toHaveBeenCalled();
  });

  it("adds the guest pantry to the account, then clears it from the browser", async () => {
    localStorage.setItem(GUEST_PANTRY_KEY, JSON.stringify([egg]));
    state.user = user;
    renderProbe();
    await waitFor(() => expect(names()).toBe("flour"));
    expect(actions.MergeGuestPantry).toHaveBeenCalledWith([egg]);
    expect(localStorage.getItem(GUEST_PANTRY_KEY)).toBeNull();
  });

  it("keeps the guest pantry in the browser if the merge fails", async () => {
    localStorage.setItem(GUEST_PANTRY_KEY, JSON.stringify([egg]));
    state.user = user;
    actions.MergeGuestPantry.mockRejectedValue(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderProbe();
    await waitFor(() => expect(actions.MergeGuestPantry).toHaveBeenCalled());
    expect(stored()).toHaveLength(1);
  });

  it("saves to the account", async () => {
    state.user = user;
    UpdatePantry.mockResolvedValue({ ok: true, data: { ingredients: [egg] } });
    renderProbe();
    await waitFor(() => expect(names()).toBe("flour"));
    await saveVia([egg]);
    expect(UpdatePantry).toHaveBeenCalledWith({ ingredients: [egg] });
    expect(names()).toBe("egg");
    expect(localStorage.getItem(GUEST_PANTRY_KEY)).toBeNull();
  });

  it("stops showing the account pantry after logout", async () => {
    state.user = user;
    const { rerender } = renderProbe();
    await waitFor(() => expect(names()).toBe("flour"));
    state.user = undefined;
    rerender(<PantryProvider><Probe /></PantryProvider>);
    expect(names()).toBe("empty");
    expect(screen.getByTestId("mode").textContent).toBe("guest");
  });
});
