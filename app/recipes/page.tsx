import { sql } from "@/lib/db";
import { RecipeRow } from "@/utils/types/recipe";
import { RowsToRecipes } from "@/utils/types/recipe";
import { INGREDIENTS_SUBQUERY } from "@/utils/queries/recipe";
import { RecipesDisplay } from "./RecipesDisplay";
import { parseRecipeListParams, RecipePageParams, RECIPES_PER_PAGE } from "./params";

export default async function RecipesPage({ searchParams }: RecipePageParams) {
    // Validated params: page >= 1, and sort/difficulty limited to known options (see ./params.ts)
    const { page, offset, sort, sortClause, difficulty } = parseRecipeListParams(await searchParams);

    // Build difficulty filter
    const difficultyFilter = difficulty !== "all" ? sql`AND r.difficulty = ${difficulty}` : sql``;

    // Get total count for pagination
    const countResult = await sql`
        SELECT COUNT(DISTINCT r.recipe_id) as total
        FROM recipes r
        WHERE NOT r.is_deleted ${difficultyFilter}
    `;
    const totalRecipes = parseInt(countResult[0].total);
    const totalPages = Math.ceil(totalRecipes / RECIPES_PER_PAGE);

    // Fetch recipes with pagination.
    // sql.unsafe is safe here: sortClause always comes from SORT_CLAUSES in ./params.ts, never from the request.
    const recipes = (await sql`
        SELECT r.recipe_id, r.name, u.username, r.instructions,
               r.source_url, r.image_url, r.servings, r.prep_minutes, r.cook_minutes,
               r.difficulty, r.created_on,
            ${INGREDIENTS_SUBQUERY}
        FROM recipes r
        INNER JOIN users u ON u.user_id = r.user_id
        WHERE NOT r.is_deleted ${difficultyFilter}
        ORDER BY ${sql.unsafe(sortClause)}
        LIMIT ${RECIPES_PER_PAGE} OFFSET ${offset}
    `) as RecipeRow[];

    const recipeList = RowsToRecipes(recipes);

    return (
        <RecipesDisplay
            recipes={recipeList}
            currentPage={page}
            totalPages={totalPages}
            totalRecipes={totalRecipes}
            currentSort={sort}
            currentDifficulty={difficulty}
        />
    );
}
