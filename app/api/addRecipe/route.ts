import { ChefResponse, GenericHandler } from "@/utils/api"; 
import { verifySession } from "@/lib/session";
import { ApiError, Ingredient, Recipe } from "@/utils/types";
import { ErrorMessages } from "@/serverConfig";
import { sql } from "@/utils/sql";
import { WithCanonicalIngredients } from "@/utils/queries/ingredient";

const PROCESS = "Add Recipe";
export async function POST(req: Request) {
    return await GenericHandler(req, addRecipe, PROCESS);
}

async function addRecipe(req: Request, resp: ChefResponse) {

      const session = await verifySession();
      if (!session)
          throw new ApiError(ErrorMessages.Auth.INVALID_SESSION, {status: 401})


    const recipe = await req.json() as Recipe;
    
    const row = await sql`INSERT INTO Recipes (name, user_id, instructions, servings, prep_minutes, cook_minutes, difficulty) 
        VALUES (${recipe.name}, ${session.id}, ${recipe.instructions}, ${recipe.servings}, ${recipe.prepMinutes}, ${recipe.cookMinutes}, ${recipe.difficulty}) RETURNING recipe_id;`;

    /**
     * Return for Neon statements has type Record<string, any>[]
     * We know that recipe_id is the record being returned
     * Create the id to make it look nice
     */
    const recipeId = row[0].recipe_id

    // Resolve names to canonical ingredient ids (exact name → alias → insert new), merging duplicates
    const ingredients = await WithCanonicalIngredients(recipe.ingredients ?? []);

    // Shape rows for jsonb_to_recordset. amount is a text column (free-form like "1/2"), so it's passed as text.
    // https://www.postgresql.org/docs/current/functions-json.html
    const ingredientsForDb = ingredients.map((ing) => ({
        id: ing.ingredientId,
        amount: ing.amount != null ? String(ing.amount) : '',
        unit: ing.unit || null,
        note: ing.note || null,
    }));

    await sql`INSERT INTO Recipe_to_ingredients (recipe_id, ingredient_id, amount, unit, note)
        SELECT ${recipeId}, x.id, x.amount, x.unit, x.note
        FROM jsonb_to_recordset(${JSON.stringify(ingredientsForDb)}::jsonb)
        AS x(id integer, amount text, unit text, note text)`

    return;
}
