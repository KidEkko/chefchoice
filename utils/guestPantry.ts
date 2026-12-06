// Guest pantries: what's kept in localStorage before a user has an account. Shared by the pantry
// provider and the merge server action, which both clean the list since localStorage can hold anything.
import type { Ingredient } from "@/utils/types";
import { MAX_ID_VAL, MIN_ID_VAL } from "./constants";

// localStorage key for a guest's pantry.
export const GUEST_PANTRY_KEY = "chefchoice:pantry";

// Most ingredients kept in a guest pantry.
export const MAX_GUEST_PANTRY = 300;

const MAX_NAME = 100;
const MAX_UNIT = 50;
const MAX_NOTE = 200;

// Trimmed text cut to max, or undefined when it isn't text or is empty.
function text(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, max);
  return trimmed || undefined;
}

/**
 * Turns untrusted data (parsed localStorage text, or a server action argument) into a clean ingredient
 * list: positive int ids, a name, an optional non-negative amount, short unit and note, no repeated ids
 * (first kept), and at most MAX_GUEST_PANTRY entries. Malformed entries are dropped, not fatal.
 * Names are only for display; the server looks up the real names by id when merging.
 */
export function cleanGuestPantry(value: unknown): Ingredient[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const result: Ingredient[] = [];
  for (const item of value) {
    const { ingredientId, name, amount, unit, note } = (item ?? {}) as Partial<Ingredient>;
    const cleanName = text(name, MAX_NAME);
    if (!Number.isInteger(ingredientId) || ingredientId! < MIN_ID_VAL || ingredientId! > MAX_ID_VAL) continue;
    if (!cleanName || seen.has(ingredientId!)) continue;
    seen.add(ingredientId!);

    const entry: Ingredient = { ingredientId: ingredientId!, name: cleanName };
    if (typeof amount === "number" && Number.isFinite(amount) && amount >= 0) entry.amount = amount;
    const cleanUnit = text(unit, MAX_UNIT);
    if (cleanUnit) entry.unit = cleanUnit;
    const cleanNote = text(note, MAX_NOTE);
    if (cleanNote) entry.note = cleanNote;
    result.push(entry);
    if (result.length === MAX_GUEST_PANTRY) break;
  }
  return result;
}

// Parses the stored localStorage text, treating anything unreadable as an empty pantry.
export function parseGuestPantry(raw: string | null): Ingredient[] {
  try {
    return cleanGuestPantry(JSON.parse(raw ?? "[]"));
  } catch {
    return [];
  }
}
