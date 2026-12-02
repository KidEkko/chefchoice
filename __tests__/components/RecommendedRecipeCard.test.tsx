import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecommendedRecipeCard } from "@/components/recipe/RecommendedRecipeCard";
import type { Recipe } from "@/utils/types";

const recipe: Recipe = {
  recipeId: 5,
  name: "Tomato soup",
  createdBy: "chef",
  instructions: ["Simmer."],
  ingredients: [
    { ingredientId: 1, name: "tomato", cost: 1, amount: 4 },
    { ingredientId: 2, name: "water", cost: 0, amount: 1, unit: "l" },
    { ingredientId: 3, name: "cream", cost: 3 },
    { ingredientId: 4, name: "salt", cost: 0.05 },
  ],
  createdOn: new Date("2026-01-01"),
  sourceUrl: "",
  cookMinutes: 20,
  prepMinutes: 5,
  servings: 2,
  difficulty: "easy",
  dietaryTags: [],
};

async function openCard(ownedIds: number[]) {
  render(<RecommendedRecipeCard recipe={recipe} ownedIds={new Set(ownedIds)} />);
  await userEvent.setup().click(screen.getByRole("button", { name: /show details/i }));
}

describe("RecommendedRecipeCard costs", () => {
  it("totals what you still need and labels it as an estimate", async () => {
    await openCard([1]); // have tomato; need water, cream, salt
    expect(screen.getByText("About $3.05 to Buy")).toBeInTheDocument();
    expect(screen.getByText("(Rough Estimate)")).toBeInTheDocument();
  });

  it("shows prices with two decimals and hides $0 items like water", async () => {
    await openCard([1]);
    const needList = screen.getByRole("region", { name: /You Need/ });
    expect(within(needList).getByText(/· \$3\.00/)).toBeInTheDocument();
    expect(within(needList).getByText(/· \$0\.05/)).toBeInTheDocument();
    const waterRow = within(needList).getByText("Water").closest("li")!;
    expect(waterRow).not.toHaveTextContent("$");
  });

  it("shows no cost line when everything you need is free", async () => {
    await openCard([1, 3, 4]); // only water left
    expect(screen.queryByText(/to buy/)).not.toBeInTheDocument();
  });
});
