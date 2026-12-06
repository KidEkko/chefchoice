"use client" 

/**
 * Error page shown in case of errors during rendering.
 * Allows user to try reloading the page
 */

import { useEffect, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PATHS } from "@/utils/constants";

interface ErrorPageProps {
    error: Error & { digest?: string }; // Shape of errors in Server Components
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
                    <Link href={PATHS.HOME}>Go Home</Link>
                </Button>
                <Button asChild variant="outline">
                    <Link href={PATHS.RECIPES}>Browse Recipes</Link>
                </Button>
            </div>
            {/* 
                The digest matches the error in the server logs, so a bug report can point to the right entry.
                Useful for users to report errors in a scaled up version of the website. 
            */}
            {error.digest && (
                <p className="text-xs text-muted-foreground">
                    Error ID: <code className="font-mono">{error.digest}</code>
                </p>
            )}
        </main>
    );
}
