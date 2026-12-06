import { describe, expect, it } from "vitest";
import {
  containsPattern,
  MAX_FILTER_INGREDIENTS,
  MAX_SEARCH_LENGTH,
  parseIngredientIds,
  parseRecipeListParams,
} from "@/app/recipes/params";
import { RECIPES_PER_PAGE, SORT_CLAUSES, SORT_OPTIONS } from "@/utils/params";

describe("parseRecipeListParams", () => {
  it("uses defaults when nothing is given", () => {
    expect(parseRecipeListParams({})).toEqual({
      page: 1,
      offset: 0,
      sort: "newest",
      sortClause: SORT_CLAUSES.newest,
      difficulty: "all",
      ingredientIds: [],
      search: "",
    });
  });

  it("computes the offset from the page", () => {
    expect(parseRecipeListParams({ page: "3" }).offset).toBe(2 * RECIPES_PER_PAGE);
  });

  it.each(["abc", "0", "-2", "", "NaN", "Infinity"])("treats page=%j as page 1", (page) => {
    const parsed = parseRecipeListParams({ page });
    expect(parsed.page).toBe(1);
    expect(parsed.offset).toBe(0);
  });

  it("truncates a fractional page", () => {
    expect(parseRecipeListParams({ page: "2.7" }).page).toBe(2);
  });

  it.each(SORT_OPTIONS)("maps sort=%s to its fixed clause", (sort) => {
    const parsed = parseRecipeListParams({ sort });
    expect(parsed.sort).toBe(sort);
    expect(parsed.sortClause).toBe(SORT_CLAUSES[sort]);
  });

  // The sql.unsafe call in app/recipes/page.tsx relies on this: request text never becomes the clause
  it.each([
    "r.name; DROP TABLE users; --",
    "r.name ASC",
    "NEWEST",
    "constructor",
    "__proto__",
  ])("falls back to newest for an unknown sort %j", (sort) => {
    const parsed = parseRecipeListParams({ sort });
    expect(parsed.sort).toBe("newest");
    expect(parsed.sortClause).toBe(SORT_CLAUSES.newest);
  });

  it("only ever produces clauses from the fixed table", () => {
    const allowed = new Set(Object.values(SORT_CLAUSES));
    for (const sort of [...SORT_OPTIONS, "x", "' OR 1=1", undefined]) {
      expect(allowed.has(parseRecipeListParams({ sort }).sortClause)).toBe(true);
    }
  });

  it("ends every clause with a unique tiebreaker so pages are stable", () => {
    for (const clause of Object.values(SORT_CLAUSES)) expect(clause).toMatch(/r\.recipe_id (ASC|DESC)$/);
  });

  it("keeps known difficulties and drops unknown ones", () => {
    expect(parseRecipeListParams({ difficulty: "hard" }).difficulty).toBe("hard");
    expect(parseRecipeListParams({ difficulty: "impossible" }).difficulty).toBe("all");
  });
});

describe("parseIngredientIds", () => {
  it("reads a comma-separated list of ids", () => {
    expect(parseIngredientIds("12,45, 7")).toEqual([12, 45, 7]);
    expect(parseRecipeListParams({ ing: "3,4" }).ingredientIds).toEqual([3, 4]);
  });

  it("returns [] when there's nothing to parse", () => {
    expect(parseIngredientIds(undefined)).toEqual([]);
    expect(parseIngredientIds("")).toEqual([]);
  });

  it("drops anything that isn't a positive whole number that fits in a Postgres int", () => {
    expect(parseIngredientIds("abc,0,-3,1.5,1e3,2147483648,8,;DROP TABLE x")).toEqual([8]);
  });

  it("drops repeats", () => {
    expect(parseIngredientIds("5,5,6,5")).toEqual([5, 6]);
  });

  it(`keeps at most ${MAX_FILTER_INGREDIENTS} ids`, () => {
    const raw = Array.from({ length: 25 }, (_, i) => i + 1).join(",");
    expect(parseIngredientIds(raw)).toHaveLength(MAX_FILTER_INGREDIENTS);
  });
});

describe("name search", () => {
  it("trims the search and caps its length", () => {
    expect(parseRecipeListParams({ q: "  chicken curry " }).search).toBe("chicken curry");
    expect(parseRecipeListParams({ q: "x".repeat(500) }).search).toHaveLength(MAX_SEARCH_LENGTH);
  });

  it("matches the text anywhere in the name", () => {
    expect(containsPattern("chick")).toBe("%chick%");
  });

  it("escapes LIKE wildcards so they match themselves", () => {
    expect(containsPattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });
});
