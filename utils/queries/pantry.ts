import { sql } from "@/lib/db";
import { Ingredient } from "@/utils/types";

/** One array per pantry_to_ingredients column, for unnest. */
function toColumns(ingredients: Ingredient[]) {
  return {
    ids: ingredients.map((ing) => ing.ingredientId),
    // amount is a text column (like recipe amounts); store "" rather than a made-up 0 when it's missing
    amounts: ingredients.map((ing) => (ing.amount == null ? "" : String(ing.amount))),
    units: ingredients.map((ing) => ing.unit || null),
    notes: ingredients.map((ing) => ing.note || null),
  };
}

/**
 * Replaces a user's pantry with `ingredients` (creating the pantry row on first save) and returns the
 * pantry id. Used by the createPantry and updatePantry routes.
 *
 * Callers must pass ingredients already checked with WithExistingIngredientIds.
 *
 * One SQL statement, so it's atomic: the old items are only removed if the new ones are saved.
 * An empty list clears the pantry.
 *
 * The DELETE only removes ingredients that aren't in the new list, and the INSERT upserts the rest.
 * They never touch the same rows, which matters: Postgres doesn't promise which CTE runs first, so
 * "delete everything, insert again" would collide with UNIQUE (pantry_id, ingredient_id) whenever a
 * kept ingredient was inserted before its old row was deleted.
 *
 * Callers pass each ingredient once (WithExistingIngredientIds drops repeats); ON CONFLICT DO UPDATE
 * fails if one statement updates the same row twice.
 *
 * Rows are passed as one typed array per column and turned back into rows with unnest, so each
 * column's type is an explicit cast rather than a shape described inside a JSON string.
 */
export async function ReplacePantryIngredients(userId: number, ingredients: Ingredient[]): Promise<number> {
  const { ids, amounts, units, notes } = toColumns(ingredients);

  const rows = (await sql`
    WITH pantry AS (
      INSERT INTO pantries (user_id) VALUES (${userId})
      ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
      RETURNING pantry_id
    ),
    removed AS (
      DELETE FROM pantry_to_ingredients
      WHERE pantry_id = (SELECT pantry_id FROM pantry) AND ingredient_id <> ALL(${ids}::int[])
    ),
    saved AS (
      INSERT INTO pantry_to_ingredients (pantry_id, ingredient_id, amount, unit, note)
      SELECT (SELECT pantry_id FROM pantry), x.ingredient_id, x.amount, x.unit, x.note
      FROM unnest(${ids}::int[], ${amounts}::text[], ${units}::text[], ${notes}::text[])
        AS x(ingredient_id, amount, unit, note)
      ON CONFLICT (pantry_id, ingredient_id)
      DO UPDATE SET amount = EXCLUDED.amount, unit = EXCLUDED.unit, note = EXCLUDED.note
    )
    SELECT pantry_id FROM pantry
  `) as { pantry_id: number }[];

  return rows[0].pantry_id;
}

/**
 * Adds ingredients to a user's pantry (creating the pantry row if needed) without removing anything.
 * Used to merge a guest's pantry into their account when they log in or sign up. Ingredients already in
 * the account keep their own amount, unit and note; only new ones are added.
 *
 * Callers must pass ingredients already checked with WithExistingIngredientIds.
 */
export async function AddPantryIngredients(userId: number, ingredients: Ingredient[]): Promise<void> {
  const { ids, amounts, units, notes } = toColumns(ingredients);
  await sql`
    WITH pantry AS (
      INSERT INTO pantries (user_id) VALUES (${userId})
      ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
      RETURNING pantry_id
    )
    INSERT INTO pantry_to_ingredients (pantry_id, ingredient_id, amount, unit, note)
    SELECT (SELECT pantry_id FROM pantry), x.ingredient_id, x.amount, x.unit, x.note
    FROM unnest(${ids}::int[], ${amounts}::text[], ${units}::text[], ${notes}::text[])
      AS x(ingredient_id, amount, unit, note)
    ON CONFLICT (pantry_id, ingredient_id) DO NOTHING
  `;
}
