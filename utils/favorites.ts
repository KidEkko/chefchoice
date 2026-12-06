// Guest favorites: what's kept in localStorage before a user has an account. Shared by the client
// store and the server actions, which both clean the list since localStorage can hold anything.

import { MAX_ID_VAL, MIN_ID_VAL } from "./constants";

// localStorage key for a guest's favorites. 
export const GUEST_FAVORITES_KEY = "chefchoice:favorites";

// Most guest favorites kept. Keeps localStorage and the queries that take the list small. 
export const MAX_GUEST_FAVORITES = 200;

export interface GuestFavorite {
  id: number; // Id of the favorited recipe
  at: string; // String to track time of addition for sorting
}

/**
 * Turns untrusted data (localStorage text that's been parsed, or a server action argument) into a clean list:
 * positive int ids, valid dates no later than now, no repeated ids (first kept), and at most
 * MAX_GUEST_FAVORITES entries. Anything malformed is dropped rather than failing the whole list.
 * 
 * Confirms the following:
 *  Localstorage data is an array
 *  Id value is positive and not overflowing
 *  No duplicates
 */
export function cleanGuestFavorites(value: unknown, now = new Date()): GuestFavorite[] {
  if (!Array.isArray(value)) return [];

  // Prevent duplicates
  const seen = new Set<number>();

  const result: GuestFavorite[] = [];
  for (const item of value) {
    const current = item as GuestFavorite;
    const id = current?.id;
    const time = Date.parse(current?.at);

    if (!Number.isInteger(id) || id < MIN_ID_VAL || id > MAX_ID_VAL || seen.has(id) || Number.isNaN(time)) continue;
    
    seen.add(id);
    result.push({ id, at: new Date(Math.min(time, now.getTime())).toISOString() });
    if (result.length === MAX_GUEST_FAVORITES) break;
  }
  return result;
}

// Parses localStorage text, treating anything unreadable as an empty list.
export function parseGuestFavorites(raw: string | null): GuestFavorite[] {
  try {
    return cleanGuestFavorites(JSON.parse(raw ?? "[]"));
  } catch {
    return [];
  }
}
