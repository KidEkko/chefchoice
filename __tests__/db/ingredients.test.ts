// Runs the ingredient SQL against the Neon test branch (see __tests__/setup/db.ts)
import { afterAll, describe, expect, it } from "vitest";
import { sql } from "@/lib/db";
import { GetIngredients, ResolveIngredientNames, WithCanonicalIngredients, WithExistingIngredientIds } from "@/utils/queries/ingredient";
import type { Ingredient } from "@/utils/types";

const PREFIX = `zz_test_${Date.now().toString(36)}_`;

afterAll(async () => {
  await sql`DELETE FROM ingredients WHERE name LIKE ${PREFIX + "%"}`;
});

async function ingredientId(name: string): Promise<number> {
  const [row] = await sql`SELECT ingredient_id FROM ingredients WHERE name = ${name}`;
  return row.ingredient_id;
}

describe("ResolveIngredientNames", () => {
  it("matches an existing ingredient by exact name, ignoring case and spaces", async () => {
    const flourId = await ingredientId("flour");
    const resolved = await ResolveIngredientNames(["  FLOUR "]);
    expect(resolved.get("flour")).toEqual({ id: flourId, name: "flour" });
  });

  it("matches through the alias table", async () => {
    const [alias] = await sql`SELECT a.alias, a.ingredient_id, i.name FROM ingredient_aliases a
      JOIN ingredients i USING (ingredient_id) ORDER BY a.alias LIMIT 1`;
    const resolved = await ResolveIngredientNames([alias.alias]);
    expect(resolved.get(alias.alias)).toEqual({ id: alias.ingredient_id, name: alias.name });
  });

  it("inserts an unknown name once, and finds it the second time", async () => {
    const name = `${PREFIX}dragonfruit`;
    const first = await ResolveIngredientNames([name]);
    const second = await ResolveIngredientNames([name.toUpperCase()]);

    expect(first.get(name)?.name).toBe(name);
    expect(second.get(name)?.id).toBe(first.get(name)?.id);
    const [{ count }] = await sql`SELECT count(*)::int AS count FROM ingredients WHERE name = ${name}`;
    expect(count).toBe(1);
  });

  it("handles known, aliased, new, blank and repeated names in one call", async () => {
    const newName = `${PREFIX}yuzu`;
    const resolved = await ResolveIngredientNames(["flour", "all purpose flour", newName, newName, "", "   "]);
    expect([...resolved.keys()].sort()).toEqual(["all purpose flour", "flour", newName].sort());
    expect(resolved.get("all purpose flour")?.id).toBe(resolved.get("flour")?.id);
  });

  it("does nothing for an empty list", async () => {
    expect((await ResolveIngredientNames([])).size).toBe(0);
  });
});

describe("WithCanonicalIngredients", () => {
  it("merges an alias and its canonical name into one entry", async () => {
    const result = await WithCanonicalIngredients([
      { name: "flour", amount: 2, unit: "cup" } as Ingredient,
      { name: "All Purpose Flour", amount: 1, unit: "tbsp" } as Ingredient,
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ ingredientId: await ingredientId("flour"), name: "flour", note: "+ 1 tbsp" });
  });
});

describe("WithExistingIngredientIds", () => {
  it("keeps real ids, drops made-up ones, and never inserts", async () => {
    const flourId = await ingredientId("flour");
    const [{ max }] = await sql`SELECT max(ingredient_id)::int AS max FROM ingredients`;
    const before = await sql`SELECT count(*)::int AS count FROM ingredients`;

    const result = await WithExistingIngredientIds([
      { ingredientId: flourId, name: "whatever" },
      { ingredientId: max + 1000, name: "ghost" },
    ]);

    expect(result).toEqual([{ ingredientId: flourId, name: "flour" }]);
    expect(await sql`SELECT count(*)::int AS count FROM ingredients`).toEqual(before);
  });
});

describe("ingredient costs", () => {
  it("every ingredient has a non-negative cost (set by scripts/applyIngredientCosts.ts)", async () => {
    const [{ missing, negative }] = await sql`SELECT count(*) FILTER (WHERE cost IS NULL)::int AS missing,
      count(*) FILTER (WHERE cost < 0)::int AS negative FROM ingredients WHERE name NOT LIKE ${PREFIX + "%"}`;
    expect({ missing, negative }).toEqual({ missing: 0, negative: 0 });
  });

  it("GetIngredients returns cost as a number, not a numeric string", async () => {
    const flour = (await GetIngredients()).find((i) => i.name === "flour");
    expect(typeof flour?.cost).toBe("number");
  });
});
