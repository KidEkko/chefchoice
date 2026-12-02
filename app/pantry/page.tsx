/**
 * Pantry page: lets anyone view and edit the ingredients they keep on hand. Logged-in users' pantries
 * are saved to their account; guests' are saved in the browser (see components/providers/pantry.tsx).
 *
 * The ingredient list is fetched on the server (cached). The user's pantry itself comes from
 * the client-side PantryProvider, so this page doesn't block prerendering on cookie access.
 */
import { Suspense } from "react";
import { PantryEditor } from "@/components/pantry/PantryEditor";
import { Skeleton } from "@/components/ui/skeleton";
import { GetIngredients } from "@/utils/queries/ingredient";

export default function PantryPage() {
    return (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold">Your Pantry</h1>
                <p className="text-muted-foreground">
                    Keep track of what you have on hand. Pantry items are pre-selected when finding recipes.
                </p>
            </div>
            <Suspense fallback={<PantryEditorSkeleton />}>
                <PantryEditorWrapper />
            </Suspense>
        </main>
    );
}

async function PantryEditorWrapper() {
    const ingredients = await GetIngredients();
    return <PantryEditor ingredients={ingredients} />;
}

function PantryEditorSkeleton() {
    return (
        <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-48 w-full rounded-xl" />
        </div>
    );
}
