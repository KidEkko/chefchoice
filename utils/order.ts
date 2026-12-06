// Slightly excessive ordering function. 
// Currently only used by Recommendation endpoint, but could have applications for Meal Prepping
export function orderByIds<T>(items: T[], ids: number[], getId: (item: T) => number | undefined): T[] {
  const byId = new Map<number, T>();
  for (const item of items) {
    const id = getId(item);
    if (id !== undefined) byId.set(id, item);
  }
  return ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
}
