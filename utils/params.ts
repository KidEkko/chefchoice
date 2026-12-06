// Search param handling shared by every paged recipe list (/recipes and /favorites)

// URL search param names
export const PAGE_PARAM = "page";
export const SORT_PARAM = "sort";

export const RECIPES_PER_PAGE = 12;

// export as const so explicit type is known for importing
export const SORT_OPTIONS = ["newest", "oldest", "most_ingredients", "fewest_ingredients", "a-z", "z-a"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

// Menu labels for each sort, shared by the recipes and favorites pages
export const SORT_LABELS: Readonly<Record<SortOption, string>> = {
  newest: "Newest First",
  oldest: "Oldest First",
  most_ingredients: "Most Ingredients",
  fewest_ingredients: "Fewest Ingredients",
  "a-z": "A-Z",
  "z-a": "Z-A",
};

// Counted in ORDER BY (not in JS) because sorting must happen before LIMIT/OFFSET picks the page.
const INGREDIENT_COUNT = "(SELECT COUNT(*) FROM recipe_to_ingredients rti WHERE rti.recipe_id = r.recipe_id)";

/**
 * ORDER BY clause for each sort option, where "r" is the recipes table. Callers pass this to sql.unsafe,
 * which is safe only because the text always comes from this fixed table and never from the request.
 * Unknown sorts fall back to a default through oneOf, so user input can't reach sql.unsafe.
 */
export const SORT_CLAUSES: Readonly<Record<SortOption, string>> = Object.freeze({
  newest: "r.created_on DESC, r.recipe_id DESC",
  oldest: "r.created_on ASC, r.recipe_id ASC",
  most_ingredients: `${INGREDIENT_COUNT} DESC, r.created_on DESC, r.recipe_id DESC`,
  fewest_ingredients: `${INGREDIENT_COUNT} ASC, r.created_on DESC, r.recipe_id DESC`,
  "a-z": "r.name ASC, r.recipe_id ASC",
  "z-a": "r.name DESC, r.recipe_id DESC",
});

// Keeps page number positive and at least 1 to prevent Offset issues
export function parsePage(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

// Returns value if it's one of the allowed options, otherwise the fallback
export function oneOf<T extends string>(options: readonly T[], value: string | undefined, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}
