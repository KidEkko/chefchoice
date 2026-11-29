// Parsing for the /recipes search params. Kept apart from page.tsx so it can be unit tested
// (Vitest can't render async Server Components).

export const RECIPES_PER_PAGE = 12;

export const SORT_OPTIONS = ["newest", "oldest", "most_ingredients", "fewest_ingredients", "a-z"] as const;
export const DIFFICULTY_FILTERS = ["all", "easy", "medium", "hard"] as const;

export type SortOption = (typeof SORT_OPTIONS)[number];
export type DifficultyFilter = (typeof DIFFICULTY_FILTERS)[number];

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
});

export interface RecipeListParams {
  page: number;
  offset: number;
  sort: SortOption;
  sortClause: string;
  difficulty: DifficultyFilter;
}

export interface RecipePageSearchParams {
    page?: string;
    sort?: string;
    difficulty?: string;
}

export interface RecipePageParams {
    searchParams: Promise<RecipePageSearchParams>;
}

function oneOf<T extends string>(options: readonly T[], value: string | undefined, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/**
 * Turns raw search params into safe values: page is a whole number of at least 1 (so the OFFSET is never
 * negative or NaN), and sort/difficulty fall back to their defaults when the value isn't a known option.
 */
export function parseRecipeListParams(params: RecipePageSearchParams): RecipeListParams {
  const parsed = Number.parseInt(params.page ?? "", 10);
  const page = Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  const sort = oneOf(SORT_OPTIONS, params.sort, "newest");
  const difficulty = oneOf(DIFFICULTY_FILTERS, params.difficulty, "all");

  return {
    page,
    offset: (page - 1) * RECIPES_PER_PAGE,
    sort,
    sortClause: SORT_CLAUSES[sort],
    difficulty,
  };
}
