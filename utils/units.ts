/**
 * Ingredient amount/unit normalization, shared by the UI (formatQuantity) and
 * scripts/normalizeUnits.ts (which rewrites the stored data with normalizeUnit / normalizeAmount).
 *
 * Stored form: units are lowercase and canonical. Measurements are abbreviations that never change
 * ("tbsp", "g"); countable words are stored singular ("cup", "clove") and pluralized for display.
 * No path-alias imports here, so the script can import this file directly.
 */

/** Abbreviated units: the same for any amount ("1 tbsp", "3 tbsp") */
const INVARIANT_UNITS = ["tsp", "tbsp", "g", "kg", "ml", "l", "oz", "lb", "whole"] as const;

/** Word units stored singular and pluralized for amounts above 1 */
const COUNT_UNITS = ["cup", "clove", "slice", "bunch", "can", "strip", "sprig", "head", "stick", "scoop", "part"] as const;

export const CANONICAL_UNITS: ReadonlySet<string> = new Set<string>([...INVARIANT_UNITS, ...COUNT_UNITS]);

const SYNONYMS: Record<string, string> = {
  tablespoon: "tbsp", tablespoons: "tbsp", tbsp: "tbsp", tbsps: "tbsp", tbs: "tbsp", tbls: "tbsp", tblsp: "tbsp", tbl: "tbsp",
  teaspoon: "tsp", teaspoons: "tsp", tsp: "tsp", tsps: "tsp",
  gram: "g", grams: "g", gr: "g",
  kilogram: "kg", kilograms: "kg", kgs: "kg",
  millilitre: "ml", millilitres: "ml", milliliter: "ml", milliliters: "ml",
  litre: "l", litres: "l", liter: "l", liters: "l",
  ounce: "oz", ounces: "oz",
  pound: "lb", pounds: "lb", lbs: "lb",
};

const PLURALS: Record<string, string> = { bunch: "bunches" };

/**
 * Canonical spelling of a unit: "Tablespoons" → "tbsp", "Cloves" → "clove", "Bunch" → "bunch".
 * Unknown units are returned lowercased and trimmed, so nothing is lost.
 */
export function normalizeUnit(unit: string | null | undefined): string {
  const u = (unit ?? "").trim().toLowerCase().replace(/\.$/, "");
  if (!u) return "";
  if (SYNONYMS[u]) return SYNONYMS[u];
  if (CANONICAL_UNITS.has(u)) return u;
  // Plural of a count unit: "cups" → "cup", "bunches" → "bunch"
  for (const unitName of COUNT_UNITS) {
    if (u === (PLURALS[unitName] ?? `${unitName}s`)) return unitName;
  }
  return u;
}

const UNICODE_FRACTIONS: Record<string, string> = {
  "¼": "1/4", "½": "1/2", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8",
};

/** Replaces unicode fractions with ASCII ones: "½" → "1/2", "1½" → "1 1/2" */
export function normalizeAmount(amount: string | number | null | undefined): string {
  let a = String(amount ?? "").trim();
  for (const [glyph, ascii] of Object.entries(UNICODE_FRACTIONS)) {
    a = a.replace(new RegExp(`(\\d)\\s*${glyph}`, "g"), `$1 ${ascii}`).replaceAll(glyph, ascii);
  }
  return a.replace(/\s+/g, " ");
}

/** Numeric value of an amount like "2", "1.5", "1/2" or "1 1/2"; NaN if it isn't one */
export function amountValue(amount: string | number | null | undefined): number {
  const a = normalizeAmount(amount);
  const mixed = a.match(/^(\d+) (\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = a.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  return /^\d+(\.\d+)?$/.test(a) ? Number(a) : NaN;
}

/**
 * Display text for an amount and unit: "2 cups", "1/2 cup", "3 tbsp", "1 bunch", "bunch" (no amount).
 * Normalizes as it goes, so data that wasn't cleaned up still displays consistently.
 */
export function formatQuantity(amount: string | number | null | undefined, unit: string | null | undefined): string {
  const a = normalizeAmount(amount);
  let u = normalizeUnit(unit);
  if (u && (COUNT_UNITS as readonly string[]).includes(u) && amountValue(a) > 1) u = PLURALS[u] ?? `${u}s`;
  return [a, u].filter(Boolean).join(" ");
}
