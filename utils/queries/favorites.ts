import { sql } from "@/lib/db";
import { RECIPES_PER_PAGE } from "@/app/recipes/params";
import { INGREDIENTS_SUBQUERY } from "@/utils/queries/recipe";
import { Recipe, RecipeRow, RowsToRecipes } from "@/utils/types/recipe";
import type { GuestFavorite } from "@/utils/favorites";

/** Whose favorites to list: a logged-in user's (from the table) or a guest's (from localStorage). */
export type FavoriteSource = { userId: number } | { guest: GuestFavorite[] };

export interface FavoriteRecipesPage {
  recipes: Recipe[];
  totalRecipes: number;
  totalPages: number;
}

/**
 * One page of favorited recipes, skipping deleted ones. Both sources become the same (recipe_id, created_on)
 * rows named "f", so the rest of the query and the sort clauses work the same either way.
 * sortClause must come from FAVORITE_SORT_CLAUSES (it goes through sql.unsafe).
 */
export async function GetFavoriteRecipesPage(
  source: FavoriteSource,
  sortClause: string,
  offset: number,
): Promise<FavoriteRecipesPage> {
  const favorites = "userId" in source
    ? sql`(SELECT recipe_id, created_on FROM favorites WHERE user_id = ${source.userId})`
    : sql`(SELECT * FROM unnest(
            ${source.guest.map((g) => g.id)}::int[],
            ${source.guest.map((g) => g.at)}::timestamptz[]
          ) AS g(recipe_id, created_on))`;

  const [countRows, rows] = await Promise.all([
    sql`SELECT count(*)::int AS total FROM ${favorites} f JOIN recipes r USING (recipe_id) WHERE NOT r.is_deleted`,
    sql`
      SELECT r.recipe_id, r.name, u.username, r.instructions,
             r.source_url, r.image_url, r.servings, r.prep_minutes, r.cook_minutes,
             r.difficulty, r.created_on,
          ${INGREDIENTS_SUBQUERY}
      FROM ${favorites} f
      JOIN recipes r USING (recipe_id)
      JOIN users u ON u.user_id = r.user_id
      WHERE NOT r.is_deleted
      ORDER BY ${sql.unsafe(sortClause)}
      LIMIT ${RECIPES_PER_PAGE} OFFSET ${offset}
    `,
  ]);

  const totalRecipes = countRows[0].total as number;
  return {
    recipes: RowsToRecipes(rows as RecipeRow[]),
    totalRecipes,
    totalPages: Math.ceil(totalRecipes / RECIPES_PER_PAGE),
  };
}
