// Parsing for the /favorites search params. Same sorts as /recipes, plus "recently favorited" (the default).
import { oneOf, parsePage, RECIPES_PER_PAGE, SORT_CLAUSES, SORT_LABELS, SORT_OPTIONS } from "@/app/recipes/params";

export const FAVORITE_SORT_OPTIONS = ["favorited", ...SORT_OPTIONS] as const;
export type FavoriteSortOption = (typeof FAVORITE_SORT_OPTIONS)[number];

export const FAVORITE_SORT_LABELS: Readonly<Record<FavoriteSortOption, string>> = {
  favorited: "Recently Favorited",
  ...SORT_LABELS,
};

/**
 * ORDER BY clause for each sort, passed to sql.unsafe: safe only because the text comes from this fixed table.
 * "f" is the favorites rows (see utils/queries/favorites.ts), "r" the recipes.
 */
export const FAVORITE_SORT_CLAUSES: Readonly<Record<FavoriteSortOption, string>> = Object.freeze({
  favorited: "f.created_on DESC, r.recipe_id DESC",
  ...SORT_CLAUSES,
});

export interface FavoritesPageSearchParams {
  page?: string;
  sort?: string;
}

export interface FavoriteListParams {
  page: number;
  offset: number;
  sort: FavoriteSortOption;
  sortClause: string;
}

export function parseFavoriteListParams(params: FavoritesPageSearchParams): FavoriteListParams {
  const page = parsePage(params.page);
  const sort = oneOf(FAVORITE_SORT_OPTIONS, params.sort, "favorited");
  return { page, offset: (page - 1) * RECIPES_PER_PAGE, sort, sortClause: FAVORITE_SORT_CLAUSES[sort] };
}
