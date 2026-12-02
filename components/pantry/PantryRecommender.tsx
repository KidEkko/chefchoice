"use client"

import { useCallback, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { RecommendedRecipeCard } from "@/components/recipe/RecommendedRecipeCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton"; 
import { Ingredient, Pantry, Recipe } from "@/utils/types";
import { usePantry } from "../providers";
import { RecommendRecipes } from "@/utils/api/endpoints";
import { IngredientPicker } from "../ingredients/IngredientPicker";

// Basic Status object for API query state
type Status = "idle" | "loading" | "done" | "error";

export function PantryRecommender({ ingredients }: { ingredients: Ingredient[]}) {
    const { pantry } = usePantry();
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const [status, setStatus] = useState<Status>("idle");
    const [error, setError] = useState("");
    const [recipes, setRecipes] = useState<Recipe[]>([]);

    // Snapshot of what was searched, so chips don't change when the user keeps editing the picker
    const [searchedIds, setSearchedIds] = useState<Set<number>>(new Set());

    // Derived from the pantry on every change: the pantry is fetched client-side after mount,
    // so a one-time snapshot here would always be empty on a full page load
    const pantrySet = useMemo(() => new Set(pantry?.ingredients.map(ing => ing.ingredientId)), [pantry]);

    // Pre-select the pantry once it arrives (it loads after mount), keeping anything already picked.
    // Done during render instead of in an effect so the boxes are checked on the same paint the pantry appears.
    const [preselectedFrom, setPreselectedFrom] = useState<Pantry | undefined>();
    if (pantry && pantry !== preselectedFrom) {
        setPreselectedFrom(pantry);
        setSelectedIds((prev) => new Set([...prev, ...pantry.ingredients.map((ing) => ing.ingredientId)]));
    }

    // Toggle function to update the selection state of individual checkboxes
    const toggle = useCallback((id: number, selected: boolean) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (selected) next.add(id);
            else next.delete(id);
            return next;
        });
    }, []);

    // Helpful Select All Button funcionality.
    // Adds all existing selected ids to new selections
    const selectMany = useCallback((ids: number[]) => {
        setSelectedIds((prev) => new Set([...prev, ...ids]));
    }, []);

    const deselectMany = useCallback((ids: number[]) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            ids.forEach((id) => next.delete(id));
            return next;
        });
    }, []);

    const clear = useCallback(() => setSelectedIds(new Set()), []);

    // Call recommendRecipes endpoint
    // Set status to loading to prevent extra button clicks
    // Set Error text on error, otherwise update current recipes
    // With nothing selected, the endpoint returns the newest recipes instead
    async function findRecipes() {
        if (status === "loading") return;

        const ids = [...selectedIds];
        setStatus("loading");
        const result = await RecommendRecipes(ids);

        if (!result.ok) {
            setError(result.error.message);
            setStatus("error");
            return;
        }
        setSearchedIds(new Set(ids));
        setRecipes(result.data);
        setStatus("done");
    }

    const loading = status === "loading";
    // The last search had no ingredients, so the results are the newest recipes rather than matches
    const showingNewest = status === "done" && searchedIds.size === 0;

    return (
        <div className="flex w-full flex-col gap-4">
            <IngredientPicker
                ingredients={ingredients}
                pantryIds={pantrySet}
                selectedIds={selectedIds}
                onToggle={toggle}
                onSelectMany={selectMany}
                onDeselectMany={deselectMany}
                onClear={clear}
            />

            <div className="flex flex-col gap-1.5">
                <Button size="lg" className="w-full" onClick={findRecipes} disabled={loading}>
                    {loading && <Loader2 className="animate-spin" aria-hidden />}
                    {loading
                        ? "Finding Recipes..."
                        : selectedIds.size
                            ? `Find Recipes (${selectedIds.size} Selected)`
                            : "Let's Find Something Good"}
                </Button>
                {selectedIds.size === 0 && (
                    <p className="text-center text-sm text-muted-foreground">
                        No ingredients picked? We&apos;ll show you our newest recipes.
                    </p>
                )}
            </div>

            <section aria-live="polite" className="flex flex-col gap-3">
                {status !== "idle" && (
                    <div className="flex flex-wrap items-baseline gap-2">
                        <h2 className="text-lg font-semibold">{showingNewest ? "Newest Recipes" : "Recommended Recipes"}</h2>
                        {status === "done" && recipes.length > 0 && (
                            <span className="ml-auto text-sm text-muted-foreground">
                                {showingNewest ? "Pick Ingredients for Personalized Matches" : "Sorted by Best Match"}
                            </span>
                        )}
                    </div>
                )}

                {loading && (
                    <>
                        <Skeleton className="h-36 w-full rounded-xl" />
                        <Skeleton className="h-36 w-full rounded-xl" />
                    </>
                )}

                {status === "error" && <p role="alert" className="text-sm text-destructive">{error}</p>}

                {status === "done" && recipes.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                        No recipes use those ingredients yet. Try adding a few more.
                    </p>
                )}

                {status === "done" &&
                    recipes.map((recipe) => (
                        <RecommendedRecipeCard key={recipe.recipeId} recipe={recipe} ownedIds={searchedIds} />
                    ))}
            </section>
        </div>
    )
}