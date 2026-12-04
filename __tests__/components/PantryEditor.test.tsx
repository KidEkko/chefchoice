import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PantryEditor } from "@/components/pantry/PantryEditor";
import type { Pantry } from "@/utils/types";

const state = vi.hoisted(() => ({ pantry: undefined as Pantry | undefined, isGuest: false }));
// Stands in for PantryProvider's save, which picks the account or the browser
const UpdatePantry = vi.hoisted(() => vi.fn());

vi.mock("@/components/providers", () => ({
  usePantry: () => ({ pantry: state.pantry, save: UpdatePantry, isGuest: state.isGuest }),
}));

const ingredients = [
  { ingredientId: 1, name: "flour" },
  { ingredientId: 2, name: "egg" },
  { ingredientId: 3, name: "milk" },
];

beforeEach(() => {
  vi.clearAllMocks();
  state.isGuest = false;
  state.pantry = { ingredients: [{ ingredientId: 1, name: "flour", amount: 2 }, { ingredientId: 2, name: "egg", amount: 6 }] } as Pantry;
  UpdatePantry.mockImplementation(async (ingredients: Pantry["ingredients"]) => ({ ok: true, data: { ingredients } }));
});

const row = (name: string) => screen.getByText(name).closest("li")!;
const save = () => userEvent.click(screen.getByRole("button", { name: "Save Pantry" }));

describe("PantryEditor", () => {
  it("keeps a removed ingredient on screen, crossed out, until the pantry is saved", async () => {
    render(<PantryEditor ingredients={ingredients} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Egg" }));

    expect(screen.getByText("Egg")).toHaveClass("line-through");
    expect(within(row("Egg")).getByText("Removed · Save to Confirm")).toBeInTheDocument();
    expect(within(row("Egg")).getByRole("spinbutton", { name: "Egg amount" })).toBeDisabled();
    expect(screen.getByText(/1 to Remove When You Save/)).toBeInTheDocument();
    expect(screen.getByText(/Unsaved Changes/)).toBeInTheDocument();
    expect(UpdatePantry).not.toHaveBeenCalled();

    await save();
    expect(UpdatePantry).toHaveBeenCalledWith([expect.objectContaining({ ingredientId: 1 })]);
    expect(await screen.findByText("Pantry Saved!")).toBeInTheDocument();
  });

  it("undoes a removal", async () => {
    render(<PantryEditor ingredients={ingredients} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Egg" }));
    await userEvent.click(screen.getByRole("button", { name: "Undo removing Egg" }));
    expect(screen.getByText("Egg")).not.toHaveClass("line-through");
    await save();
    expect(UpdatePantry.mock.calls[0][0].map((i: { ingredientId: number }) => i.ingredientId)).toEqual([1, 2]);
  });

  it("Discard changes brings removed ingredients back", async () => {
    render(<PantryEditor ingredients={ingredients} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Egg" }));
    await userEvent.click(screen.getByRole("button", { name: "Discard Changes" }));
    expect(screen.queryByText("Removed · Save to Confirm")).not.toBeInTheDocument();
  });

  it("asks before saving with every ingredient removed", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<PantryEditor ingredients={ingredients} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Flour" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove Egg" }));
    await save();
    expect(confirm).toHaveBeenCalled();
    expect(UpdatePantry).not.toHaveBeenCalled();
  });

  it("starts a newly added ingredient at an amount of 1", async () => {
    render(<PantryEditor ingredients={ingredients} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Search ingredients to add" }), "mil");
    await userEvent.click(screen.getByRole("button", { name: /Milk/ }));
    expect(screen.getByRole("spinbutton", { name: "Milk amount" })).toHaveValue(1);
  });

  it("tells guests their pantry is saved in this browser only", () => {
    state.isGuest = true;
    render(<PantryEditor ingredients={ingredients} />);
    expect(screen.getByText(/saved in this browser only/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create an Account" })).toHaveAttribute("href", "/signup");
  });

  it("shows no guest note when logged in", () => {
    render(<PantryEditor ingredients={ingredients} />);
    expect(screen.queryByText(/saved in this browser only/)).not.toBeInTheDocument();
  });

  describe("add-ingredient search", () => {
    const box = () => screen.getByRole("textbox", { name: "Search ingredients to add" });

    it("closes the suggestions when clicking away, and reopens them on focus", async () => {
      render(<PantryEditor ingredients={ingredients} />);
      await userEvent.type(box(), "mil");
      expect(screen.getByRole("button", { name: /Milk/ })).toBeInTheDocument();

      await userEvent.click(document.body);
      expect(screen.queryByRole("button", { name: /Milk/ })).not.toBeInTheDocument();

      await userEvent.click(box());
      expect(screen.getByRole("button", { name: /Milk/ })).toBeInTheDocument();
    });

    it("closes the suggestions with Escape", async () => {
      render(<PantryEditor ingredients={ingredients} />);
      await userEvent.type(box(), "mil{Escape}");
      expect(screen.queryByRole("button", { name: /Milk/ })).not.toBeInTheDocument();
    });

    it("stays open while tabbing from the box into the suggestions", async () => {
      render(<PantryEditor ingredients={ingredients} />);
      await userEvent.type(box(), "mil");
      await userEvent.tab();
      expect(screen.getByRole("button", { name: /Milk/ })).toHaveFocus();
      await userEvent.keyboard("{Enter}");
      expect(screen.getByRole("spinbutton", { name: "Milk amount" })).toBeInTheDocument();
    });
  });
});
