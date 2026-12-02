"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { User } from "@/utils/types"
import { Paths } from "@/serverConfig";
import { LogOut } from "@/lib/actions/user";

// Pages that show the logged-in user's own data. Logging out on one of these goes home rather than
// leaving the page to switch to its logged-out view underneath them.
const LOGOUT_TO_HOME_PATHS = [Paths.PROFILE, Paths.PANTRY, Paths.FAVORITES];


export interface UserContextType {
  user: User | undefined;
  login: (newUser: User) => void;
  logout: () => Promise<void>;
}

interface UserProviderProps {
  initialUser: User | undefined
  children?: ReactNode;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export function useUser(): UserContextType {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}

export function UserProvider({ initialUser, children }: UserProviderProps) {
  const [user, setUser] = useState<User | undefined>(initialUser);
  const router = useRouter();
  const path = usePathname() ?? "";

  const login = useCallback((newUser: User) => setUser(newUser), []);

  const logout = useCallback(async () => {
    try {
      await LogOut();
    } catch (error) {
      // Still clear the user here; the old cookie would log them back in on the next refresh
      console.error("Failed to end the session:", error);
    }
    setUser(undefined);
    if (LOGOUT_TO_HOME_PATHS.some((p) => path.startsWith(p))) {
      router.push(Paths.HOME);
    } else {
      // Re-render server components (e.g. a logged-in favorites page) without the session
      router.refresh();
    }
  }, [path, router]);

  const ctx = useMemo<UserContextType>(
    () => ({ user, login, logout }),
    [user, login, logout]
  );

  return <UserContext.Provider value={ctx}>{children}</UserContext.Provider>;
}