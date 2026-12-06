/**
 * 404 page. Shown for unknown routes and whenever a page calls notFound()
 * (e.g. /recipes/[id] with an id that doesn't exist).
 */
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PATHS } from "@/utils/constants";

export default function NotFound() {
    return (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
            <p className="text-sm font-medium text-muted-foreground">404</p>
            <h1 className="text-2xl font-semibold">Page Not Found</h1>
            <p className="text-muted-foreground">We couldn&apos;t find what you were looking for.</p>
            <div className="flex gap-3">
                <Button asChild>
                    <Link href={PATHS.HOME}>Go Home</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href={PATHS.RECIPES}>Browse Recipes</Link>
                </Button>
            </div>
        </main>
    );
}
