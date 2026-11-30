"use client"

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { Clock, Users, ImageIcon, Search } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { NormalString } from "@/utils/constants";
import { Recipe, Ingredient } from "@/utils/types";
import { usePantry } from "@/components/providers";
import { searchedChipClass } from "@/components/ingredients/IngredientFilter";
import { FavoriteButton } from "./FavoriteButton";

interface RecipeCardProps {
    recipe: Recipe;
    /** Ingredient ids from the /recipes ingredient filter. These chips are shown first, in amber. */
    searchedIds?: ReadonlySet<number>;
}

const NO_SEARCH: ReadonlySet<number> = new Set();

export function RecipeCard({ recipe, searchedIds = NO_SEARCH }: RecipeCardProps) {
    const { pantry } = usePantry();

    // Build set of ingredient IDs user has from pantry
    const pantryIngredientIds = useMemo(() => {
        const ids = new Set<number>();
        pantry?.ingredients.forEach(ing => {
            if (ing.ingredientId) ids.add(ing.ingredientId);
        });
        return ids;
    }, [pantry]);

    // Split into searched / have / need. Searched chips are kept out of have/need so nothing shows twice,
    // but the pantry progress bar still counts every owned ingredient, searched or not.
    const { searched, have, need, ownedCount } = useMemo(() => {
        const byName = (a: Ingredient, b: Ingredient) => a.name.localeCompare(b.name);
        const owned = (i: Ingredient) => !!i.ingredientId && pantryIngredientIds.has(i.ingredientId);
        const isSearched = (i: Ingredient) => !!i.ingredientId && searchedIds.has(i.ingredientId);
        const rest = recipe.ingredients.filter((i) => !isSearched(i));
        return {
            searched: recipe.ingredients.filter(isSearched).sort(byName),
            have: rest.filter(owned).sort(byName),
            need: rest.filter((i) => !owned(i)).sort(byName),
            ownedCount: recipe.ingredients.filter(owned).length,
        };
    }, [recipe.ingredients, pantryIngredientIds, searchedIds]);

    const total = recipe.ingredients.length;
    const percent = total ? Math.round((ownedCount / total) * 100) : 0;
    const totalMinutes = (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);

    // Build URL with ingredient IDs from pantry
    const ingredientIds = Array.from(pantryIngredientIds).join(',');
    const href = `/recipes/${recipe.recipeId}${ingredientIds ? `?ingredientIds=${ingredientIds}` : ''}`;

    // The whole card is clickable through a link laid over it, rather than wrapping the card in <a>:
    // the heart is a button, and buttons can't go inside links. z-[1] puts the link above the image
    // (which is positioned); the heart's z-10 puts it above the link.
    return (
        <div className="group relative h-full">
            <Link href={href} aria-label={recipe.name} className="absolute inset-0 z-[1] rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
            <Card className="h-full transition-shadow group-hover:shadow-lg overflow-hidden">
                {/* Recipe Image */}
                {/* TheMealDB images are square; 4:3 keeps most of the dish visible without making cards too tall */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                    {recipe.imageUrl ? (
                        <Image
                            src={recipe.imageUrl}
                            alt={recipe.name}
                            fill
                            className="object-cover transition-transform group-hover:scale-105"
                            sizes="(max-width: 640px) 100vw, 50vw"
                        />
                    ) : (
                        <div className="flex h-full items-center justify-center bg-muted">
                            <ImageIcon className="h-12 w-12 text-muted-foreground/50" />
                        </div>
                    )}
                </div>

                <CardHeader className="gap-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-3">
                            <CardTitle className="text-lg group-hover:underline line-clamp-2">
                                {recipe.name}
                            </CardTitle>

                            {/* Metadata */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <span>By {recipe.createdBy}</span>
                                {totalMinutes > 0 && (
                                    <span className="inline-flex items-center gap-1">
                                        <Clock className="size-3" aria-hidden /> {totalMinutes} min
                                    </span>
                                )}
                                {recipe.servings && (
                                    <span className="inline-flex items-center gap-1">
                                        <Users className="size-3" aria-hidden /> {recipe.servings}
                                    </span>
                                )}
                                {recipe.difficulty && (
                                    <Badge variant="secondary" className="text-xs">
                                        {NormalString(recipe.difficulty)}
                                    </Badge>
                                )}
                            </div>
                        </div>
                        {/* Above the card link, so clicking the heart doesn't open the recipe */}
                        <FavoriteButton recipeId={recipe.recipeId} recipeName={recipe.name} className="relative z-10 -mr-2 -mt-1" />
                    </div>

                    {/* Progress Bar */}
                    <div className="flex items-center gap-3">
                        <Progress
                            value={percent}
                            aria-label={`${ownedCount} of ${total} ingredients owned`}
                            className="flex-1"
                        />
                        <span className="text-xs text-muted-foreground">
                            {ownedCount}/{total}
                        </span>
                    </div>

                    {/* Searched match count: separate from the pantry count above */}
                    {searchedIds.size > 0 && (
                        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Search className="size-3 text-chart-2" aria-hidden />
                            Uses {searched.length} of {searchedIds.size} searched {searchedIds.size === 1 ? "ingredient" : "ingredients"}
                        </p>
                    )}
                </CardHeader>

                <CardContent>
                    {/* Ingredient Chips */}
                    <div className="flex flex-wrap gap-1.5">
                        {/* Always shown in full: there are at most MAX_FILTER_INGREDIENTS of them */}
                        {searched.map((ing) => (
                            <Badge
                                key={ing.ingredientId}
                                className={cn("text-xs", searchedChipClass(pantryIngredientIds.has(ing.ingredientId)))}
                            >
                                <Search aria-hidden />
                                {NormalString(ing.name)}
                            </Badge>
                        ))}
                        {have.slice(0, 4).map((ing) => (
                            <Badge key={ing.ingredientId} variant="default" className="text-xs">
                                {NormalString(ing.name)}
                            </Badge>
                        ))}
                        {have.length > 4 && (
                            <Badge variant="secondary" className="text-xs">
                                +{have.length - 4} more
                            </Badge>
                        )}
                        {need.slice(0, 3).map((ing) => (
                            <Badge key={ing.ingredientId} variant="outline" className="text-xs border-dashed">
                                {NormalString(ing.name)}
                            </Badge>
                        ))}
                        {need.length > 3 && (
                            <Badge variant="outline" className="text-xs border-dashed">
                                +{need.length - 3} more
                            </Badge>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
