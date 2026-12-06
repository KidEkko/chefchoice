"use client"

import { useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Heart, Info } from "lucide-react";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { RecipeCard } from "@/components/recipe/RecipeCard";
import { RecipePagination } from "@/components/recipe/RecipePagination";
import { Recipe } from "@/utils/types";
import { PATHS, RAISED_SURFACE } from "@/utils/constants";
import { FAVORITE_SORT_LABELS, FAVORITED_SORT, type FavoriteSortOption } from "./params";
import { PAGE_PARAM, SORT_PARAM } from "@/utils/params";

interface FavoritesDisplayProps {
    recipes: Recipe[];
    currentPage: number;
    totalPages: number;
    totalRecipes: number;
    currentSort: FavoriteSortOption; 
    isGuest?: boolean; // Non-users are allowed to have favorites.
    loading?: boolean; // Used when loading a user's cards.
}

/**
 * Uses a layout like the recipes page with a sort menu but no filters.
 * Unfavoriting a recipe here empties its heart but leaves the card, so a mistaken click can be undone.
 */
export function FavoritesDisplay({ recipes, currentPage, totalPages, totalRecipes, currentSort, isGuest, loading }: FavoritesDisplayProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isPending, startTransition] = useTransition();

    // When a user updates their sorting, this will rerender the page with the new query string
    const updateSort = (sort: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (sort === FAVORITED_SORT) params.delete(SORT_PARAM);
        else params.set(SORT_PARAM, sort);

        params.delete(PAGE_PARAM);
        const qs = params.toString();
        startTransition(() => router.push(qs ? `${PATHS.FAVORITES}?${qs}` : PATHS.FAVORITES));
    };

    // Users can have any number of favorites, so we need a way to determine what page they're on
    const buildPageUrl = (page: number) => {
        const params = new URLSearchParams(searchParams.toString());
        if (page === 1) params.delete(PAGE_PARAM); // Page 1 doesn't need a query parameter
        else params.set(PAGE_PARAM, page.toString());
        
        const qs = params.toString();
        return qs ? `${PATHS.FAVORITES}?${qs}` : PATHS.FAVORITES;
    };

    return (
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold">Your Favorites</h1>
                    <p className="text-sm text-muted-foreground">
                        {loading ? "Loading…" : `${totalRecipes} ${totalRecipes === 1 ? "Recipe" : "Recipes"} Saved`}
                    </p>
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className={RAISED_SURFACE}>
                            <ArrowUpDown className="size-4" />
                            Sort
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>Sort By</DropdownMenuLabel>
                        <DropdownMenuRadioGroup value={currentSort} onValueChange={updateSort}>
                            {Object.entries(FAVORITE_SORT_LABELS).map(([value, label]) => (
                                <DropdownMenuRadioItem key={value} value={value}>
                                    {label}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {isGuest && (
                <Alert>
                    <Info className="size-4" />
                    <AlertDescription>
                        <p>
                            Your favorites are saved in this browser only.{" "}
                            <Link href={PATHS.SIGNUP} className="font-medium text-primary underline-offset-4 hover:underline">Create an Account</Link>
                            {" "} or {" "}
                            <Link href={PATHS.LOGIN} className="font-medium text-primary underline-offset-4 hover:underline">Log In</Link>
                            {" "} to keep them on any device. They&apos;ll be added to your account automatically.
                        </p>
                    </AlertDescription>
                </Alert>
            )}

            <div className={cn("flex flex-col gap-6 transition-opacity", isPending && "opacity-60")} aria-busy={isPending || loading}>
                {/* If loading a user's favorites, display a skeleton for them to see loading is occurring */}
                {loading ? (
                    <div className="grid gap-6 sm:grid-cols-2">
                        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[4/3] w-full rounded-xl" />)}
                    </div>
                ) : recipes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
                        <Heart className="size-10 text-muted-foreground/50" aria-hidden />
                        <div className="space-y-1">
                            <p className="font-medium">No Favorites Yet</p>
                            <p className="text-sm text-muted-foreground">Tap the heart on any recipe to save it here.</p>
                        </div>
                        <Button variant="outline" asChild>
                            <Link href={PATHS.RECIPES}>Browse Recipes</Link>
                        </Button>
                    </div>
                ) : (
                    <div className="grid gap-6 sm:grid-cols-2">
                        {recipes.map((recipe) => (
                            <RecipeCard key={recipe.recipeId} recipe={recipe} />
                        ))}
                    </div>
                )}

                <RecipePagination currentPage={currentPage} totalPages={totalPages} buildPageUrl={buildPageUrl} />
            </div>
        </main>
    );
}
