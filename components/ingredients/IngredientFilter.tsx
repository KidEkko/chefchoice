"use client"

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RAISED_SURFACE } from "@/utils/constants";
import { toSentenceCase } from "@/utils/strings";
import { Ingredient } from "@/utils/types";

const MAX_SUGGESTIONS = 8;

interface IngredientFilterProps {
    ingredients: Ingredient[]; // Ingredients to pick from
    selectedIds: readonly number[];
    pantryIds: ReadonlySet<number>; // Ids in the user's pantry
    maxSelected: number;
    onChange: (ids: number[]) => void;
}

/**
 * Search box with suggestions for picking ingredients, plus a removable chip for each pick.
 * Fully controlled: the parent keeps the selection in the URL.
 */
export function IngredientFilter({ ingredients, selectedIds, pantryIds, maxSelected, onChange }: IngredientFilterProps) {
    const [query, setQuery] = useState<string>("");
    const [open, setOpen] = useState<boolean>(false);
    const [activeIndex, setActiveIndex] = useState<number>(0);
    const listId = useId();

    const byId = useMemo(() => new Map(ingredients.map((ing) => [ing.ingredientId, ing])), [ingredients]);
    // Ids without a known ingredient (e.g. hand-edited URLs) get no chip; the query just matches nothing for them
    const selected = selectedIds.flatMap((id) => byId.get(id) ?? []);
    const full = selectedIds.length >= maxSelected;

    // Names starting with the query come first ("egg" before "eggplant" before "nutmeg"), then alphabetical
    const suggestions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        return ingredients
            .filter((ing) => !selectedIds.includes(ing.ingredientId) && ing.name.toLowerCase().includes(q))
            .sort((a, b) =>
                Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)) ||
                a.name.localeCompare(b.name))
            .slice(0, MAX_SUGGESTIONS);
    }, [ingredients, selectedIds, query]);

    const showList = open && query.trim() !== "";
    const active = Math.min(activeIndex, suggestions.length - 1);

    const add = (id: number) => {
        if (full) return;
        onChange([...selectedIds, id]);
        setQuery("");
        setActiveIndex(0);
    };
    const remove = (id: number) => onChange(selectedIds.filter((s) => s !== id));

    // Key monitoring to allow user to use keyboard for selecting ingredients from dropdown
    const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!suggestions.length) return;
            setOpen(true);
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActiveIndex((active + step + suggestions.length) % suggestions.length);
        } else if (e.key === "Enter" && showList && suggestions[active]) {
            e.preventDefault();
            add(suggestions[active].ingredientId);
        } else if (e.key === "Escape") {
            setOpen(false);
        } else if (e.key === "Backspace" && query === "" && selectedIds.length) {
            // Backspace in an empty box removes the last chip, like most tag inputs
            remove(selectedIds[selectedIds.length - 1]);
        }
    };

    return (
        <div className="flex flex-col gap-2">
            <div className="relative w-full sm:max-w-md">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                    role="combobox"
                    aria-label="Filter recipes by ingredient"
                    aria-expanded={showList}
                    aria-controls={listId}
                    aria-autocomplete="list"
                    aria-activedescendant={showList && suggestions[active] ? `${listId}-${active}` : undefined}
                    placeholder={full ? `Up to ${maxSelected} Ingredients` : "Filter by Ingredient…"}
                    disabled={full}
                    className={cn("pl-8", RAISED_SURFACE)}
                    value={query}
                    onChange={(e) => {
                        setQuery(e.target.value);
                        setOpen(true);
                        setActiveIndex(0);
                    }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setOpen(false)}
                    onKeyDown={onKeyDown}
                />
                {showList && (
                    <ul
                        id={listId}
                        role="listbox"
                        className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
                    >
                        {suggestions.length === 0 ? (
                            <li className="px-2 py-1.5 text-sm text-muted-foreground">No recipes use that ingredient</li>
                        ) : (
                            suggestions.map((ing, i) => (
                                <li
                                    key={ing.ingredientId}
                                    id={`${listId}-${i}`}
                                    role="option"
                                    aria-selected={i === active}
                                    // mousedown would blur the input (closing the list) before the click lands
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => add(ing.ingredientId)}
                                    onMouseEnter={() => setActiveIndex(i)}
                                    className={cn(
                                        "flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm",
                                        i === active && "bg-accent text-accent-foreground",
                                    )}
                                >
                                    {toSentenceCase(ing.name)}
                                    {pantryIds.has(ing.ingredientId) && (
                                        <span className="text-xs text-muted-foreground">In Pantry</span>
                                    )}
                                </li>
                            ))
                        )}
                    </ul>
                )}
            </div>

            {selected.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                    {selected.map((ing) => (
                        // The whole chip is the remove button: a bigger target than a small × alone
                        <Badge
                            key={ing.ingredientId}
                            asChild
                            className={cn("h-6 pr-1.5 hover:opacity-80", searchedChipClass(pantryIds.has(ing.ingredientId)))}
                        >
                            <button type="button" aria-label={`Remove ${ing.name}`} onClick={() => remove(ing.ingredientId)}>
                                {toSentenceCase(ing.name)}
                                <X aria-hidden />
                            </button>
                        </Badge>
                    ))}
                    {selected.length > 1 && (
                        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => onChange([])}>
                            Clear All
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Chip colors for searched ingredients, shared with RecipeCard so both read the same way:
 * amber means you searched for it, filled means it's in your pantry, dashed means you'd need to buy it.
 * Dark text on amber in both themes, since the amber is light enough that white text would be hard to read.
 */
export function searchedChipClass(inPantry: boolean): string {
    return inPantry
        ? "border-chart-2 bg-chart-2 text-neutral-950"
        : "border-dashed border-chart-2 bg-chart-2/15 text-foreground";
}
