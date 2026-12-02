"use client"

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Clock, ImageIcon, Plus, ShoppingBasket, Users, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { NormalString } from "@/utils/constants";
import { Ingredient, Recipe } from "@/utils/types";
import { formatCost, sumCosts } from "@/utils/cost";
import { formatQuantity } from "@/utils/units";

interface RecommendedRecipeCardProps {
    recipe: Recipe;
    /** Ids of the ingredients the user searched with. Decides have vs. need. */
    ownedIds: ReadonlySet<number>;
}

// Each card owns its own open/closed state, so any number of cards can be open at once
export function RecommendedRecipeCard({ recipe, ownedIds }: RecommendedRecipeCardProps) {
    const [open, setOpen] = useState(false);
    const [stepsOpen, setStepsOpen] = useState(false);

    const { have, need, needCost, steps, totalMinutes } = useMemo(() => {
        const byName = (a: Ingredient, b: Ingredient) => a.name.localeCompare(b.name);
        const have = recipe.ingredients.filter((i) => ownedIds.has(i.ingredientId)).sort(byName);
        const need = recipe.ingredients.filter((i) => !ownedIds.has(i.ingredientId)).sort(byName);
        return {
            have,
            need,
            // cost is a rough per-recipe-use estimate (see utils/cost.ts), so the total is a sum of lines
            needCost: sumCosts(need),
            steps: recipe.instructions,
            totalMinutes: (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0),
        };
    }, [recipe, ownedIds]);

    const total = recipe.ingredients.length;
    const percent = total ? Math.round((have.length / total) * 100) : 0;

    // Build URL with ingredient IDs so recipe page knows what user has
    const ingredientIds = Array.from(ownedIds).join(',');
    const href = `/recipes/${recipe.recipeId}${ingredientIds ? `?ingredientIds=${ingredientIds}` : ''}`;

    return (
        // The image sits beside the summary only. Details open full width underneath, so opening them
        // doesn't stretch the image down the side of the card.
        <Card className="gap-0 py-0">
            <Collapsible open={open} onOpenChange={setOpen}>
                <div className="flex">
                    <Link
                        href={href}
                        tabIndex={-1}
                        aria-hidden
                        className="relative min-h-32 w-28 shrink-0 self-stretch overflow-hidden bg-muted sm:w-44"
                    >
                        {recipe.imageUrl ? (
                            <Image
                                src={recipe.imageUrl}
                                alt=""
                                fill
                                className="object-cover transition-transform hover:scale-105"
                                sizes="(max-width: 640px) 112px, 176px"
                            />
                        ) : (
                            <div className="flex h-full items-center justify-center">
                                <ImageIcon className="size-8 text-muted-foreground/50" />
                            </div>
                        )}
                    </Link>

                    <CardHeader className="min-w-0 flex-1 gap-3 py-4">
                        <div className="flex flex-wrap items-start gap-2">
                            <CardTitle className="text-base">
                                <Link href={href} className="inline-flex items-center gap-1.5 hover:underline">
                                    {recipe.name}
                                </Link>
                            </CardTitle>
                            <Button asChild variant="outline" size="sm" className="ml-auto">
                                <Link href={href}>
                                    View Recipe <ArrowUpRight />
                                </Link>
                            </Button>
                        </div>
                        <div className="flex items-center gap-3">
                            <Progress value={percent} aria-label={`${have.length} of ${total} ingredients owned`} className="flex-1" />
                            <span className="text-sm text-muted-foreground">
                                {have.length} of {total} Ingredients
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {have.map((ing) => (
                                <Badge key={ing.ingredientId} className="gap-1">
                                    <Check aria-hidden /> {NormalString(ing.name)}
                                    <span className="sr-only">(you have this)</span>
                                </Badge>
                            ))}
                            {need.map((ing) => (
                                <Badge key={ing.ingredientId} variant="outline" className="gap-1 border-dashed">
                                    <Plus aria-hidden /> {NormalString(ing.name)}
                                    <span className="sr-only">(you need this)</span>
                                </Badge>
                            ))}
                        </div>
                    </CardHeader>
                </div>

                <CollapsibleContent>
                    <CardContent className="space-y-3 border-t py-4">
                        {/* Summary bar across the full width: cost on the left, servings/difficulty pushed right */}
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-muted/60 px-3 py-2 text-sm">
                            {needCost > 0 ? (
                                <span>
                                    <b>About {formatCost(needCost)} to Buy</b>{" "}
                                    <span className="text-xs text-muted-foreground">(Rough Estimate)</span>
                                </span>
                            ) : need.length === 0 ? (
                                <b>Nothing to Buy</b>
                            ) : null}
                            <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                                {totalMinutes > 0 && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Clock className="size-4" aria-hidden /> {totalMinutes} min
                                    </span>
                                )}
                                {recipe.servings && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Users className="size-4" aria-hidden /> {recipe.servings} Servings
                                    </span>
                                )}
                                {recipe.difficulty && <Badge variant="secondary">{NormalString(recipe.difficulty)}</Badge>}
                            </span>
                        </div>

                        {/* Stacked rather than side by side: "You need" is usually much longer than "You have",
                            so two columns left a lot of empty space. Each list flows into two columns instead. */}
                        <IngredientList tone="have" title="You Have" items={have} emptyText="Nothing from your list is used here." />
                        <IngredientList tone="need" title="You Need" items={need} emptyText="You have everything!" showCost />

                        {steps.length > 0 && (
                            <Collapsible open={stepsOpen} onOpenChange={setStepsOpen} className="pt-1">
                                <CollapsibleTrigger asChild>
                                    <Button variant="outline" className="min-h-10 w-full">
                                        {stepsOpen ? "Hide Steps" : "Show Steps"}
                                        {stepsOpen ? <ChevronUp /> : <ChevronDown />}
                                    </Button>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                    <ol className="list-decimal space-y-2 pl-5 pt-4 text-sm text-muted-foreground">
                                        {steps.map((step, i) => (
                                            <li key={i}>{step}</li>
                                        ))}
                                    </ol>
                                </CollapsibleContent>
                            </Collapsible>
                        )}
                    </CardContent>
                </CollapsibleContent>

                <CollapsibleTrigger asChild>
                    <Button variant="ghost" className="min-h-11 w-full rounded-none border-t">
                        {open ? "Hide Details" : "Show Details"}
                        {open ? <ChevronUp /> : <ChevronDown />}
                    </Button>
                </CollapsibleTrigger>
            </Collapsible>
        </Card>
    )
}

interface IngredientListProps {
    tone: "have" | "need";
    title: string;
    items: Ingredient[];
    emptyText: string;
    showCost?: boolean;
}

const TONES: Record<IngredientListProps["tone"], { icon: LucideIcon; panel: string; heading: string }> = {
    // Green and solid for what you have; dashed for what you'd need to buy (matching the chips above)
    have: { icon: Check, panel: "border-primary/40 bg-primary/5", heading: "text-primary" },
    need: { icon: ShoppingBasket, panel: "border-dashed border-foreground/25", heading: "text-foreground" },
};

/** One titled panel of ingredients. Items flow into two columns on wider screens to use the width. */
function IngredientList({ tone, title, items, emptyText, showCost }: IngredientListProps) {
    const { icon: Icon, panel, heading } = TONES[tone];
    const headingId = `${tone}-${title.replace(/\s+/g, "-").toLowerCase()}`;
    return (
        <section aria-labelledby={headingId} className={cn("space-y-2 rounded-lg border px-3 py-2.5", panel)}>
            <h4 id={headingId} className={cn("flex items-center gap-1.5 text-sm font-semibold", heading)}>
                <Icon className="size-4" aria-hidden />
                {title}
                <span className="font-normal text-muted-foreground">({items.length})</span>
            </h4>
            {items.length === 0 ? (
                <p className="text-sm text-muted-foreground">{emptyText}</p>
            ) : (
                <ul className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                    {items.map((ing) => (
                        <li key={ing.ingredientId} className="flex gap-2">
                            <span>{NormalString(ing.name)}</span>
                            <span className="ml-auto text-right text-muted-foreground">
                                {formatAmount(ing)}
                                {showCost && formatCost(ing.cost) ? ` · ${formatCost(ing.cost)}` : ""}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

function formatAmount(ing: Ingredient): string {
    return formatQuantity(ing.amount, ing.unit);
}
