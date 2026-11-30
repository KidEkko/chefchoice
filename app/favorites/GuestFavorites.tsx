"use client"

import { useEffect, useState } from "react";
import { useFavorites } from "@/components/providers";
import { GetGuestFavoritesPage } from "@/lib/actions/favorites";
import type { FavoriteRecipesPage } from "@/utils/queries/favorites";
import type { GuestFavorite } from "@/utils/favorites";
import type { FavoriteSortOption } from "./params";
import { FavoritesDisplay } from "./FavoritesDisplay";

interface GuestFavoritesProps {
    page: number;
    sort: FavoriteSortOption;
}

/**
 * Favorites page for guests. Their favorites live in localStorage, which the server can't see,
 * so this sends the list to a server action to load the recipes.
 */
export function GuestFavorites({ page, sort }: GuestFavoritesProps) {
    const { guestFavorites, ready } = useFavorites();

    // The list as it was when the page opened. Unfavoriting here empties the heart but keeps the card
    // (same as for logged-in users), so later changes to guestFavorites deliberately don't reload.
    const [listed, setListed] = useState<GuestFavorite[] | null>(null);
    if (listed === null && ready) setListed(guestFavorites);

    const [result, setResult] = useState<FavoriteRecipesPage | null>(null);

    useEffect(() => {
        if (!listed) return;
        let cancelled = false;
        GetGuestFavoritesPage(listed, sort, page)
            .then((r) => !cancelled && setResult(r))
            .catch((error) => {
                console.error("Failed to load favorites:", error);
                if (!cancelled) setResult({ recipes: [], totalRecipes: 0, totalPages: 0 });
            });
        return () => {
            cancelled = true;
        };
    }, [listed, sort, page]);

    // Placeholders until the first load; after that, older results stay up while a new sort or page loads
    return (
        <FavoritesDisplay
            recipes={result?.recipes ?? []}
            currentPage={page}
            totalPages={result?.totalPages ?? 0}
            totalRecipes={result?.totalRecipes ?? 0}
            currentSort={sort}
            isGuest
            loading={!result}
        />
    );
}
