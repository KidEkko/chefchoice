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

  it.each(["newest", "oldest", "a-z", "z-a", "most_ingredients", "fewest_ingredients"])(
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

  it("sorts z-a", async () => {
    const names = (await loadPage({ sort: "z-a" })).recipes.map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)));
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

describe("/recipes name search", () => {
  it("finds names containing the text, ignoring case", async () => {
    const [{ name }] = await sql`SELECT name FROM recipes WHERE NOT is_deleted ORDER BY recipe_id LIMIT 1`;
    const word = (name as string).split(" ")[0];
    const props = await loadPage({ q: word.toUpperCase() });
    const [{ count }] = await sql`
      SELECT count(*)::int AS count FROM recipes WHERE NOT is_deleted AND name ILIKE ${"%" + word + "%"}`;
    expect(props.totalRecipes).toBe(count);
    expect(props.recipes.some((r) => r.name === name)).toBe(true);
    expect(props.recipes.every((r) => r.name.toLowerCase().includes(word.toLowerCase()))).toBe(true);
  });

  it("treats % and _ as plain characters, not wildcards", async () => {
    // Unescaped, "%" would match every recipe
    for (const q of ["%", "_", "\\"]) expect((await loadPage({ q })).totalRecipes).toBe(0);
  });

  it("combines with the ingredient filter", async () => {
    const [{ recipe_id, name, ingredient_id }] = await sql`
      SELECT r.recipe_id, r.name, rti.ingredient_id FROM recipes r
      JOIN recipe_to_ingredients rti USING (recipe_id) WHERE NOT r.is_deleted ORDER BY r.recipe_id LIMIT 1`;
    const props = await loadPage({ q: name, ing: String(ingredient_id) });
    expect(props.recipes.map((r) => r.recipeId)).toContain(recipe_id);
    expect(props.recipes.every((r) => r.name.toLowerCase().includes((name as string).toLowerCase()))).toBe(true);
  });
});

describe("/recipes ingredient filter", () => {
  // The pair of ingredients that share the most recipes, so results include recipes with both (2 matches)
  // and plenty with only one to rank below them
  async function pickIngredients(): Promise<number[]> {
    const rows = await sql`
      WITH pairs AS (
        SELECT a.ingredient_id AS a, b.ingredient_id AS b, count(*) AS n
        FROM recipe_to_ingredients a JOIN recipe_to_ingredients b
          ON a.recipe_id = b.recipe_id AND a.ingredient_id < b.ingredient_id
        GROUP BY 1, 2 ORDER BY n DESC LIMIT 1
      )
      SELECT a, b FROM pairs`;
    return [rows[0].a, rows[0].b];
  }

  const matches = (recipe: Recipe, ids: number[]) =>
    new Set(recipe.ingredients.filter((i) => ids.includes(i.ingredientId)).map((i) => i.ingredientId)).size;

  it("keeps recipes using ANY chosen ingredient, with a total that matches", async () => {
    const ids = await pickIngredients();
    const props = await loadPage({ ing: ids.join(",") });
    const [{ count }] = await sql`
      SELECT count(DISTINCT r.recipe_id)::int AS count FROM recipes r
      JOIN recipe_to_ingredients rti USING (recipe_id)
      WHERE NOT r.is_deleted AND rti.ingredient_id = ANY(${ids}::int[])`;
    expect(props.totalRecipes).toBe(count);
    expect(props.recipes.length).toBeGreaterThan(0);
    expect(props.recipes.every((r) => matches(r, ids) > 0)).toBe(true);
  });

  it("ranks recipes with more matching ingredients first, across every page", async () => {
    const ids = await pickIngredients();
    const first = await loadPage({ ing: ids.join(",") });
    const pages = await Promise.all(
      Array.from({ length: first.totalPages }, (_, i) => loadPage({ ing: ids.join(","), page: String(i + 1) })),
    );
    const all = pages.flatMap((p) => p.recipes);
    // Each recipe shows up once, and match counts never go up from one recipe to the next
    expect(new Set(all.map((r) => r.recipeId)).size).toBe(first.totalRecipes);
    const counts = all.map((r) => matches(r, ids));
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts[0]).toBe(2);
  });

  it("uses the chosen sort to break ties between equal match counts", async () => {
    const ids = await pickIngredients();
    const props = await loadPage({ ing: ids.join(","), sort: "a-z" });
    const top = props.recipes.filter((r) => matches(r, ids) === 2).map((r) => r.name);
    expect(top).toEqual([...top].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("combines with the difficulty filter", async () => {
    const ids = await pickIngredients();
    const props = await loadPage({ ing: ids.join(","), difficulty: "easy" });
    expect(props.recipes.every((r) => r.difficulty === "easy" && matches(r, ids) > 0)).toBe(true);
  });

  it("returns nothing for an id no recipe uses, and ignores junk ids", async () => {
    expect((await loadPage({ ing: "2000000000" })).totalRecipes).toBe(0);
    const [{ count }] = await sql`SELECT count(*)::int AS count FROM recipes WHERE NOT is_deleted`;
    expect((await loadPage({ ing: "abc,-1;DROP TABLE recipes" })).totalRecipes).toBe(count);
  });

  it("offers only ingredients that some recipe uses", async () => {
    const { GetRecipeIngredients } = await import("@/utils/queries/ingredient");
    const offered = await GetRecipeIngredients();
    const [{ count }] = await sql`
      SELECT count(DISTINCT rti.ingredient_id)::int AS count FROM recipe_to_ingredients rti
      JOIN recipes r USING (recipe_id) WHERE NOT r.is_deleted`;
    expect(offered).toHaveLength(count);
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

  it("returns the 10 newest recipes when nothing is selected", async () => {
    const results = await post([]);
    const newest = await sql`
      SELECT recipe_id FROM recipes WHERE NOT is_deleted ORDER BY created_on DESC, recipe_id DESC LIMIT 10`;
    expect(results.map((r) => r.recipeId)).toEqual(newest.map((r) => r.recipe_id));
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
