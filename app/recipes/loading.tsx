import { Skeleton } from "@/components/ui/skeleton";
import { RecipeCardSkeleton } from "@/components/recipe/RecipeCardSkeleton";

/**
 * Shown right away when opening the Recipes page, while the recipes load. Shaped like RecipesDisplay
 * (title and count, Filter & Sort, the two search boxes, then a grid of cards) so nothing jumps when the
 * real page arrives. Changing a filter or page doesn't show this: those keep the current results on
 * screen (dimmed) until the new ones are ready. Recipe pages have their own placeholder in [id]/loading.tsx.
 */
export default function RecipesLoading() {
    return (
        <main
            className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6"
            aria-busy="true"
            aria-label="Loading recipes"
        >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-40" />
                    <Skeleton className="h-4 w-36" />
                </div>
                <Skeleton className="h-7 w-28 rounded-lg" />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
                <Skeleton className="h-8 w-full rounded-lg sm:max-w-xs" />
                <Skeleton className="h-8 w-full rounded-lg sm:max-w-md" />
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
                {Array.from({ length: 4 }, (_, i) => (
                    <RecipeCardSkeleton key={i} />
                ))}
            </div>
        </main>
    );
}
