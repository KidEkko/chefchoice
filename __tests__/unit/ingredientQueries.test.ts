import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetSql, sqlMatching, whenSql } from "@/__tests__/mocks/sql";
import { WithCanonicalIngredients, WithExistingIngredientIds } from "@/utils/queries/ingredient";
import type { Ingredient } from "@/utils/types";

vi.mock("@/lib/db", () => import("../mocks/sql"));

beforeEach(resetSql);

const ing = (fields: Partial<Ingredient>) => fields as Ingredient;

describe("WithExistingIngredientIds", () => {
  beforeEach(() => {
    whenSql(/FROM ingredients WHERE ingredient_id = ANY/, [
      { ingredient_id: 1, name: "flour" },
      { ingredient_id: 2, name: "egg" },
    ]);
  });

  it("keeps known ids and replaces the submitted name with the stored one", async () => {
    const result = await WithExistingIngredientIds([ing({ ingredientId: 2, name: "EGGZ", amount: 3 })]);
    expect(result).toEqual([{ ingredientId: 2, name: "egg", amount: 3 }]);
  });

  it("drops ids that don't exist", async () => {
    const result = await WithExistingIngredientIds([ing({ ingredientId: 1 }), ing({ ingredientId: 999 })]);
    expect(result.map((i) => i.ingredientId)).toEqual([1]);
  });

  it("drops repeated ids, keeping the first entry", async () => {
    const result = await WithExistingIngredientIds([
      ing({ ingredientId: 1, amount: 1 }),
      ing({ ingredientId: 1, amount: 2 }),
    ]);
    expect(result).toEqual([{ ingredientId: 1, name: "flour", amount: 1 }]);
  });

  it("accepts numeric strings and ignores non-integer ids", async () => {
    const result = await WithExistingIngredientIds([
      ing({ ingredientId: "2" as unknown as number }),
      ing({ ingredientId: "abc" as unknown as number }),
      ing({ ingredientId: 1.5 }),
    ]);
    expect(result.map((i) => i.ingredientId)).toEqual([2]);
    expect(sqlMatching(/ANY/)[0].values[0]).toEqual([2]);
  });

  it("skips the query entirely when there are no usable ids", async () => {
    expect(await WithExistingIngredientIds([ing({ name: "no id" })])).toEqual([]);
    expect(sqlMatching(/ingredients/)).toHaveLength(0);
  });
});

describe("WithCanonicalIngredients", () => {
  beforeEach(() => {
    // What ResolveIngredientNames' query returns: one row per distinct normalized input
    whenSql(/WITH input AS/, [
      { input: "egg", id: 2, name: "egg" },
      { input: "eggs", id: 2, name: "egg" },
      { input: "plain flour", id: 1, name: "flour" },
      { input: "saffron", id: 50, name: "saffron" },
    ]);
  });

  it("resolves names to canonical ids, case- and whitespace-insensitively", async () => {
    const result = await WithCanonicalIngredients([ing({ name: "  Plain Flour ", amount: 2, unit: "cup" })]);
    expect(result).toEqual([{ ingredientId: 1, name: "flour", amount: 2, unit: "cup" }]);
  });

  it("sends the raw names to the resolver query", async () => {
    await WithCanonicalIngredients([ing({ name: "Eggs" }), ing({ name: "saffron" })]);
    expect(sqlMatching(/WITH input AS/)[0].values[0]).toEqual(["Eggs", "saffron"]);
  });

  it("merges entries that resolve to the same ingredient, moving extras into the note", async () => {
    const result = await WithCanonicalIngredients([
      ing({ name: "egg", amount: 2, note: "beaten" }),
      ing({ name: "eggs", amount: 1, unit: "large" }),
    ]);
    expect(result).toEqual([{ ingredientId: 2, name: "egg", amount: 2, note: "beaten; + 1 large" }]);
  });

  it("starts a note when the first entry had none", async () => {
    const result = await WithCanonicalIngredients([ing({ name: "egg", amount: 2 }), ing({ name: "eggs", amount: 1 })]);
    expect(result[0].note).toBe("+ 1");
  });

  it("drops blank and unresolved names", async () => {
    const result = await WithCanonicalIngredients([ing({ name: "   " }), ing({ name: "unknown" }), ing({ name: "saffron" })]);
    expect(result.map((i) => i.name)).toEqual(["saffron"]);
  });
});
