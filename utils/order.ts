/**
 * Returns `items` sorted to match the order of `ids` (items whose id isn't in `ids` are dropped).
 * Used after `WHERE id = ANY(...)` queries, which return rows in no guaranteed order.
 */
export function orderByIds<T>(items: T[], ids: number[], getId: (item: T) => number | undefined): T[] {
  const byId = new Map<number, T>();
  for (const item of items) {
    const id = getId(item);
    if (id !== undefined) byId.set(id, item);
  }
  return ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}
