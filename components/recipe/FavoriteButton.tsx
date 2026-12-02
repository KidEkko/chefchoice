"use client"

import { Heart } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useFavorites } from "@/components/providers";

interface FavoriteButtonProps {
    /** Optional because Recipe.recipeId is; without an id there's nothing to favorite, so nothing renders. */
    recipeId: number | undefined;
    recipeName: string;
    className?: string;
    size?: "icon-sm" | "icon" | "icon-lg";
}

/**
 * Heart toggle for a recipe: filled when favorited. Works for guests too (saved in this browser).
 * The label stays the same and aria-pressed carries the state, which is how screen readers expect toggles.
 */
export function FavoriteButton({ recipeId, recipeName, className, size = "icon" }: FavoriteButtonProps) {
    const { isFavorite, toggle } = useFavorites();
    if (recipeId === undefined) return null;
    const on = isFavorite(recipeId);

    return (
        <Button
            type="button"
            variant="ghost"
            size={size}
            aria-label={`Favorite ${recipeName}`}
            aria-pressed={on}
            title={on ? "Remove from Favorites" : "Add to Favorites"}
            onClick={() => toggle(recipeId)}
            className={cn("shrink-0 rounded-full text-muted-foreground hover:text-rose-500", on && "text-rose-500", className)}
        >
            <Heart className={cn("size-5", on && "fill-current")} aria-hidden />
        </Button>
    );
}
