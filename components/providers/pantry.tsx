"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { GetUserPantry, MergeGuestPantry } from "@/lib/actions/pantry";
import { UpdatePantry } from "@/utils/api/endpoints";
import type { ApiResult } from "@/utils/api/request";
import { GUEST_PANTRY_KEY, cleanGuestPantry, parseGuestPantry } from "@/utils/guestPantry";
import { Ingredient, Pantry } from "@/utils/types";
import { useUser } from "./user";
import { readStored, useStoredString, writeStored } from "./localStore";

export interface PantryContextType {
  /** The current pantry: the account's when logged in, this browser's otherwise. */
  pantry: Pantry | undefined;
  /** Replaces the pantry: saved to the account when logged in, to this browser otherwise. */
  save: (ingredients: Ingredient[]) => Promise<ApiResult<Pantry>>;
  /** True when there's no logged-in user, so the pantry lives in this browser only. */
  isGuest: boolean;
}

interface PantryProviderProps {
  children?: ReactNode;
}

const PantryContext = createContext<PantryContextType | undefined>(undefined);

export function usePantry(): PantryContextType {
  const context = useContext(PantryContext);
  if (context === undefined) {
    throw new Error("usePantry must be used within a PantryProvider");
  }
  return context;
}

/**
 * Pantry for everyone: logged-in users' is saved in the database, guests' in localStorage.
 * When a guest logs in or signs up, their localStorage pantry is added to the account and cleared.
 * Works the same way as FavoritesProvider (see ./favorites.tsx).
 */
export function PantryProvider({ children }: PantryProviderProps) {
  const { user } = useUser();
  const userId = user?.id;

  const guestRaw = useStoredString(GUEST_PANTRY_KEY);
  const guestPantry = useMemo<Pantry | undefined>(
    () => (userId ? undefined : { ingredients: parseGuestPantry(guestRaw) } as Pantry),
    [userId, guestRaw],
  );

  const [accountPantry, setAccountPantry] = useState<Pantry | undefined>();

  // Switching accounts (or logging out) drops the previous user's pantry right away, during render,
  // so it isn't shown to whoever uses the browser next
  const [loadedFor, setLoadedFor] = useState(userId);
  if (loadedFor !== userId) {
    setLoadedFor(userId);
    setAccountPantry(undefined);
  }

  // Load the account pantry when a user logs in (the server reads who they are from the session cookie),
  // first adding anything they saved as a guest
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        // Read storage directly: the effect needs what's saved now, not what the last render saw
        const pending = parseGuestPantry(readStored(GUEST_PANTRY_KEY));
        if (pending.length && (await MergeGuestPantry(pending))) {
          writeStored(GUEST_PANTRY_KEY, null);
        }
        const userPantry = await GetUserPantry();
        if (!cancelled && userPantry) setAccountPantry(userPantry);
      } catch (error) {
        console.error("Failed to load pantry:", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const save = useCallback(async (ingredients: Ingredient[]): Promise<ApiResult<Pantry>> => {
    if (!userId) {
      const cleaned = cleanGuestPantry(ingredients);
      writeStored(GUEST_PANTRY_KEY, JSON.stringify(cleaned));
      return { ok: true, data: { ingredients: cleaned } as Pantry };
    }
    const result = await UpdatePantry({ ingredients } as Pantry);
    if (result.ok) setAccountPantry(result.data);
    return result;
  }, [userId]);

  const ctx = useMemo<PantryContextType>(
    () => ({ pantry: userId ? accountPantry : guestPantry, save, isGuest: !userId }),
    [userId, accountPantry, guestPantry, save]
  );

  return <PantryContext.Provider value={ctx}>{children}</PantryContext.Provider>;
}
