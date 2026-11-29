/**
 * Ingredient costs are rough estimates: the typical US grocery cost of using an ingredient once in a
 * recipe, not scaled by the amount (see scripts/ingredient-costs.json).
 */
export const COST_ESTIMATE_NOTE = "Costs are rough estimates based on typical US grocery prices.";

/**
 * "$1.50" for a positive cost, "" for zero or missing (e.g. water), so free items don't show a price.
 * Accepts strings too, since Postgres numeric columns can arrive as strings from the Neon driver.
 */
export function formatCost(cost: number | string | null | undefined): string {
  const value = Number(cost);
  return Number.isFinite(value) && value > 0 ? `$${value.toFixed(2)}` : "";
}

/** Sum of ingredient costs, treating missing or invalid values as 0 */
export function sumCosts(items: { cost?: number | string | null }[]): number {
  return items.reduce((total, item) => {
    const value = Number(item.cost);
    return total + (Number.isFinite(value) ? value : 0);
  }, 0);
}
