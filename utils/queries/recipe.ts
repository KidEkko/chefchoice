import { sql } from "@/lib/db";

// Common Subquery for fetching recipe ingredients
// Builds JSON object of Ingredient Object for ease of use
export const INGREDIENTS_SUBQUERY = sql`
  (SELECT json_agg(json_build_object(
      'ingredientId', i.ingredient_id,
      'name', i.name,
      'cost', i.cost,
      'unit', rti.unit,
      'amount', rti.amount,
      'note', rti.note
    ) ORDER BY i.name)
    FROM recipe_to_ingredients rti
    INNER JOIN ingredients i ON i.ingredient_id = rti.ingredient_id
    WHERE rti.recipe_id = r.recipe_id
  ) AS ingredients
`;
