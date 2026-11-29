import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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
});
