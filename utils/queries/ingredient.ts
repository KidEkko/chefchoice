import { cacheLife } from "next/cache";
import { sql } from "@/lib/db";
import { Ingredient, IngredientRow, IngredientRowsToIngredient } from "@/utils/types";

/**
 * Fetches every ingredient in the database (used by the home page picker and the pantry editor).
 * The ingredients table is small and rarely changes, so the whole table is fetched and
 * cached for hours via `'use cache'` (requires `cacheComponents` in next.config.ts).
 * Returns an empty list on DB failure so the pages still render.
 */
export async function GetIngredients(): Promise<Ingredient[]> {
  'use cache'
  cacheLife('hours')

  try {
    // cost::float8 because the Neon driver returns numeric columns as strings
    const query = (await sql`SELECT ingredient_id, name, cost::float8 AS cost, base_unit FROM ingredients ORDER BY name ASC`) as IngredientRow[];
    return IngredientRowsToIngredient(query);
  } catch (error) {
    console.error("Failed to fetch ingredients:", error);
    // Log more details about the error for debugging
    if (error instanceof Error) {
      console.error("Error details:", error.message, error.stack);
    }
    return [];
  }
}

/**
 * Ingredients used by at least one live recipe: the suggestions for the /recipes ingredient filter.
 * Ingredients that only exist in someone's pantry are left out, since picking one could never match.
 * Cached like GetIngredients, so an ingredient from a newly added recipe can take a few hours to appear.
 */
export async function GetRecipeIngredients(): Promise<Ingredient[]> {
  'use cache'
  cacheLife('hours')

  try {
    const query = (await sql`
      SELECT i.ingredient_id, i.name, i.cost::float8 AS cost, i.base_unit
      FROM ingredients i
      WHERE EXISTS (
        SELECT 1 FROM recipe_to_ingredients rti
        JOIN recipes r USING (recipe_id)
        WHERE rti.ingredient_id = i.ingredient_id AND NOT r.is_deleted
      )
      ORDER BY i.name ASC
    `) as IngredientRow[];
    return IngredientRowsToIngredient(query);
  } catch (error) {
    console.error("Failed to fetch recipe ingredients:", error);
    return [];
  }
}

/**
 * For callers that pick from the existing ingredient list (the pantry editor): keeps only entries whose
 * ingredientId exists, fills in the stored name, and drops repeated ids (keeping the first).
 * Never inserts, so a request can't add new ingredients this way. Free-text names go through
 * WithCanonicalIngredients instead.
 */
export async function WithExistingIngredientIds(ingredients: Ingredient[]): Promise<Ingredient[]> {
  const ids = [...new Set(ingredients.map((ing) => Number(ing.ingredientId)).filter(Number.isInteger))];
  if (!ids.length) return [];

  const rows = (await sql`SELECT ingredient_id, name FROM ingredients WHERE ingredient_id = ANY(${ids}::int[])`) as
    { ingredient_id: number; name: string }[];
  const names = new Map(rows.map((r) => [r.ingredient_id, r.name]));

  const seen = new Set<number>();
  const result: Ingredient[] = [];
  for (const ing of ingredients) {
    const id = Number(ing.ingredientId);
    const name = names.get(id);
    if (name === undefined || seen.has(id)) continue;
    seen.add(id);
    result.push({ ...ing, ingredientId: id, name });
  }
  return result;
}

interface ResolvedRow { input: string; id: number; name: string }

/**
 * Resolves free-text ingredient names to canonical ingredient ids, in a single query:
 *   1. exact match on ingredients.name
 *   2. otherwise a match in ingredient_aliases (e.g. "plain flour" → flour)
 *   3. otherwise the name is inserted as a brand-new ingredient
 * Names are trimmed + lowercased first. Returns a map keyed by the normalized input name.
 */
export async function ResolveIngredientNames(names: string[]): Promise<Map<string, { id: number; name: string }>> {
  // The final SELECT can't see rows inserted by the `inserted` CTE (same snapshot), hence the UNION ALL.
  const rows = (await sql`
    WITH input AS (
      SELECT DISTINCT lower(trim(n)) AS name FROM unnest(${names}::text[]) AS n WHERE trim(n) <> ''
    ),
    matched AS (
      SELECT input.name AS input, coalesce(i.ingredient_id, a.ingredient_id) AS id
      FROM input
      LEFT JOIN ingredients i ON i.name = input.name
      LEFT JOIN ingredient_aliases a ON a.alias = input.name
    ),
    inserted AS (
      INSERT INTO ingredients (name)
      SELECT input FROM matched WHERE id IS NULL
      ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
      RETURNING ingredient_id, name
    )
    SELECT m.input, i.ingredient_id AS id, i.name
    FROM matched m JOIN ingredients i ON i.ingredient_id = m.id
    UNION ALL
    SELECT name AS input, ingredient_id AS id, name FROM inserted
  `) as ResolvedRow[];

  return new Map(rows.map((r) => [r.input, { id: r.id, name: r.name }]));
}

/**
 * Gives each ingredient its canonical id + name (see ResolveIngredientNames) and merges entries that
 * resolve to the same ingredient (e.g. "egg" and "eggs" in one submission). The first entry is kept and
 * the others' amount/unit are appended to its note, since amounts are free text and can't be summed.
 * Entries with blank names are dropped.
 */
export async function WithCanonicalIngredients(ingredients: Ingredient[]): Promise<Ingredient[]> {
  const resolved = await ResolveIngredientNames(ingredients.map((ing) => ing.name ?? ""));
  const byId = new Map<number, Ingredient>();

  for (const ing of ingredients) {
    const match = resolved.get((ing.name ?? "").trim().toLowerCase());
    if (!match) continue;

    const existing = byId.get(match.id);
    if (!existing) {
      byId.set(match.id, { ...ing, ingredientId: match.id, name: match.name });
      continue;
    }
    const extra = [ing.amount, ing.unit, ing.note].filter((v) => v !== undefined && v !== null && String(v).trim()).join(" ");
    if (extra) existing.note = existing.note ? `${existing.note}; + ${extra}` : `+ ${extra}`;
  }
  return [...byId.values()];
}
