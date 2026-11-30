"use client"

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Clock, ExternalLink, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { NormalString } from "@/utils/constants";
import { Recipe, Ingredient } from "@/utils/types";
import { usePantry } from "@/components/providers";
import { FavoriteButton } from "@/components/recipe/FavoriteButton";
import { COST_ESTIMATE_NOTE, formatCost, sumCosts } from "@/utils/cost";
import { formatQuantity } from "@/utils/units";

interface RecipeDisplayProps {
    recipe: Recipe;
    userIngredientIds: number[];
}

export function RecipeDisplay({ recipe, userIngredientIds }: RecipeDisplayProps) {
    const { pantry } = usePantry();

    // Build set of ingredient IDs user has from either query params or pantry
    const pantryIngredientIds = useMemo(() => {
        const ids = new Set<number>();

        // Add from query params (from recommendation page)
        userIngredientIds.forEach(id => ids.add(id));

        // Add from user's saved pantry
        pantry?.ingredients.forEach(ing => {
            if (ing.ingredientId) ids.add(ing.ingredientId);
        });

        return ids;
    }, [userIngredientIds, pantry]);

    // Local state for checkbox toggles (doesn't persist to database)
    const [localHasIngredient, setLocalHasIngredient] = useState<Record<number, boolean>>(() => {
        const initial: Record<number, boolean> = {};
        recipe.ingredients.forEach(ing => {
            if (ing.ingredientId) {
                initial[ing.ingredientId] = pantryIngredientIds.has(ing.ingredientId);
            }
        });
        return initial;
    });

    // Calculate costs
    const { totalCost, adjustedCost, savedCost } = useMemo(() => {
        let total = 0;
        let adjusted = 0;

        recipe.ingredients.forEach(ing => {
            const cost = sumCosts([ing]);
            total += cost;

            const hasIt = ing.ingredientId ? localHasIngredient[ing.ingredientId] : false;
            if (!hasIt) {
                adjusted += cost;
            }
        });

        return {
            totalCost: total,
            adjustedCost: adjusted,
            savedCost: total - adjusted
        };
    }, [recipe.ingredients, localHasIngredient]);

    const ownedCount = Object.values(localHasIngredient).filter(Boolean).length;

    const toggleIngredient = (ingredientId: number) => {
        setLocalHasIngredient(prev => ({
            ...prev,
            [ingredientId]: !prev[ingredientId]
        }));
    };

    const totalMinutes = (recipe.prepMinutes || 0) + (recipe.cookMinutes || 0);

    return (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
            <Button variant="ghost" size="sm" asChild className="-ml-2 -mb-3 self-start text-muted-foreground">
                <Link href="/recipes">
                    <ArrowLeft aria-hidden />
                    Back to Recipes
                </Link>
            </Button>

            {/* Header */}
            <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                    <h1 className="text-3xl font-bold">{recipe.name}</h1>
                    <FavoriteButton recipeId={recipe.recipeId} recipeName={recipe.name} size="icon-lg" />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span>By {recipe.createdBy}</span>
                    {totalMinutes > 0 && (
                        <span className="inline-flex items-center gap-1.5">
                            <Clock className="size-4" aria-hidden /> {totalMinutes} min
                        </span>
                    )}
                    {recipe.servings && (
                        <span className="inline-flex items-center gap-1.5">
                            <Users className="size-4" aria-hidden /> {recipe.servings} servings
                        </span>
                    )}
                    {recipe.difficulty && <Badge variant="secondary">{NormalString(recipe.difficulty)}</Badge>}
                </div>
            </div>

            {/* Hero image (only when one exists — no placeholder on the detail page) */}
            {recipe.imageUrl && (
                <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
                    <Image
                        src={recipe.imageUrl}
                        alt={recipe.name}
                        fill
                        priority
                        className="object-cover"
                        sizes="(max-width: 896px) 100vw, 896px"
                    />
                </div>
            )}

            {/* Ingredients Section */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">Ingredients</CardTitle>
                        <div className="text-sm">
                            <span className={totalCost === adjustedCost ? "" : "line-through text-muted-foreground"}>
                                ~${totalCost.toFixed(2)}
                            </span>
                            {totalCost !== adjustedCost && (
                                <span className="ml-2 font-semibold">~${adjustedCost.toFixed(2)}</span>
                            )}
                        </div>
                    </div>
                    {/* Always shown (even at 0) so checking the first box doesn't push the list down */}
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <p>Check off the ingredients you already have.</p>
                        <p>
                            You have {ownedCount} of {recipe.ingredients.length} ingredients
                            {savedCost > 0 && ` (saves ~$${savedCost.toFixed(2)})`}
                        </p>
                    </div>
                    <p className="text-xs text-muted-foreground">{COST_ESTIMATE_NOTE}</p>
                </CardHeader>
                <CardContent>
                    {/* Two columns on wider screens to cut down on empty space. Each row is a full-width
                        label, so clicking/hovering anywhere on it toggles the checkbox. */}
                    <ul className="grid gap-1 sm:grid-cols-2">
                        {recipe.ingredients.map((ing, idx) => {
                            const hasIt = ing.ingredientId ? localHasIngredient[ing.ingredientId] : false;
                            const checkboxId = `ingredient-${ing.ingredientId || idx}`;
                            const amount = formatAmount(ing);

                            return (
                                <li key={ing.ingredientId || idx}>
                                    <Label
                                        htmlFor={checkboxId}
                                        className={`cursor-pointer items-start gap-3 rounded-md px-2 py-2 font-normal leading-snug transition-colors hover:bg-accent ${
                                            hasIt ? "bg-muted/60 text-muted-foreground" : ""
                                        }`}
                                    >
                                        {ing.ingredientId && (
                                            <Checkbox
                                                id={checkboxId}
                                                checked={hasIt}
                                                onCheckedChange={() => toggleIngredient(ing.ingredientId!)}
                                                className="mt-0.5"
                                            />
                                        )}
                                        <span className="min-w-0 flex-1 text-left">
                                            <span className={`block font-medium ${hasIt ? "line-through" : ""}`}>
                                                {NormalString(ing.name)}
                                            </span>
                                            {(amount || ing.note) && (
                                                <span className="block text-xs text-muted-foreground">
                                                    {amount}
                                                    {amount && ing.note && " · "}
                                                    {ing.note}
                                                </span>
                                            )}
                                        </span>
                                        {formatCost(ing.cost) && (
                                            <span className={`shrink-0 tabular-nums ${hasIt ? "line-through" : ""}`}>
                                                {formatCost(ing.cost)}
                                            </span>
                                        )}
                                    </Label>
                                </li>
                            );
                        })}
                    </ul>
                </CardContent>
            </Card>

            {/* Instructions Section */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Instructions</CardTitle>
                </CardHeader>
                <CardContent>
                    {recipe.instructions && recipe.instructions.length > 0 ? (
                        <ol className="list-decimal space-y-3 pl-5">
                            {recipe.instructions.map((step, i) => (
                                <li key={i} className="text-sm leading-relaxed">
                                    {step}
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <p className="text-sm text-muted-foreground">No instructions provided.</p>
                    )}
                </CardContent>
            </Card>

            {/* Source Link */}
            {recipe.sourceUrl && (
                <Button asChild variant="outline" className="w-full sm:w-auto">
                    <a href={recipe.sourceUrl} target="_blank" rel="noopener noreferrer">
                        View Original Recipe <ExternalLink className="size-4" />
                    </a>
                </Button>
            )}
        </main>
    );
}

function formatAmount(ing: Ingredient): string {
    return formatQuantity(ing.amount, ing.unit);
}
