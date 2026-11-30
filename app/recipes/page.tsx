import { sql } from "@/lib/db";
import { RecipeRow } from "@/utils/types/recipe";
import { RowsToRecipes } from "@/utils/types/recipe";
import { INGREDIENTS_SUBQUERY } from "@/utils/queries/recipe";
import { GetRecipeIngredients } from "@/utils/queries/ingredient";
import { RecipesDisplay } from "./RecipesDisplay";
import { containsPattern, parseRecipeListParams, RecipePageParams, RECIPES_PER_PAGE } from "./params";

export default async function RecipesPage({ searchParams }: RecipePageParams) {
    // Validated params: page >= 1, sort/difficulty limited to known options, ingredient ids are
    // whole numbers, search is trimmed (see ./params.ts)
    const { page, offset, sort, sortClause, difficulty, ingredientIds, search } = parseRecipeListParams(await searchParams);

    // Build difficulty filter
    const difficultyFilter = difficulty !== "all" ? sql`AND r.difficulty = ${difficulty}` : sql``;

    // Name search: case-insensitive "contains". The pattern is a bound parameter, so it can't inject SQL.
    const nameFilter = search ? sql`AND r.name ILIKE ${containsPattern(search)}` : sql``;

    // Ingredient filter: a recipe qualifies if it uses ANY of the chosen ingredients, and recipes that
    // use more of them sort first. So recipes with every chosen ingredient lead the list without hiding
    // the near misses. The user's chosen sort then breaks ties between recipes with the same match count.
    const filtering = ingredientIds.length > 0;
    const ingredientFilter = filtering
        ? sql`AND EXISTS (
            SELECT 1 FROM recipe_to_ingredients rti
            WHERE rti.recipe_id = r.recipe_id AND rti.ingredient_id = ANY(${ingredientIds}::int[])
          )`
        : sql``;
    const matchOrder = filtering
        ? sql`(SELECT COUNT(DISTINCT rti.ingredient_id) FROM recipe_to_ingredients rti
               WHERE rti.recipe_id = r.recipe_id AND rti.ingredient_id = ANY(${ingredientIds}::int[])) DESC,`
        : sql``;

    // sql.unsafe is safe here: sortClause always comes from SORT_CLAUSES in ./params.ts, never from the request.
    const [countResult, recipes, filterIngredients] = await Promise.all([
        // Total count for pagination
        sql`
            SELECT COUNT(DISTINCT r.recipe_id) as total
            FROM recipes r
            WHERE NOT r.is_deleted ${difficultyFilter} ${nameFilter} ${ingredientFilter}
        `,
        sql`
            SELECT r.recipe_id, r.name, u.username, r.instructions,
                   r.source_url, r.image_url, r.servings, r.prep_minutes, r.cook_minutes,
                   r.difficulty, r.created_on,
                ${INGREDIENTS_SUBQUERY}
            FROM recipes r
            INNER JOIN users u ON u.user_id = r.user_id
            WHERE NOT r.is_deleted ${difficultyFilter} ${nameFilter} ${ingredientFilter}
            ORDER BY ${matchOrder} ${sql.unsafe(sortClause)}
            LIMIT ${RECIPES_PER_PAGE} OFFSET ${offset}
        `,
        GetRecipeIngredients(),
    ]);

    const totalRecipes = parseInt(countResult[0].total);
    const totalPages = Math.ceil(totalRecipes / RECIPES_PER_PAGE);
    const recipeList = RowsToRecipes(recipes as RecipeRow[]);

    return (
        <RecipesDisplay
            recipes={recipeList}
            currentPage={page}
            totalPages={totalPages}
            totalRecipes={totalRecipes}
            currentSort={sort}
            currentDifficulty={difficulty}
            filterIngredients={filterIngredients}
            selectedIngredientIds={ingredientIds}
            currentSearch={search}
        />
    );
}
