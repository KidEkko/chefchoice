/**
 * Favorites page. Logged-in users' favorites are loaded here on the server; guests' are only in their
 * browser, so GuestFavorites loads them from the client instead.
 */
import { verifySession } from "@/lib/session";
import { GetFavoriteRecipesPage } from "@/utils/queries/favorites";
import { FavoritesDisplay } from "./FavoritesDisplay";
import { GuestFavorites } from "./GuestFavorites";
import { parseFavoriteListParams, type FavoritesPageSearchParams } from "./params";

export default async function FavoritesPage({ searchParams }: { searchParams: Promise<FavoritesPageSearchParams> }) {
    const { page, offset, sort, sortClause } = parseFavoriteListParams(await searchParams);
    const user = await verifySession();

    // Only users will need a DB Query
    if (!user) return <GuestFavorites page={page} sort={sort} />;

    // Now that we know we have a user, we can safely query with their ID
    const { recipes, totalRecipes, totalPages } = await GetFavoriteRecipesPage({ userId: user.id }, sortClause, offset);
    return (
        <FavoritesDisplay
            recipes={recipes}
            currentPage={page}
            totalPages={totalPages}
            totalRecipes={totalRecipes}
            currentSort={sort}
        />
    );
}
