// Parsing for the /recipes search params. Kept apart from page.tsx so it can be unit tested
// (Vitest can't render async Server Components).

export const RECIPES_PER_PAGE = 12;
/** Most ingredients the /recipes filter accepts (?ing=1,2,3). Extra ids in the URL are ignored. */
export const MAX_FILTER_INGREDIENTS = 10;
/** Longest recipe name search kept from ?q=. Longer text is cut to this length. */
export const MAX_SEARCH_LENGTH = 100;

export const SORT_OPTIONS = ["newest", "oldest", "most_ingredients", "fewest_ingredients", "a-z", "z-a"] as const;
export const DIFFICULTY_FILTERS = ["all", "easy", "medium", "hard"] as const;

export type SortOption = (typeof SORT_OPTIONS)[number];
export type DifficultyFilter = (typeof DIFFICULTY_FILTERS)[number];

/** Menu labels for each sort, shared by the recipes and favorites pages. */
export const SORT_LABELS: Readonly<Record<SortOption, string>> = {
  newest: "Newest First",
  oldest: "Oldest First",
  most_ingredients: "Most Ingredients",
  fewest_ingredients: "Fewest Ingredients",
  "a-z": "A-Z",
  "z-a": "Z-A",
};

// Counted in ORDER BY (not in JS) because sorting must happen before LIMIT/OFFSET picks the page.
// Only the two ingredient sorts pay for it; other sorts don't compute it at all.
const INGREDIENT_COUNT = "(SELECT COUNT(*) FROM recipe_to_ingredients rti WHERE rti.recipe_id = r.recipe_id)";

/**
 * ORDER BY clause for each sort option. page.tsx passes this to sql.unsafe, which is safe only because
 * the text always comes from this fixed table and never from the request. Unknown sorts fall back
 * to "newest" in parseRecipeListParams, so user input can't reach sql.unsafe.
 * Every clause ends with recipe_id: many recipes share a created_on date, and without a unique tiebreaker
 * Postgres can order ties differently per query, so LIMIT/OFFSET pages would repeat or skip recipes.
 */
export const SORT_CLAUSES: Readonly<Record<SortOption, string>> = Object.freeze({
  newest: "r.created_on DESC, r.recipe_id DESC",
  oldest: "r.created_on ASC, r.recipe_id ASC",
  most_ingredients: `${INGREDIENT_COUNT} DESC, r.created_on DESC, r.recipe_id DESC`,
  fewest_ingredients: `${INGREDIENT_COUNT} ASC, r.created_on DESC, r.recipe_id DESC`,
  "a-z": "r.name ASC, r.recipe_id ASC",
  "z-a": "r.name DESC, r.recipe_id DESC",
});

export interface RecipeListParams {
  page: number;
  offset: number;
  sort: SortOption;
  sortClause: string;
  difficulty: DifficultyFilter;
  /** Ingredient ids to filter by. Empty means no ingredient filter. */
  ingredientIds: number[];
  /** Trimmed recipe name search. Empty means no name filter. */
  search: string;
}

export interface RecipePageSearchParams {
    page?: string;
    sort?: string;
    difficulty?: string;
    /** Comma-separated ingredient ids, e.g. "12,45" */
    ing?: string;
    /** Recipe name search text */
    q?: string;
}

export interface RecipePageParams {
    searchParams: Promise<RecipePageSearchParams>;
}

/**
 * Parses "12,45" into [12, 45]: keeps positive whole numbers only, drops repeats (keeping the first),
 * and stops at MAX_FILTER_INGREDIENTS so a long URL can't make the query arbitrarily large.
 */
export function parseIngredientIds(raw: string | undefined): number[] {
  const ids: number[] = [];
  for (const part of (raw ?? "").split(",")) {
    if (!/^\d+$/.test(part.trim())) continue;
    const id = Number(part);
    if (id < 1 || id > 2_147_483_647 || ids.includes(id)) continue; // must fit Postgres int
    ids.push(id);
    if (ids.length === MAX_FILTER_INGREDIENTS) break;
  }
  return ids;
}

/**
 * Turns search text into an ILIKE pattern that matches it anywhere in the name. %, _ and \ are escaped
 * so they match themselves: otherwise searching "50%" would treat % as "anything".
 */
export function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`;
}

/** A whole page number of at least 1, so the OFFSET is never negative or NaN. */
export function parsePage(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function oneOf<T extends string>(options: readonly T[], value: string | undefined, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/**
 * Turns raw search params into safe values: page is a whole number of at least 1 (so the OFFSET is never
 * negative or NaN), sort/difficulty fall back to their defaults when the value isn't a known option, and
 * ing becomes a short list of valid ingredient ids, and q is trimmed and length-capped.
 */
export function parseRecipeListParams(params: RecipePageSearchParams): RecipeListParams {
  const page = parsePage(params.page);
  const sort = oneOf(SORT_OPTIONS, params.sort, "newest");
  const difficulty = oneOf(DIFFICULTY_FILTERS, params.difficulty, "all");

  return {
    page,
    offset: (page - 1) * RECIPES_PER_PAGE,
    sort,
    sortClause: SORT_CLAUSES[sort],
    difficulty,
    ingredientIds: parseIngredientIds(params.ing),
    search: (params.q ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
  };
}
