import { sql } from "@/lib/db";
import { RecipeRow, RowToRecipe } from "@/utils/types/recipe";
import { INGREDIENTS_SUBQUERY } from "@/utils/queries/recipe";
import { notFound } from "next/navigation";
import { RecipeDisplay } from "./RecipeDisplay";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { PATHS } from "@/utils/constants";

interface RecipePageParams {
    params: Promise<{id: string}>;
    searchParams: Promise<{ ingredientIds?: string }>
}

export default async function RecipePage({ params, searchParams }: RecipePageParams) {
    const { id } = await params;
    const { ingredientIds } = await searchParams;

    // Parse ingredient IDs from query string (e.g., ?ingredientIds=1,2,3)
    const userIngredientIds = ingredientIds
        ? ingredientIds.split(',').map(Number).filter(n => !isNaN(n))
        : [];

    // Only the data fetch goes in try/catch. On error: show an error component instead of the page
    let recipeRow: RecipeRow | undefined;
    try {
        const recipes = (await sql`
            SELECT r.recipe_id, r.name, u.username, r.instructions,
                   r.source_url, r.image_url, r.servings, r.prep_minutes, r.cook_minutes,
                   r.difficulty, r.is_deleted, r.created_on,
                   ${INGREDIENTS_SUBQUERY}
            FROM recipes r
            INNER JOIN users u ON u.user_id = r.user_id
            WHERE r.recipe_id = ${parseInt(id)}
        `) as RecipeRow[];
        recipeRow = recipes[0];
    } catch (error) {
        console.error("Error fetching recipe:", error);
        return <RecipeError />;
    }

    // notFound() works by throwing, so it can't be in the try/catch
    if (!recipeRow) {
        notFound();
    }

    if (recipeRow.is_deleted) {
        return <RecipeDeleted />;
    }

    return <RecipeDisplay recipe={RowToRecipe(recipeRow)} userIngredientIds={userIngredientIds} />;
}

// Error component with a basic redirect option to go back to the recipes page
function RecipeError() {
    return (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
            <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error Loading Recipe</AlertTitle>
                <AlertDescription>
                    Something went wrong while loading this recipe. Please try again later.
                </AlertDescription>
            </Alert>
            <div className="flex justify-center">
                <Link href={PATHS.RECIPES} className="text-primary hover:underline">
                    ← Back to Recipes
                </Link>
            </div>
        </main>
    );
}

// We have a component specifically for deleted recipes.
// Small QoL that helps users know they aren't crazy if their recipe doesn't exist anymore
// Rare use case, but still nice to have
function RecipeDeleted() {
    return (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8">
            <div className="flex flex-col items-center justify-center gap-4 py-16">
                <h1 className="text-2xl font-semibold">Recipe No Longer Available</h1>
                <p className="text-muted-foreground">
                    This recipe has been removed and is no longer available.
                </p>
            </div>
        </main>
    );
}