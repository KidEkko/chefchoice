export const CookieString = Object.freeze({
  UserToken: "user_token",
  Settings: "settings",
});

export const Paths = Object.freeze({
  HOME: "/",
  PROFILE: "/profile",
  NOT_FOUND: "/404",
});

export const PublicRoutes: readonly string[] = [Paths.HOME, Paths.NOT_FOUND];

export interface Tab {
  id: number;
  path: string;
  title: string;
  icon: string;
}

export const DefaultPaths: Tab[] = [
  {
    id: 0,
    path: Paths.HOME,
    title: "Home",
    icon: "home",
  },
  {
    id: 1,
    path: Paths.PROFILE,
    title: "Me",
    icon: "me",
  },
];

export const monthStrings: readonly string[] = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function NormalString(s: string): string {
  s = s.trim();
  if (s.length === 0) return s;
  return `${s[0].toUpperCase()}${s.slice(1).toLocaleLowerCase()}`;
}

/**
 * Classes for search boxes and filter buttons that sit on the page background: a card-colored fill,
 * a firmer border and a small shadow so they stand out. Plain Tailwind classes (not a custom utility)
 * so cn() can replace the Input/Button defaults they conflict with.
 */
export const RAISED_SURFACE = "border-foreground/20 bg-card shadow-sm dark:border-foreground/20 dark:bg-card";
