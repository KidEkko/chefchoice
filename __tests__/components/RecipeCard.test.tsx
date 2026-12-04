import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import type { Pantry, Recipe } from "@/utils/types";

const pantryState: { pantry: Pantry | undefined } = { pantry: undefined };
const favorites = vi.hoisted(() => ({ ids: new Set<number>(), toggle: (() => {}) as (id: number) => void }));

vi.mock("@/components/providers", () => ({
  usePantry: () => ({ pantry: pantryState.pantry, update: vi.fn() }),
  useFavorites: () => ({ isFavorite: (id: number) => favorites.ids.has(id), toggle: favorites.toggle }),
}));

const ingredient = (ingredientId: number, name: string) => ({ ingredientId, name });

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    recipeId: 12,
    name: "Shakshuka",
    createdBy: "chef",
    instructions: [],
    ingredients: [ingredient(1, "egg"), ingredient(2, "tomato"), ingredient(3, "onion"), ingredient(4, "cumin")],
    createdOn: new Date("2026-01-01"),
    sourceUrl: "",
    cookMinutes: 20,
    prepMinutes: 10,
    servings: 2,
    difficulty: "easy",
    dietaryTags: [],
    ...overrides,
  };
}

const setPantry = (ids: number[]) => {
  pantryState.pantry = { ingredients: ids.map((id) => ingredient(id, `p${id}`)) } as Pantry;
};

beforeEach(() => {
  pantryState.pantry = undefined;
  favorites.ids = new Set();
  favorites.toggle = vi.fn();
});

describe("RecipeCard", () => {
  it("shows the image when the recipe has one", () => {
    render(<RecipeCard recipe={makeRecipe({ imageUrl: "https://www.themealdb.com/images/media/meals/x.jpg" })} />);
    expect(screen.getByRole("img", { name: "Shakshuka" })).toBeInTheDocument();
  });

  it("shows a placeholder instead of an image when there's no imageUrl", () => {
    render(<RecipeCard recipe={makeRecipe()} />);
    expect(screen.queryByRole("img", { name: "Shakshuka" })).not.toBeInTheDocument();
  });

  it("shows metadata: author, total time, servings, difficulty", () => {
    render(<RecipeCard recipe={makeRecipe()} />);
    expect(screen.getByText("By chef")).toBeInTheDocument();
    expect(screen.getByText(/30 min/)).toBeInTheDocument();
    expect(screen.getByText("Easy")).toBeInTheDocument();
  });

  it("counts the ingredients the pantry has", () => {
    setPantry([1, 3, 99]);
    render(<RecipeCard recipe={makeRecipe()} />);
    expect(screen.getByText("2/4")).toBeInTheDocument();
    expect(screen.getByLabelText("2 of 4 ingredients owned")).toBeInTheDocument();
  });

  it("shows 0 owned with no pantry", () => {
    render(<RecipeCard recipe={makeRecipe()} />);
    expect(screen.getByText("0/4")).toBeInTheDocument();
  });

  it("handles a recipe with no ingredients", () => {
    render(<RecipeCard recipe={makeRecipe({ ingredients: [] })} />);
    expect(screen.getByText("0/0")).toBeInTheDocument();
  });

  it("collapses extra needed ingredients into a '+N more' chip", () => {
    render(<RecipeCard recipe={makeRecipe()} />);
    // 4 needed, 3 shown alphabetically (cumin, egg, onion) + "+1 More"
    expect(screen.getByText("Cumin")).toBeInTheDocument();
    expect(screen.getByText("Onion")).toBeInTheDocument();
    expect(screen.queryByText("Tomato")).not.toBeInTheDocument();
    expect(screen.getByText("+1 More")).toBeInTheDocument();
  });

  it("links to the recipe, passing pantry ingredient ids along", () => {
    setPantry([1, 3]);
    render(<RecipeCard recipe={makeRecipe()} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/recipes/12?ingredientIds=1,3");
  });

  it("links without a query string when the pantry is empty", () => {
    render(<RecipeCard recipe={makeRecipe()} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/recipes/12");
  });

  describe("with searched ingredients", () => {
    it("shows searched chips first, all of them, plus a separate searched count", () => {
      setPantry([1]);
      render(<RecipeCard recipe={makeRecipe()} searchedIds={new Set([2, 4, 77])} />);
      // Recipe has tomato (2) and cumin (4) of the 3 searched ids
      expect(screen.getByText("Uses 2 of 3 Searched Ingredients")).toBeInTheDocument();
      const chips = screen.getAllByText(/^(Cumin|Tomato|Egg|Onion)$/).map((el) => el.textContent);
      expect(chips.slice(0, 2)).toEqual(["Cumin", "Tomato"]);
    });

    it("doesn't show a searched ingredient twice", () => {
      setPantry([2]);
      render(<RecipeCard recipe={makeRecipe()} searchedIds={new Set([2])} />);
      expect(screen.getAllByText("Tomato")).toHaveLength(1);
    });

    it("still counts searched ingredients toward the pantry total", () => {
      setPantry([1, 2]);
      render(<RecipeCard recipe={makeRecipe()} searchedIds={new Set([2])} />);
      expect(screen.getByText("2/4")).toBeInTheDocument();
    });

    it("fills a searched chip only when it's in the pantry", () => {
      setPantry([2]);
      render(<RecipeCard recipe={makeRecipe()} searchedIds={new Set([2, 3])} />);
      expect(screen.getByText("Tomato").className).toContain("bg-chart-2 ");
      expect(screen.getByText("Onion").className).toContain("border-dashed");
    });

    it("shows no searched count without a search", () => {
      render(<RecipeCard recipe={makeRecipe()} />);
      expect(screen.queryByText(/searched/)).not.toBeInTheDocument();
    });
  });

  describe("favorite heart", () => {
    const heart = () => screen.getByRole("button", { name: "Favorite Shakshuka" });

    it("is unpressed for a recipe that isn't a favorite, and pressed for one that is", () => {
      const { unmount } = render(<RecipeCard recipe={makeRecipe()} />);
      expect(heart()).toHaveAttribute("aria-pressed", "false");
      unmount();
      favorites.ids = new Set([12]);
      render(<RecipeCard recipe={makeRecipe()} />);
      expect(heart()).toHaveAttribute("aria-pressed", "true");
    });

    it("explains itself in a tooltip", async () => {
      render(<RecipeCard recipe={makeRecipe()} />);
      act(() => heart().focus());
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Add to Favorites");
    });

    it("toggles the favorite, and isn't inside the card's link", async () => {
      render(<RecipeCard recipe={makeRecipe()} />);
      await userEvent.click(heart());
      expect(favorites.toggle).toHaveBeenCalledWith(12);
      // A button inside <a> is invalid HTML and would also follow the link on click
      expect(heart().closest("a")).toBeNull();
    });
  });
});
