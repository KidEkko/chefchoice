// Guest favorites: what's kept in localStorage before a user has an account. Shared by the client
// store and the server actions, which both clean the list since localStorage can hold anything.

/** localStorage key for a guest's favorites. */
export const GUEST_FAVORITES_KEY = "chefchoice:favorites";

/** Most guest favorites kept. Keeps localStorage and the queries that take the list small. */
export const MAX_GUEST_FAVORITES = 200;

export interface GuestFavorite {
  /** Recipe id */
  id: number;
  /** When it was favorited (ISO string), for the "recently favorited" sort */
  at: string;
}

/**
 * Turns untrusted data (localStorage text that's been parsed, or a server action argument) into a clean list:
 * positive int ids, valid dates no later than now, no repeated ids (first kept), and at most
 * MAX_GUEST_FAVORITES entries. Anything malformed is dropped rather than failing the whole list.
 */
export function cleanGuestFavorites(value: unknown, now = new Date()): GuestFavorite[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const result: GuestFavorite[] = [];
  for (const item of value) {
    const id = (item as GuestFavorite)?.id;
    const time = Date.parse((item as GuestFavorite)?.at);
    if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647 || seen.has(id) || Number.isNaN(time)) continue;
    seen.add(id);
    result.push({ id, at: new Date(Math.min(time, now.getTime())).toISOString() });
    if (result.length === MAX_GUEST_FAVORITES) break;
  }
  return result;
}

/** Parses the stored localStorage text, treating anything unreadable as an empty list. */
export function parseGuestFavorites(raw: string | null): GuestFavorite[] {
  try {
    return cleanGuestFavorites(JSON.parse(raw ?? "[]"));
  } catch {
    return [];
  }
}
