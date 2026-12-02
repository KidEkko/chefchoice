"use client"

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { RAISED_SURFACE } from "@/utils/constants";

/** How long typing has to pause before the search runs, so each keystroke isn't its own request. */
export const SEARCH_DELAY_MS = 300;

interface RecipeNameSearchProps {
    /** The search the current results were made with (from ?q=). */
    query: string;
    /** Called with the trimmed text once typing pauses. */
    onSearch: (query: string) => void;
    maxLength: number;
}

/**
 * Search box for recipe names. The text box updates on every keystroke; onSearch runs once typing pauses.
 */
export function RecipeNameSearch({ query, onSearch, maxLength }: RecipeNameSearchProps) {
    const [value, setValue] = useState(query);
    // The last search this box sent, and the last query it saw from the URL
    const [sent, setSent] = useState(query);
    const [seen, setSeen] = useState(query);

    // When the URL changes, follow it only if the change came from somewhere else (Clear Filters, the
    // back button). If it's our own search arriving, keep the text: the user may have typed more since.
    if (query !== seen) {
        setSeen(query);
        if (query !== sent) {
            setValue(query);
            setSent(query);
        }
    }

    useEffect(() => {
        const next = value.trim();
        if (next === sent) return;
        const timer = setTimeout(() => {
            setSent(next);
            onSearch(next);
        }, SEARCH_DELAY_MS);
        // Typing again before the delay is up cancels this one and starts a new wait
        return () => clearTimeout(timer);
    }, [value, sent, onSearch]);

    return (
        <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
                type="search"
                aria-label="Search recipes by name"
                placeholder="Search recipes…"
                className={cn("pl-8 pr-8 [&::-webkit-search-cancel-button]:hidden", RAISED_SURFACE)}
                maxLength={maxLength}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setValue("")}
            />
            {value && (
                <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setValue("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                >
                    <X className="size-4" aria-hidden />
                </button>
            )}
        </div>
    );
}
