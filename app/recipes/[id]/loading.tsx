import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown the moment a recipe link is clicked, while the recipe page loads. Next.js prefetches this
 * file for links on screen, so it appears instantly instead of the old page sitting there unchanged.
 * Shaped like RecipeDisplay (title, details, image, ingredients, instructions) so the page doesn't jump.
 */
export default function RecipeLoading() {
    return (
        <main
            className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6"
            aria-busy="true"
            aria-label="Loading recipe"
        >
            <Skeleton className="-mb-3 h-7 w-32" />

            <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <Skeleton className="h-9 w-2/3" />
                    <Skeleton className="size-9 rounded-full" />
                </div>
                <Skeleton className="h-4 w-64" />
            </div>

            <Skeleton className="aspect-video w-full rounded-xl" />

            <Card>
                <CardHeader className="space-y-2">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-6 w-28" />
                        <Skeleton className="h-5 w-16" />
                    </div>
                    <Skeleton className="h-3 w-full max-w-md" />
                </CardHeader>
                <CardContent className="grid gap-2 sm:grid-cols-2">
                    {Array.from({ length: 8 }, (_, i) => (
                        <Skeleton key={i} className="h-11 w-full rounded-lg" />
                    ))}
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-32" />
                </CardHeader>
                <CardContent className="space-y-3">
                    {Array.from({ length: 4 }, (_, i) => (
                        <Skeleton key={i} className="h-4 w-full" />
                    ))}
                </CardContent>
            </Card>
        </main>
    );
}
