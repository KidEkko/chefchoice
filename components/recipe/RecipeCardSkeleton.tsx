import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder shaped like RecipeCard (image, title and heart, details, progress bar, chips) for loading screens. */
export function RecipeCardSkeleton() {
    return (
        <Card className="h-full overflow-hidden pt-0">
            <Skeleton className="aspect-[4/3] w-full rounded-none" />
            <CardHeader className="gap-3">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-1 flex-col gap-3">
                        <Skeleton className="h-6 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                    </div>
                    <Skeleton className="size-8 rounded-full" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
                {[16, 20, 14, 24, 18].map((w, i) => (
                    <Skeleton key={i} className="h-5 rounded-full" style={{ width: `${w * 4}px` }} />
                ))}
            </CardContent>
        </Card>
    );
}
