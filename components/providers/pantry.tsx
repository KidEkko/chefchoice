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
import { Pantry } from "@/utils/types";
import { GetUserPantry } from "@/lib/actions";
import { useUser } from "./user";


export interface PantryContextType {
  pantry: Pantry | undefined;
  update: (newPantry: Pantry) => void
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

export function PantryProvider({ children }: PantryProviderProps) {
  const [pantry, setPantry] = useState<Pantry | undefined>();
  const { user } = useUser();

  // Fetch pantry data when a user logs in (the server reads who they are from the session cookie)
  useEffect(() => {
    if (user) {
      GetUserPantry().then(userPantry => {
        if (userPantry) {
          setPantry(userPantry);
        }
      });
    }
  }, [user]);

  const update = useCallback((newPantry: Pantry) => setPantry(newPantry), []);

  const ctx = useMemo<PantryContextType>(
    () => ({ pantry, update }),
    [pantry, update]
  );

  return <PantryContext.Provider value={ctx}>{children}</PantryContext.Provider>;
}