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
    expect(screen.queryByRole("region", { name: "Your Pantry" })).not.toBeInTheDocument();

    state.pantry = { ingredients: [{ ingredientId: 2, name: "egg" }] } as Pantry;
    rerender(<PantryRecommender ingredients={ingredients} />);

    const section = screen.getByRole("region", { name: "Your Pantry" });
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
    expect(screen.getByRole("button", { name: /Find Recipes \(1 Selected\)/ })).toBeEnabled();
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

  it("flips between Deselect pantry and Select pantry, working even while searching", async () => {
    state.pantry = { ingredients: [{ ingredientId: 2, name: "egg" }] } as Pantry;
    render(<PantryRecommender ingredients={ingredients} />);
    await userEvent.click(checkbox(/flour/i));

    // Pantry is pre-selected, so the button offers to deselect it, leaving other picks alone
    await userEvent.click(screen.getByRole("button", { name: "Deselect Pantry" }));
    expect(checkbox(/egg/i)).not.toBeChecked();
    expect(checkbox(/flour/i)).toBeChecked();

    const search = screen.getByRole("searchbox", { name: "Search ingredients" });
    await userEvent.type(search, "flour");
    await userEvent.click(screen.getByRole("button", { name: "Select Pantry" }));
    await userEvent.clear(search);
    expect(checkbox(/egg/i)).toBeChecked();
    expect(screen.getByRole("button", { name: "Deselect Pantry" })).toBeInTheDocument();
  });

  it("can search with nothing selected, and says the newest recipes will be shown", async () => {
    state.pantry = undefined;
    const { RecommendRecipes } = await import("@/utils/api/endpoints");
    vi.mocked(RecommendRecipes).mockResolvedValue({ ok: true, data: [] } as never);
    render(<PantryRecommender ingredients={ingredients} />);
    const button = screen.getByRole("button", { name: "Let's Find Something Good" });
    expect(button).toBeEnabled();
    expect(screen.getByText(/show you our newest recipes/)).toBeInTheDocument();
    await userEvent.click(button);
    expect(RecommendRecipes).toHaveBeenCalledWith([]);
    expect(await screen.findByRole("heading", { name: "Newest Recipes" })).toBeInTheDocument();
  });

  it("hides the pantry button for users without a pantry", () => {
    state.pantry = undefined;
    render(<PantryRecommender ingredients={ingredients} />);
    expect(screen.queryByRole("button", { name: "Select Pantry" })).not.toBeInTheDocument();
  });
});
