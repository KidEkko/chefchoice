import { sql } from "@/lib/db";
import { Ingredient } from "@/utils/types";

/**
 * Replaces a user's pantry with `ingredients` (creating the pantry row on first save) and returns the
 * pantry id. Used by the createPantry and updatePantry routes.
 *
 * Callers must pass ingredients already checked with WithExistingIngredientIds.
 *
 * One SQL statement, so it's atomic: the old items are only removed if the new ones are inserted.
 * (The DELETE and INSERT CTEs both see the table as it was before the statement, so the DELETE
 * removes only the old rows.) An empty list clears the pantry.
 *
 * Rows are passed as one typed array per column and turned back into rows with unnest, so each
 * column's type is an explicit cast rather than a shape described inside a JSON string.
 */
export async function ReplacePantryIngredients(userId: number, ingredients: Ingredient[]): Promise<number> {
  const ids = ingredients.map((ing) => ing.ingredientId);
  // amount is a text column (like recipe amounts); store "" rather than a made-up 0 when it's missing
  const amounts = ingredients.map((ing) => (ing.amount == null ? "" : String(ing.amount)));
  const units = ingredients.map((ing) => ing.unit || null);
  const notes = ingredients.map((ing) => ing.note || null);

  const rows = (await sql`
    WITH pantry AS (
      INSERT INTO pantries (user_id) VALUES (${userId})
      ON CONFLICT (user_id) DO UPDATE SET user_id = EXCLUDED.user_id
      RETURNING pantry_id
    ),
    cleared AS (
      DELETE FROM pantry_to_ingredients WHERE pantry_id = (SELECT pantry_id FROM pantry)
    ),
    inserted AS (
      INSERT INTO pantry_to_ingredients (pantry_id, ingredient_id, amount, unit, note)
      SELECT (SELECT pantry_id FROM pantry), x.ingredient_id, x.amount, x.unit, x.note
      FROM unnest(${ids}::int[], ${amounts}::text[], ${units}::text[], ${notes}::text[])
        AS x(ingredient_id, amount, unit, note)
    )
    SELECT pantry_id FROM pantry
  `) as { pantry_id: number }[];

  return rows[0].pantry_id;
}
