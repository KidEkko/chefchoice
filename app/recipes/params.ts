import { MAX_ID_VAL, MIN_ID_VAL } from "@/utils/constants";
import { oneOf, parsePage, RECIPES_PER_PAGE, SORT_CLAUSES, SORT_OPTIONS, type SortOption } from "@/utils/params";

// URL search param for the ingredient filter
export const INGREDIENT_PARAM = "ing";

// Most ingredients the /recipes filter accepts (?ing=1,2,3). Extra ids in the URL are ignored.
export const MAX_FILTER_INGREDIENTS = 10;
// Longest recipe name search kept from ?q=. Longer text is cut to this length.
export const MAX_SEARCH_LENGTH = 100;

// export as const so explicit type is known for importing
export const DIFFICULTY_FILTERS = ["all", "easy", "medium", "hard"] as const;

export type DifficultyFilter = (typeof DIFFICULTY_FILTERS)[number];

export interface RecipeListParams {
  page: number;
  offset: number;
  sort: SortOption;
  sortClause: string;
  difficulty: DifficultyFilter;
  ingredientIds: number[]; // Ids to filter by, if any
  search: string; // Name to filter by, if any
}

export interface RecipePageSearchParams {
    page?: string;
    sort?: string;
    difficulty?: string;
    ing?: string; // Comma-separated ingredient ids
    q?: string; // Recipe name search text
}

export interface RecipePageParams {
    searchParams: Promise<RecipePageSearchParams>;
}

/**
 * Parses text like "12,45" into [12, 45]: keeps positive whole numbers only, drops extra repeated numbers
 * Stops at MAX_FILTER_INGREDIENTS so a long URL can't make the query arbitrarily large.
 */
export function parseIngredientIds(raw: string | undefined): number[] {
  const ids: number[] = [];
  for (const part of (raw ?? "").split(",")) {
    if (!/^\d+$/.test(part.trim())) continue;
    const id = Number(part);
    if (id < MIN_ID_VAL || id > MAX_ID_VAL || ids.includes(id)) continue; // must fit Postgres int
    ids.push(id);
    if (ids.length === MAX_FILTER_INGREDIENTS) break;
  }
  return ids;
}

/**
 * Turns search text into an ILIKE pattern that matches it anywhere in the name. %, _ and \ are escaped.
 * Wildcards are nice, but not something a user should be able to insert
 */
export function containsPattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`;
}

/**
 * Turns raw search params into safe values: page is a whole number of at least 1
 * Sort/difficulty fall back to their defaults when the value isn't a known option,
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
