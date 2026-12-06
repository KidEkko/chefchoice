"use client"

import { useCallback, useMemo, useOptimistic, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter } from "lucide-react";
import { cn } from "cn";
import { INGREDIENT_PARAM, MAX_FILTER_INGREDIENTS, MAX_SEARCH_LENGTH, type DifficultyFilter } from "./params";
import { PAGE_PARAM, SORT_LABELS, SORT_PARAM } from "@/utils/params";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Ingredient, Recipe } from "@/utils/types";
import { PATHS, RAISED_SURFACE } from "@/utils/constants";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { IngredientFilter } from "@/components/ingredients/IngredientFilter";
import { RecipeNameSearch } from "@/components/recipe/RecipeNameSearch";
import { RecipePagination } from "@/components/recipe/RecipePagination";
import { usePantry } from "@/components/providers";

interface RecipesDisplayProps {
    recipes: Recipe[];
    currentPage: number;
    totalPages: number;
    totalRecipes: number;
    currentSort: string;
    currentDifficulty: string;
    filterIngredients: Ingredient[]; // Current filtered ingredients
    selectedIngredientIds: number[]; // Ingredient ids the current results were filtered by (from ?ing=).
    currentSearch: string; // Recipe name search the results were made with (from ?q=). 
}

const DIFFICULTY_LABELS: Record<DifficultyFilter, string> = {
    all: "All Difficulties",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
};

export function RecipesDisplay({
    recipes, currentPage, totalPages, totalRecipes, currentSort, currentDifficulty, filterIngredients, selectedIngredientIds, currentSearch,
}: RecipesDisplayProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { pantry } = usePantry();

    // Navigating inside a transition keeps isPending true until the new results arrive, so the grid can dim
    // Transition is used literally. While transitioning to a new page (i.e. through a search param update), we can let the rest of the code know we're updating the state
    // In this page, we use this variable to dim the grid through opacity-60
    const [isPending, startTransition] = useTransition();

    // The chips update on click; the results (and card highlights) follow when the server responds
    const [chipIds, setChipIds] = useOptimistic(selectedIngredientIds);

    const pantryIds = useMemo(
        () => new Set((pantry?.ingredients ?? []).map((ing) => ing.ingredientId)),
        [pantry],
    );

    // Card highlights follow the ids the results were actually filtered by, not the optimistic chips
    const searchedIds = useMemo(() => new Set(selectedIngredientIds), [selectedIngredientIds]);

    // `during` runs inside the same transition, so an optimistic update lasts until the navigation finishes
    const navigate = (params: URLSearchParams, { scroll = true, during }: { scroll?: boolean; during?: () => void } = {}) => {
        // Reset to page 1 when changing filters
        params.delete(PAGE_PARAM);
        const query = params.toString();
        startTransition(() => {
            during?.();
            router.push(query ? `${PATHS.RECIPES}?${query}` : PATHS.RECIPES, { scroll });
        });
    };

    const updateFilter = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value === "newest" || value === "all") {
            params.delete(key);
        } else {
            params.set(key, value);
        }
        navigate(params);
    };

    const updateIngredients = (ids: number[]) => {
        const params = new URLSearchParams(searchParams.toString());
        if (ids.length) params.set(INGREDIENT_PARAM, ids.join(","));
        else params.delete(INGREDIENT_PARAM);
        // The filter sits above the results, so stay put rather than jumping to the top on every pick
        navigate(params, { scroll: false, during: () => setChipIds(ids) });
    };

    // useCallback because RecipeNameSearch restarts its typing timer whenever onSearch changes
    const updateSearch = useCallback((query: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (query) params.set("q", query);
        else params.delete("q");
        
        params.delete(PAGE_PARAM);
        const qs = params.toString();
        // replace, not push: the back button should skip over each step of typing a search
        startTransition(() => router.replace(qs ? `${PATHS.RECIPES}?${qs}` : PATHS.RECIPES, { scroll: false }));
    }, [router, searchParams]);

    const buildPageUrl = (page: number) => {
        const params = new URLSearchParams(searchParams.toString());
        if (page === 1) {
            params.delete(PAGE_PARAM);
        } else {
            params.set(PAGE_PARAM, page.toString());
        }
        return `${PATHS.RECIPES}?${params.toString()}`;
    };


    return (
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
            {/* Header with filters */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold">All Recipes</h1>
                    <p className="text-sm text-muted-foreground">
                        {totalRecipes} {totalRecipes === 1 ? "Recipe" : "Recipes"}{" "}
                        {searchedIds.size ? "Use Your Ingredients, Most Matches First" : currentSearch ? "Found" : "Available"}
                    </p>
                </div>

                {/* Filter Menu */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className={RAISED_SURFACE}>
                            <Filter className="size-4" />
                            Filter & Sort
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>Sort By</DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                            value={currentSort}
                            onValueChange={(value) => updateFilter(SORT_PARAM, value)}
                        >
                            {Object.entries(SORT_LABELS).map(([value, label]) => (
                                <DropdownMenuRadioItem key={value} value={value}>
                                    {label}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>

                        <DropdownMenuSeparator />

                        <DropdownMenuLabel>Difficulty</DropdownMenuLabel>
                        <DropdownMenuRadioGroup
                            value={currentDifficulty}
                            onValueChange={(value) => updateFilter("difficulty", value)}
                        >
                            {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => (
                                <DropdownMenuRadioItem key={value} value={value}>
                                    {label}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {/* Name search and ingredient filter */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <RecipeNameSearch query={currentSearch} onSearch={updateSearch} maxLength={MAX_SEARCH_LENGTH} />
                <div className="flex-1">
                    <IngredientFilter
                        ingredients={filterIngredients}
                        selectedIds={chipIds}
                        pantryIds={pantryIds}
                        maxSelected={MAX_FILTER_INGREDIENTS}
                        onChange={updateIngredients}
                    />
                </div>
            </div>

            {/* Recipe Grid: dimmed while new results load */}
            <div className={cn("flex flex-col gap-6 transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
                {recipes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-4 py-16">
                        <p className="text-muted-foreground">No recipes found with current filters.</p>
                        <Button variant="outline" onClick={() => navigate(new URLSearchParams(), { during: () => setChipIds([]) })}>
                            Clear Filters
                        </Button>
                    </div>
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2">
                        {recipes.map((recipe) => (
                            <RecipeCard key={recipe.recipeId} recipe={recipe} searchedIds={searchedIds} />
                        ))}
                    </div>
                )}

                <RecipePagination currentPage={currentPage} totalPages={totalPages} buildPageUrl={buildPageUrl} />
            </div>
        </main>
    );
}
