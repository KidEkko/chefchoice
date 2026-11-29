// Runs the recipe list and recommendation SQL against the Neon test branch (read-only)
import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { sql } from "@/lib/db";
import RecipesPage from "@/app/recipes/page";
import { RECIPES_PER_PAGE } from "@/app/recipes/params";
import { POST as recommend } from "@/app/api/recommendRecipes/route";
import type { Recipe } from "@/utils/types";
import { CANONICAL_UNITS, normalizeAmount } from "@/utils/units";

vi.spyOn(console, "time").mockImplementation(() => {});
vi.spyOn(console, "timeEnd").mockImplementation(() => {});

interface DisplayProps {
  recipes: Recipe[];
  currentPage: number;
  totalPages: number;
  totalRecipes: number;
}

// RecipesPage is an async Server Component; calling it runs the queries and returns the
// <RecipesDisplay> element, whose props are what we check
async function loadPage(params: Record<string, string>): Promise<DisplayProps> {
  const element = (await RecipesPage({ searchParams: Promise.resolve(params) })) as ReactElement<DisplayProps>;
  return element.props;
}

describe("/recipes page queries", () => {
  it("returns a full first page and a total that matches the table", async () => {
    const [{ count }] = await sql`SELECT count(*)::int AS count FROM recipes WHERE NOT is_deleted`;
    const props = await loadPage({});
    expect(props.totalRecipes).toBe(count);
    expect(props.totalPages).toBe(Math.ceil(count / RECIPES_PER_PAGE));
    expect(props.recipes).toHaveLength(Math.min(count, RECIPES_PER_PAGE));
  });

  it.each(["newest", "oldest", "a-z", "most_ingredients", "fewest_ingredients"])(
    "walking every page with sort=%s shows each recipe exactly once",
    async (sort) => {
      const first = await loadPage({ sort });
      const pages = await Promise.all(
        Array.from({ length: first.totalPages }, (_, i) => loadPage({ sort, page: String(i + 1) })),
      );
      const ids = pages.flatMap((p) => p.recipes.map((r) => r.recipeId));
      expect(ids).toHaveLength(first.totalRecipes);
      expect(new Set(ids).size).toBe(first.totalRecipes);
    },
  );

  it("survives a bad page number (used to throw on NaN / negative OFFSET)", async () => {
    for (const page of ["abc", "0", "-3"]) {
      const props = await loadPage({ page });
      expect(props.currentPage).toBe(1);
      expect(props.recipes.length).toBeGreaterThan(0);
    }
  });

  it("returns no recipes past the last page", async () => {
    expect((await loadPage({ page: "9999" })).recipes).toEqual([]);
  });

  it("sorts a-z", async () => {
    const names = (await loadPage({ sort: "a-z" })).recipes.map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("sorts by most ingredients", async () => {
    const counts = (await loadPage({ sort: "most_ingredients" })).recipes.map((r) => r.ingredients.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("filters by difficulty", async () => {
    const props = await loadPage({ difficulty: "hard" });
    const [{ count }] = await sql`SELECT count(*)::int AS count FROM recipes WHERE NOT is_deleted AND difficulty = 'hard'`;
    expect(props.totalRecipes).toBe(count);
    expect(props.recipes.every((r) => r.difficulty === "hard")).toBe(true);
  });

  it("ignores an injected sort", async () => {
    const props = await loadPage({ sort: "r.name; DROP TABLE recipes; --" });
    expect(props.recipes.length).toBeGreaterThan(0);
  });
});

describe("POST /api/recommendRecipes", () => {
  const post = async (ids: unknown) => {
    const res = await recommend(new Request("http://localhost/api/recommendRecipes", { method: "POST", body: JSON.stringify(ids) }));
    expect(res.status).toBe(200);
    return (await res.json()) as Recipe[];
  };

  it("ranks recipes by the share of their ingredients you have, best first", async () => {
    // Use every ingredient of one recipe plus a few common ones, so there's a spread of match rates
    const [target] = await sql`SELECT recipe_id FROM recipes WHERE NOT is_deleted ORDER BY recipe_id LIMIT 1`;
    const rows = await sql`SELECT DISTINCT ingredient_id FROM recipe_to_ingredients WHERE recipe_id = ${target.recipe_id}`;
    const ids = rows.map((r) => r.ingredient_id as number);

    const results = await post(ids);
    expect(results.length).toBeGreaterThan(1);
    expect(results.length).toBeLessThanOrEqual(10);

    const have = new Set(ids);
    const score = (r: Recipe) => r.ingredients.filter((i) => have.has(i.ingredientId)).length / r.ingredients.length;
    const scores = results.map(score);

    expect(scores[0]).toBe(1);
    expect(results.map((r) => r.recipeId)).toContain(target.recipe_id);
    // Non-increasing: this fails if the details query's row order leaks through
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeLessThanOrEqual(scores[i - 1]);
  });

  it("returns default recipes, most ingredients first, when nothing is selected", async () => {
    const results = await post([]);
    expect(results).toHaveLength(10);
    const counts = results.map((r) => r.ingredients.length);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("returns ingredient costs as numbers", async () => {
    const [first] = await post([]);
    expect(first.ingredients.every((i) => typeof i.cost === "number")).toBe(true);
  });

  it("returns [] for an ingredient no recipe uses", async () => {
    expect(await post([2_000_000_000])).toEqual([]);
  });
});

describe("recipe_to_ingredients data", () => {
  // Kept clean by scripts/normalizeUnits.ts
  it("uses only canonical units", async () => {
    const rows = await sql`SELECT DISTINCT unit FROM recipe_to_ingredients WHERE unit <> ''`;
    expect(rows.map((r) => r.unit).filter((u) => !CANONICAL_UNITS.has(u))).toEqual([]);
  });

  it("has no unicode fractions in amounts", async () => {
    const rows = await sql`SELECT DISTINCT amount FROM recipe_to_ingredients`;
    expect(rows.map((r) => r.amount).filter((a) => a !== normalizeAmount(a))).toEqual([]);
  });
});
