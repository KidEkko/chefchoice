import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import type { Pantry, Recipe } from "@/utils/types";

const pantryState: { pantry: Pantry | undefined } = { pantry: undefined };

vi.mock("@/components/providers", () => ({
  usePantry: () => ({ pantry: pantryState.pantry, update: vi.fn() }),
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
    // 4 needed, 3 shown alphabetically (cumin, egg, onion) + "+1 more"
    expect(screen.getByText("Cumin")).toBeInTheDocument();
    expect(screen.getByText("Onion")).toBeInTheDocument();
    expect(screen.queryByText("Tomato")).not.toBeInTheDocument();
    expect(screen.getByText("+1 more")).toBeInTheDocument();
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
});
