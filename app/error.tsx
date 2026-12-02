"use client" // Error boundaries must be Client Components

/**
 * Error page. Next.js shows this in place of any page that throws while rendering, inside the normal
 * layout (sidebar and header stay, so the user can still navigate away). Styled like not-found.tsx.
 *
 * Errors in the root layout itself aren't caught here; that would need app/global-error.tsx.
 */
import { useEffect, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorPageProps {
    /** In production, errors from Server Components arrive with a generic message and a digest instead. */
    error: Error & { digest?: string };
    /** Re-fetches and re-renders the page. Replaces this screen if it works the second time. */
    retry: () => void;
}

export default function ErrorPage({ error, retry }: ErrorPageProps) {
    const [retrying, startRetry] = useTransition();

    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
            <AlertTriangle className="size-10 text-destructive" aria-hidden />
            <h1 className="text-2xl font-semibold">Something Went Wrong</h1>
            <p className="max-w-md text-muted-foreground">
                This page ran into a problem while loading. It&apos;s often temporary, so try again in a moment.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
                <Button onClick={() => startRetry(retry)} disabled={retrying}>
                    {retrying ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
                    {retrying ? "Trying Again..." : "Try Again"}
                </Button>
                <Button asChild variant="outline">
                    <Link href="/">Go Home</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href="/recipes">Browse Recipes</Link>
                </Button>
            </div>
            {/* The digest matches the error in the server logs, so a bug report can point to the right entry */}
            {error.digest && (
                <p className="text-xs text-muted-foreground">
                    Error ID: <code className="font-mono">{error.digest}</code>
                </p>
            )}
        </main>
    );
}
