export const MIN_ID_VAL = 1;
export const MAX_ID_VAL = 2_147_483_647;

// Define Cookie strings in one place.
// Currently only uses user token, but allows for scaling
export const CookieString = Object.freeze({
  UserToken: "user_token",
});

// Define Path strings for use throughout the codebase
// Allows for non-magic string route pushing 
export const PATHS = Object.freeze({
  HOME: "/",
  RECIPES: "/recipes",
  PANTRY: "/pantry",
  FAVORITES: "/favorites",
  LOGIN: "/login",
  SIGNUP: "/signup",
  PROFILE: "/profile",
  NOT_FOUND: "/404",
});

// Classes for search boxes and filter buttons that sit on the page background
export const RAISED_SURFACE = "border-foreground/20 bg-card shadow-sm dark:border-foreground/20 dark:bg-card";
