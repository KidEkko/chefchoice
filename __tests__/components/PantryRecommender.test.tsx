import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PantryRecommender } from "@/components/pantry/PantryRecommender";
import type { Pantry } from "@/utils/types";

const state = vi.hoisted(() => ({ pantry: undefined as Pantry | undefined }));

vi.mock("@/components/providers", () => ({ usePantry: () => ({ pantry: state.pantry, update: vi.fn() }) }));
vi.mock("@/utils/api/endpoints", () => ({ RecommendRecipes: vi.fn() }));

const ingredients = [
  { ingredientId: 1, name: "flour" },
  { ingredientId: 2, name: "egg" },
];

describe("PantryRecommender", () => {
  // The pantry is fetched client-side after mount, so it starts undefined and arrives later
  it("shows the pantry section once the pantry loads after mount", () => {
    state.pantry = undefined;
    const { rerender } = render(<PantryRecommender ingredients={ingredients} />);
    expect(screen.queryByRole("region", { name: "Your pantry" })).not.toBeInTheDocument();

    state.pantry = { ingredients: [{ ingredientId: 2, name: "egg" }] } as Pantry;
    rerender(<PantryRecommender ingredients={ingredients} />);

    const section = screen.getByRole("region", { name: "Your pantry" });
    expect(section).toHaveTextContent(/egg/i);
    expect(section).not.toHaveTextContent(/flour/i);
  });

  const checkbox = (name: RegExp) => screen.getByRole("checkbox", { name });

  it("pre-selects pantry ingredients once the pantry loads", () => {
    state.pantry = undefined;
    const { rerender } = render(<PantryRecommender ingredients={ingredients} />);
    expect(checkbox(/egg/i)).not.toBeChecked();

    state.pantry = { ingredients: [{ ingredientId: 2, name: "egg" }] } as Pantry;
    rerender(<PantryRecommender ingredients={ingredients} />);
    expect(checkbox(/egg/i)).toBeChecked();
    expect(checkbox(/flour/i)).not.toBeChecked();
    expect(screen.getByRole("button", { name: /Find recipes \(1 selected\)/ })).toBeEnabled();
  });

  it("keeps what was picked before the pantry arrived", async () => {
    state.pantry = undefined;
    const { rerender } = render(<PantryRecommender ingredients={ingredients} />);
    await userEvent.click(checkbox(/flour/i));

    state.pantry = { ingredients: [{ ingredientId: 2, name: "egg" }] } as Pantry;
    rerender(<PantryRecommender ingredients={ingredients} />);
    expect(checkbox(/flour/i)).toBeChecked();
    expect(checkbox(/egg/i)).toBeChecked();
  });

  it("re-selects the whole pantry with one button, even while searching", async () => {
    state.pantry = { ingredients: [{ ingredientId: 2, name: "egg" }] } as Pantry;
    render(<PantryRecommender ingredients={ingredients} />);
    const selectPantry = screen.getByRole("button", { name: "Select pantry" });
    expect(selectPantry).toBeDisabled(); // already pre-selected

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(checkbox(/egg/i)).not.toBeChecked();
    await userEvent.type(screen.getByRole("searchbox", { name: "Search ingredients" }), "flour");
    await userEvent.click(selectPantry);
    await userEvent.clear(screen.getByRole("searchbox", { name: "Search ingredients" }));
    expect(checkbox(/egg/i)).toBeChecked();
    expect(checkbox(/flour/i)).not.toBeChecked();
  });

  it("hides the pantry button for users without a pantry", () => {
    state.pantry = undefined;
    render(<PantryRecommender ingredients={ingredients} />);
    expect(screen.queryByRole("button", { name: "Select pantry" })).not.toBeInTheDocument();
  });
});
