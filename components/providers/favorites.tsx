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
import { useRouter } from "next/navigation";
import { GetFavoriteIds, MergeGuestFavorites, SetFavorite } from "@/lib/actions/favorites";
import { GUEST_FAVORITES_KEY, MAX_GUEST_FAVORITES, parseGuestFavorites, type GuestFavorite } from "@/utils/favorites";
import { useUser } from "./user";
import { readStored, useHydrated, useStoredString, writeStored } from "./localStore";

export interface FavoritesContextType {
  isFavorite: (recipeId: number) => boolean;
  toggle: (recipeId: number) => void;
  /** True when there's no logged-in user, so favorites live in this browser only. */
  isGuest: boolean;
  /** A guest's favorites, newest first. Empty for logged-in users. */
  guestFavorites: GuestFavorite[];
  /** False until the browser's saved favorites have been read (always false during the server render). */
  ready: boolean;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export function useFavorites(): FavoritesContextType {
  const context = useContext(FavoritesContext);
  if (context === undefined) {
    throw new Error("useFavorites must be used within a FavoritesProvider");
  }
  return context;
}

/**
 * Favorites for everyone: logged-in users' live in the database, guests' in localStorage.
 * When a guest logs in or signs up, their localStorage favorites are merged into the account and cleared.
 */
export function FavoritesProvider({ children }: { children?: ReactNode }) {
  const { user } = useUser();
  const userId = user?.id;
  const router = useRouter();
  const hydrated = useHydrated();

  const guestRaw = useStoredString(GUEST_FAVORITES_KEY);
  const guestFavorites = useMemo(() => (userId ? [] : parseGuestFavorites(guestRaw)), [userId, guestRaw]);

  const [accountIds, setAccountIds] = useState<ReadonlySet<number>>(() => new Set());
  const [accountReady, setAccountReady] = useState(false);

  // Switching accounts (or logging out) drops the previous user's favorites right away, during render,
  // rather than showing them until the new list arrives
  const [loadedFor, setLoadedFor] = useState(userId);
  if (loadedFor !== userId) {
    setLoadedFor(userId);
    setAccountIds(new Set());
    setAccountReady(false);
  }

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        // Read storage directly: the effect needs what's saved now, not what the last render saw
        const pending = parseGuestFavorites(readStored(GUEST_FAVORITES_KEY));
        if (pending.length && (await MergeGuestFavorites(pending))) {
          writeStored(GUEST_FAVORITES_KEY, null);
          // A server-rendered favorites page may have loaded before the merge finished
          router.refresh();
        }
        const ids = await GetFavoriteIds();
        if (!cancelled) {
          setAccountIds(new Set(ids));
          setAccountReady(true);
        }
      } catch (error) {
        console.error("Failed to load favorites:", error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, router]);

  const toggle = useCallback((recipeId: number) => {
    if (!userId) {
      // Newest first, so the stored order is also the "recently favorited" order
      const current = parseGuestFavorites(readStored(GUEST_FAVORITES_KEY));
      const next = current.some((g) => g.id === recipeId)
        ? current.filter((g) => g.id !== recipeId)
        : [{ id: recipeId, at: new Date().toISOString() }, ...current].slice(0, MAX_GUEST_FAVORITES);
      writeStored(GUEST_FAVORITES_KEY, JSON.stringify(next));
      return;
    }

    // Logged in: update the heart now, save in the background, and undo it if the save fails
    const favorite = !accountIds.has(recipeId);
    const apply = (on: boolean) => (ids: ReadonlySet<number>) => {
      const next = new Set(ids);
      if (on) next.add(recipeId);
      else next.delete(recipeId);
      return next;
    };
    setAccountIds(apply(favorite));
    SetFavorite(recipeId, favorite)
      .then((ok) => {
        if (!ok) throw new Error("Not saved");
      })
      .catch((error) => {
        console.error("Failed to save favorite:", error);
        setAccountIds(apply(!favorite));
      });
  }, [userId, accountIds]);

  const ctx = useMemo<FavoritesContextType>(() => {
    const guestIds = new Set(guestFavorites.map((g) => g.id));
    return {
      isFavorite: (id) => (userId ? accountIds.has(id) : guestIds.has(id)),
      toggle,
      isGuest: !userId,
      guestFavorites,
      ready: userId ? accountReady : hydrated,
    };
  }, [userId, accountIds, accountReady, guestFavorites, hydrated, toggle]);

  return <FavoritesContext.Provider value={ctx}>{children}</FavoritesContext.Provider>;
}
