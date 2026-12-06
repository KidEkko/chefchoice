"use client"

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info, Loader2, Plus, Search, Trash2, Undo2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePantry } from "@/components/providers";
import { PATHS, RAISED_SURFACE } from "@/utils/constants";
import { toSentenceCase } from "@/utils/strings";
import { cn } from "cn";
import { Ingredient, Pantry } from "@/utils/types";

type Status = "idle" | "saving" | "saved" | "error";

// Max search suggestions shown at once, to keep the dropdown short
const MAX_SUGGESTIONS = 8;

/**
 * Editable pantry list. Edits are kept in a local draft and only saved when the user clicks Save:
 * to the account (POST /api/updatePantry, which replaces the whole pantry) when logged in, or to this
 * browser for guests. PantryProvider decides which.
 *
 * @param ingredients every known ingredient, used for the "add ingredient" search
 */
export function PantryEditor({ ingredients }: { ingredients: Ingredient[] }) {
    const { pantry, save: savePantry, isGuest } = usePantry();

    const [draft, setDraft] = useState<Ingredient[]>(() => pantry?.ingredients ?? []);
    const [dirty, setDirty] = useState<boolean>(false);
    const [query, setQuery] = useState<string>("");
    // Whether the suggestions show: closed when focus leaves the search area (clicking away, tabbing out)
    const [searchOpen, setSearchOpen] = useState(false);
    const [status, setStatus] = useState<Status>("idle");
    const [error, setError] = useState<string>("");
    // Removals wait for Save: the row stays, crossed out, so it's clear nothing is gone until then
    const [removedIds, setRemovedIds] = useState<ReadonlySet<number>>(() => new Set());

    // The pantry loads asynchronously in PantryProvider. When it arrives (or changes after a save),
    // reset the draft to match, unless the user has unsaved edits. This is React's recommended
    // "adjust state when a prop changes" pattern, which avoids an extra effect + render.
    const [syncedPantry, setSyncedPantry] = useState<Pantry | undefined>(pantry);
    if (pantry !== syncedPantry) {
        setSyncedPantry(pantry);
        if (!dirty) setDraft(pantry?.ingredients ?? []);
    }

    const draftIds = useMemo(() => new Set(draft.map((i) => i.ingredientId)), [draft]);

    // Ingredients matching the search that aren't already in the pantry
    const suggestions = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return [];
        return ingredients
            .filter((ing) => !draftIds.has(ing.ingredientId) && ing.name.toLowerCase().includes(q))
            .sort((a, b) => a.name.localeCompare(b.name))
            .slice(0, MAX_SUGGESTIONS);
    }, [ingredients, draftIds, query]);

    function edit(next: Ingredient[]) {
        setDraft(next);
        setDirty(true);
        setStatus("idle");
    }

    function add(ing: Ingredient) {
        // Starts at 1: having an ingredient usually means having at least one of it
        edit([...draft, { ingredientId: ing.ingredientId, name: ing.name, cost: ing.cost, amount: 1 }]);
        setQuery("");
    }

    function setRemoved(id: number, removed: boolean) {
        setRemovedIds((prev) => {
            const next = new Set(prev);
            if (removed) next.add(id);
            else next.delete(id);
            return next;
        });
        setDirty(true);
        setStatus("idle");
    }

    function change(id: number, patch: Partial<Ingredient>) {
        edit(draft.map((i) => (i.ingredientId === id ? { ...i, ...patch } : i)));
    }

    function reset() {
        setDraft(pantry?.ingredients ?? []);
        setRemovedIds(new Set());
        setDirty(false);
        setStatus("idle");
    }

    async function save() {
        const kept = draft.filter((i) => !removedIds.has(i.ingredientId));
        // The API replaces the whole pantry, so an empty draft deletes everything. Confirm first.
        if (kept.length === 0 && (pantry?.ingredients.length ?? 0) > 0 &&
            !window.confirm("This will remove every ingredient from your pantry. Continue?")) {
            return;
        }

        setStatus("saving");
        const result = await savePantry(kept);
        if (!result.ok) {
            setError(result.error.message);
            setStatus("error");
            return;
        }
        setDirty(false);
        setRemovedIds(new Set());
        // PantryProvider now holds the saved pantry, which syncs the draft via the block above
        setStatus("saved");
    }

    const saving = status === "saving";
    const sorted = [...draft].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="flex flex-col gap-4">
            {isGuest && (
                <Alert>
                    <Info className="size-4" />
                    <AlertDescription>
                        <p>
                            Your pantry is saved in this browser only.{" "}
                            <Link href={PATHS.SIGNUP} className="font-medium text-primary underline-offset-4 hover:underline">Create an Account</Link>
                            {" "}or{" "}
                            <Link href={PATHS.LOGIN} className="font-medium text-primary underline-offset-4 hover:underline">Log In</Link>
                            {" "}to keep it on any device. It&apos;ll be added to your account automatically.
                        </p>
                    </AlertDescription>
                </Alert>
            )}

            {/* Add ingredient search. Focus moving between the box and its suggestions keeps the list open;
                focus leaving the whole area closes it. */}
            <div
                className="relative"
                onFocus={() => setSearchOpen(true)}
                onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setSearchOpen(false);
                }}
            >
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setSearchOpen(true);
                        }}
                        onKeyDown={(e) => e.key === "Escape" && setSearchOpen(false)}
                        placeholder="Search Ingredients to Add..."
                        aria-label="Search ingredients to add"
                        className={cn("pl-9", RAISED_SURFACE)}
                    />
                </div>
                {searchOpen && suggestions.length > 0 && (
                    <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border bg-popover shadow-md">
                        {suggestions.map((ing) => (
                            <li key={ing.ingredientId}>
                                <button
                                    type="button"
                                    // Some browsers (Safari) don't focus a button on click, so the box would
                                    // lose focus and close the list before the click lands. Keep focus put.
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => add(ing)}
                                    className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent"
                                >
                                    <Plus className="size-4" aria-hidden /> {toSentenceCase(ing.name)}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                {searchOpen && query.trim() && suggestions.length === 0 && (
                    <p className="mt-1 text-sm text-muted-foreground">No matching ingredients to add.</p>
                )}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">On Hand</CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold text-foreground">
                            {draft.length - removedIds.size} {draft.length - removedIds.size === 1 ? "Ingredient" : "Ingredients"}
                        </span>
                        {/* Pending changes are bold and colored so they're hard to miss before leaving the page */}
                        {removedIds.size > 0 && (
                            <span className="font-semibold text-destructive">· {removedIds.size} to Remove When You Save</span>
                        )}
                        {dirty && <span className="font-semibold text-foreground">· Unsaved Changes</span>}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {sorted.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            Your pantry is empty. Search above to add ingredients.
                        </p>
                    ) : (
                        <ul className="divide-y">
                            {sorted.map((ing) => (
                                <PantryRow
                                    key={ing.ingredientId}
                                    ingredient={ing}
                                    onChange={(patch) => change(ing.ingredientId, patch)}
                                    removed={removedIds.has(ing.ingredientId)}
                                    onRemove={() => setRemoved(ing.ingredientId, true)}
                                    onUndo={() => setRemoved(ing.ingredientId, false)}
                                />
                            ))}
                        </ul>
                    )}
                </CardContent>
            </Card>

            <div className="flex flex-wrap items-center gap-3">
                <Button onClick={save} disabled={!dirty || saving}>
                    {saving && <Loader2 className="animate-spin" aria-hidden />}
                    {saving ? "Saving..." : "Save Pantry"}
                </Button>
                <Button variant="outline" onClick={reset} disabled={!dirty || saving}>
                    Discard Changes
                </Button>
                <span aria-live="polite" className="text-sm">
                    {status === "saved" && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 font-semibold text-primary">
                            <CheckCircle2 className="size-4" aria-hidden /> Pantry Saved!
                        </span>
                    )}
                    {status === "error" && <span role="alert" className="text-destructive">{error}</span>}
                </span>
            </div>
        </div>
    );
}

interface PantryRowProps {
    ingredient: Ingredient;
    onChange: (patch: Partial<Ingredient>) => void;
    // Marked for removal: shown crossed out until the pantry is saved.
    removed: boolean;
    onRemove: () => void;
    onUndo: () => void;
}

// One pantry line: name plus optional amount / unit / note inputs
function PantryRow({ ingredient, removed, onChange, onRemove, onUndo }: PantryRowProps) {
    const name = toSentenceCase(ingredient.name);
    return (
        <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
            <span className="flex flex-col sm:w-40 sm:shrink-0">
                <span className={cn("font-medium", removed && "text-muted-foreground line-through")}>{name}</span>
                {removed && <span className="text-xs text-destructive">Removed · Save to Confirm</span>}
            </span>
            <div className="flex flex-1 items-center gap-2">
                <fieldset disabled={removed} className={cn("flex min-w-0 flex-1 gap-2", removed && "opacity-50")}>
                    <Input
                        type="number"
                        min={0}
                        step="any"
                        value={ingredient.amount || ""}
                        onChange={(e) => onChange({ amount: e.target.value === "" ? undefined : Number(e.target.value) })}
                        placeholder="Amt"
                        aria-label={`${name} amount`}
                        className="w-20"
                    />
                    <Input
                        value={ingredient.unit ?? ""}
                        onChange={(e) => onChange({ unit: e.target.value })}
                        placeholder="Unit"
                        aria-label={`${name} unit`}
                        className="w-24"
                    />
                    <Input
                        value={ingredient.note ?? ""}
                        onChange={(e) => onChange({ note: e.target.value })}
                        placeholder="Note"
                        aria-label={`${name} note`}
                        className="flex-1"
                    />
                </fieldset>
                {removed ? (
                    <Button variant="ghost" size="icon" onClick={onUndo} aria-label={`Undo removing ${name}`} title="Undo">
                        <Undo2 />
                    </Button>
                ) : (
                    <Button variant="ghost" size="icon" onClick={onRemove} aria-label={`Remove ${name}`} title="Remove">
                        <Trash2 />
                    </Button>
                )}
            </div>
        </li>
    );
}
