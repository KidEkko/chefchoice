import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetSql, sqlMatching, whenSql } from "../mocks/sql";
import { jsonRequest } from "./helpers";
import { POST as recommend } from "@/app/api/recommendRecipes/route";

vi.mock("@/lib/db", () => import("../mocks/sql"));

const recipeRow = (id: number) => ({
  recipe_id: id, name: `Recipe ${id}`, username: "chef", instructions: [], ingredients: [],
  source_url: "", servings: 2, prep_minutes: 5, cook_minutes: 10, difficulty: "easy",
});

beforeEach(resetSql);

describe("POST /api/recommendRecipes", () => {
  it("returns [] for a body that isn't an array", async () => {
    const res = await recommend(jsonRequest({ ids: [1] }));
    expect(await res.json()).toEqual([]);
    expect(sqlMatching(/recipe/i)).toHaveLength(0);
  });

  it("ignores ids that aren't numbers", async () => {
    whenSql(/FILTER \(WHERE rti.ingredient_id = ANY/, []);
    await recommend(jsonRequest([1, "2", null, 3]));
    expect(sqlMatching(/FILTER/)[0].values).toEqual([[1, 3]]);
  });

  it("falls back to the default list when no ids are valid", async () => {
    whenSql(/ingredient_count DESC/, [{ recipe_id: 4 }]);
    whenSql(/r.recipe_id = ANY/, [recipeRow(4)]);
    const res = await recommend(jsonRequest(["a", "b"]));
    expect((await res.json()).map((r: { recipeId: number }) => r.recipeId)).toEqual([4]);
    expect(sqlMatching(/FILTER/)).toHaveLength(0);
  });

  it("returns [] when nothing matches", async () => {
    whenSql(/FILTER/, []);
    const res = await recommend(jsonRequest([1]));
    expect(await res.json()).toEqual([]);
  });

  it("keeps the ranking order even when the details query returns rows shuffled", async () => {
    whenSql(/FILTER/, [
      { recipe_id: 30, matched: 3, total: 3 },
      { recipe_id: 10, matched: 2, total: 3 },
      { recipe_id: 20, matched: 1, total: 4 },
    ]);
    whenSql(/r.recipe_id = ANY/, [recipeRow(10), recipeRow(20), recipeRow(30)]);

    const res = await recommend(jsonRequest([1, 2, 3]));
    expect((await res.json()).map((r: { recipeId: number }) => r.recipeId)).toEqual([30, 10, 20]);
  });

  it("keeps the default list's order too", async () => {
    whenSql(/ingredient_count DESC/, [{ recipe_id: 2 }, { recipe_id: 1 }]);
    whenSql(/r.recipe_id = ANY/, [recipeRow(1), recipeRow(2)]);
    const res = await recommend(jsonRequest([]));
    expect((await res.json()).map((r: { recipeId: number }) => r.recipeId)).toEqual([2, 1]);
  });
});
