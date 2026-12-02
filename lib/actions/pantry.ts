"use server"

import { sql } from "@/lib/db";
import { verifySession } from "@/lib/session";
import { IngredientRow, IngredientRowsToIngredient, Pantry } from "@/utils/types";
import { cleanGuestPantry } from "@/utils/guestPantry";
import { WithExistingIngredientIds } from "@/utils/queries/ingredient";
import { AddPantryIngredients } from "@/utils/queries/pantry";

/**
 * Loads the logged-in user's pantry (called by PantryProvider on the client).
 * The user is taken from the session cookie, never from client input: server actions are
 * public POST endpoints, so trusting a client-sent user id would let anyone read any pantry.
 * Returns undefined when there is no valid session.
 */
export async function GetUserPantry(): Promise<Pantry | undefined> {
  const session = await verifySession();
  if (!session) return;

  // cost::float8 because the Neon driver returns numeric columns as strings
  const ingredients = (await
      sql`
      SELECT i.ingredient_id, i.name, i.cost::float8 AS cost, pti.unit, pti.amount, pti.note FROM ingredients i
      INNER JOIN pantry_to_ingredients pti ON pti.ingredient_id = i.ingredient_id
      INNER JOIN pantries p ON p.pantry_id = pti.pantry_id
      WHERE p.user_id = ${session.id};`
    ) as IngredientRow[];

  return { ingredients: IngredientRowsToIngredient(ingredients) } as Pantry
}

/**
 * Adds a guest's pantry (from localStorage) to the logged-in user's pantry after they log in or sign up.
 * Ingredients the account already has keep their saved amount, unit and note. Unknown ingredient ids
 * are dropped. Returns false when there's no valid session.
 */
export async function MergeGuestPantry(entries: unknown): Promise<boolean> {
  const session = await verifySession();
  if (!session) return false;
  const ingredients = await WithExistingIngredientIds(cleanGuestPantry(entries));
  if (ingredients.length) await AddPantryIngredients(session.id, ingredients);
  return true;
}
