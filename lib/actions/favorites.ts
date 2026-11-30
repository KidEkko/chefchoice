"use server"

import { sql } from "@/lib/db";
import { verifySession } from "@/lib/session";
import { parseFavoriteListParams } from "@/app/favorites/params";
import { cleanGuestFavorites } from "@/utils/favorites";
import { GetFavoriteRecipesPage, type FavoriteRecipesPage } from "@/utils/queries/favorites";

// Server actions are public POST endpoints: the user always comes from the session cookie, and
// every argument is checked, since a client can send anything.

const isRecipeId = (id: unknown): id is number => Number.isInteger(id) && (id as number) > 0 && (id as number) <= 2_147_483_647;

/** Ids of the logged-in user's favorite recipes. Empty when logged out. */
export async function GetFavoriteIds(): Promise<number[]> {
  const session = await verifySession();
  if (!session) return [];
  const rows = await sql`SELECT recipe_id FROM favorites WHERE user_id = ${session.id}`;
  return rows.map((r) => r.recipe_id as number);
}

/**
 * Adds or removes one favorite for the logged-in user. Returns false when logged out or the id is invalid.
 * Both directions are safe to repeat: adding twice keeps one row, removing a missing one does nothing.
 */
export async function SetFavorite(recipeId: number, favorite: boolean): Promise<boolean> {
  const session = await verifySession();
  if (!session || !isRecipeId(recipeId)) return false;

  if (favorite) {
    // Only live recipes can be favorited; a missing or deleted id inserts nothing
    await sql`
      INSERT INTO favorites (user_id, recipe_id)
      SELECT ${session.id}, recipe_id FROM recipes WHERE recipe_id = ${recipeId} AND NOT is_deleted
      ON CONFLICT DO NOTHING`;
  } else {
    await sql`DELETE FROM favorites WHERE user_id = ${session.id} AND recipe_id = ${recipeId}`;
  }
  return true;
}

/**
 * Copies a guest's favorites into the account after they log in or sign up, keeping when each was favorited.
 * Recipes already favorited keep their original date. Unknown or deleted recipes are skipped.
 */
export async function MergeGuestFavorites(entries: unknown): Promise<boolean> {
  const session = await verifySession();
  if (!session) return false;
  const guest = cleanGuestFavorites(entries);
  if (!guest.length) return true;

  await sql`
    INSERT INTO favorites (user_id, recipe_id, created_on)
    SELECT ${session.id}, g.recipe_id, g.created_on
    FROM unnest(${guest.map((g) => g.id)}::int[], ${guest.map((g) => g.at)}::timestamptz[]) AS g(recipe_id, created_on)
    JOIN recipes r ON r.recipe_id = g.recipe_id AND NOT r.is_deleted
    ON CONFLICT DO NOTHING`;
  return true;
}

/** One page of a guest's favorites, which only the browser knows, so the client sends them along. */
export async function GetGuestFavoritesPage(entries: unknown, sort: string, page: number): Promise<FavoriteRecipesPage> {
  const guest = cleanGuestFavorites(entries);
  const { sortClause, offset } = parseFavoriteListParams({ sort, page: String(page) });
  if (!guest.length) return { recipes: [], totalRecipes: 0, totalPages: 0 };
  return GetFavoriteRecipesPage({ guest }, sortClause, offset);
}
