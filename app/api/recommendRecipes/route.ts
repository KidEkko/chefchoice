import { ChefResponse, GenericHandler } from "@/utils/api";
import { RecipeRow } from "@/utils/types";
import { sql } from "@/lib/db";
import { RowsToRecipes } from "@/utils/types/recipe";
import { INGREDIENTS_SUBQUERY } from "@/utils/queries/recipe";
import { orderByIds } from "@/utils/order";

const PROCESS = "Recommend Recipes";
export async function POST(req: Request) {
  return await GenericHandler(req, recommendRecipes, PROCESS);
}

async function recommendRecipes(req: Request, resp: ChefResponse) {
  const rawIds = await req.json();

  // Validate input is an array of numbers
  if (!Array.isArray(rawIds)) {
    resp.setData([]);
    return;
  }

  const ids = rawIds.filter(id => typeof id === 'number' && !isNaN(id));

  // No valid ingredients selected: show the newest recipes instead
  if (!ids.length) {
    const defaultRecipes = await getDefaultRecipes();
    resp.setData(defaultRecipes);
    return;
  }

  // Query basic recipe information
  // Prioritizes recipes by percentage of ingredients the user has
  // Inner query gets total ingredient count by recipe_id and number of matched ingredient_ids
  // Sort by match percentage (desc), then by fewest additional ingredients needed (asc)
  const recommendations =
    (await sql`
      SELECT recipe_id, matched, total
      FROM (
        SELECT rti.recipe_id,
              COUNT(*) AS total,
              COUNT(*) FILTER (WHERE rti.ingredient_id = ANY(${ids}::int[])) AS matched
        FROM recipe_to_ingredients rti
        INNER JOIN recipes r ON r.recipe_id = rti.recipe_id
        WHERE NOT r.is_deleted
        GROUP BY rti.recipe_id
      ) scored
      WHERE matched > 0
      ORDER BY matched::numeric / total DESC , total - matched ASC, recipe_id
      LIMIT 10;`) as RecommendationRow[];

  // Return empty array instead of throwing error when no recipes found
  if (!recommendations.length) {
    resp.setData([]);
    return;
  }

  // Create Recipe Id array for Full Query
  const recipeIds = recommendations.map(recipe => recipe.recipe_id);
 
  // More expensive query fetching all relevant information
  const recipes =
    (await sql`
      SELECT r.recipe_id, r.name, u.username, r.instructions,
             r.source_url, r.image_url, r.servings, r.prep_minutes, r.cook_minutes,
             r.difficulty, r.created_on,
             ${INGREDIENTS_SUBQUERY}
      FROM recipes r
      INNER JOIN users u ON u.user_id = r.user_id
      WHERE NOT r.is_deleted AND r.recipe_id = ANY(${recipeIds}::int[])
    `) as RecipeRow[];

  // ANY returns rows in no particular order, so restore the ranking from the first query
  resp.setData(RowsToRecipes(orderByIds(recipes, recipeIds, (r) => r.recipe_id)))
  return;
}

// Unique interface for Recommendation query
interface RecommendationRow {
  recipe_id: number,
  total: number,
  matched: number
}

/**
 * The 10 newest recipes, used when the user just asks for recommendations with 0 pantry ingredients
 * recipe_id breaks ties, since many recipes currently share a created_on date.
 */
async function getDefaultRecipes() {
  const recipes = (await sql`
    SELECT r.recipe_id, r.name, u.username, r.instructions,
           r.source_url, r.image_url, r.servings, r.prep_minutes, r.cook_minutes,
           r.difficulty, r.created_on,
           ${INGREDIENTS_SUBQUERY}
    FROM recipes r
    INNER JOIN users u ON u.user_id = r.user_id
    WHERE NOT r.is_deleted
    ORDER BY r.created_on DESC, r.recipe_id DESC
    LIMIT 10
  `) as RecipeRow[];

  return RowsToRecipes(recipes);
}
