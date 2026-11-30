// Favorites actions and queries against the Neon test branch, with only the session cookie faked
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "@/lib/db";
import type { User } from "@/utils/types";
import {
  GetFavoriteIds,
  GetGuestFavoritesPage,
  MergeGuestFavorites,
  SetFavorite,
} from "@/lib/actions/favorites";
import { GetFavoriteRecipesPage } from "@/utils/queries/favorites";
import { FAVORITE_SORT_CLAUSES } from "@/app/favorites/params";

const session = vi.hoisted(() => ({ current: undefined as User | undefined }));
vi.mock("@/lib/session", () => ({ verifySession: async () => session.current }));

const email = `zz_test_fav_${Date.now().toString(36)}@example.com`;
let user: User;
let recipeIds: number[] = [];

beforeAll(async () => {
  const [row] = await sql`
    INSERT INTO users (email, username, password) VALUES (${email}, 'zz_test_fav', 'not-a-real-hash')
    RETURNING user_id`;
  user = { id: row.user_id as number, username: "zz_test_fav", email };
  const rows = await sql`SELECT recipe_id FROM recipes WHERE NOT is_deleted ORDER BY recipe_id LIMIT 4`;
  recipeIds = rows.map((r) => r.recipe_id as number);
});

afterAll(async () => {
  await sql`DELETE FROM favorites WHERE user_id IN (SELECT user_id FROM users WHERE email = ${email})`;
  await sql`DELETE FROM users WHERE email = ${email}`;
});

beforeEach(async () => {
  session.current = user;
  await sql`DELETE FROM favorites WHERE user_id = ${user.id}`;
});

describe("SetFavorite / GetFavoriteIds", () => {
  it("adds and removes a favorite, and repeating either is harmless", async () => {
    expect(await SetFavorite(recipeIds[0], true)).toBe(true);
    expect(await SetFavorite(recipeIds[0], true)).toBe(true);
    expect(await GetFavoriteIds()).toEqual([recipeIds[0]]);

    expect(await SetFavorite(recipeIds[0], false)).toBe(true);
    expect(await SetFavorite(recipeIds[0], false)).toBe(true);
    expect(await GetFavoriteIds()).toEqual([]);
  });

  it("does nothing for a recipe that doesn't exist", async () => {
    await SetFavorite(2_000_000_000, true);
    expect(await GetFavoriteIds()).toEqual([]);
  });

  it("refuses when logged out, and returns no ids", async () => {
    session.current = undefined;
    expect(await SetFavorite(recipeIds[0], true)).toBe(false);
    expect(await GetFavoriteIds()).toEqual([]);
  });

  it("rejects ids that aren't whole numbers", async () => {
    expect(await SetFavorite(1.5, true)).toBe(false);
    expect(await SetFavorite("1" as unknown as number, true)).toBe(false);
  });
});

describe("MergeGuestFavorites", () => {
  it("adds guest favorites with their dates, keeps existing ones, and skips unknown recipes", async () => {
    await SetFavorite(recipeIds[0], true);
    const [{ created_on: before }] = await sql`SELECT created_on FROM favorites WHERE user_id = ${user.id}`;

    expect(await MergeGuestFavorites([
      { id: recipeIds[0], at: "2020-01-01T00:00:00.000Z" },
      { id: recipeIds[1], at: "2025-03-04T05:06:07.000Z" },
      { id: 2_000_000_000, at: "2025-01-01T00:00:00.000Z" },
    ])).toBe(true);

    const rows = await sql`SELECT recipe_id, created_on FROM favorites WHERE user_id = ${user.id} ORDER BY recipe_id`;
    expect(rows.map((r) => r.recipe_id)).toEqual([recipeIds[0], recipeIds[1]]);
    // The existing favorite keeps its own date, not the guest one
    expect(rows[0].created_on).toEqual(before);
    expect(new Date(rows[1].created_on).toISOString()).toBe("2025-03-04T05:06:07.000Z");
  });

  it("ignores junk input", async () => {
    expect(await MergeGuestFavorites("not a list")).toBe(true);
    expect(await GetFavoriteIds()).toEqual([]);
  });
});

describe("favorite recipe pages", () => {
  it("lists a user's favorites, most recently favorited first", async () => {
    await MergeGuestFavorites([
      { id: recipeIds[0], at: "2025-01-01T00:00:00.000Z" },
      { id: recipeIds[2], at: "2025-03-01T00:00:00.000Z" },
      { id: recipeIds[1], at: "2025-02-01T00:00:00.000Z" },
    ]);
    const page = await GetFavoriteRecipesPage({ userId: user.id }, FAVORITE_SORT_CLAUSES.favorited, 0);
    expect(page.totalRecipes).toBe(3);
    expect(page.recipes.map((r) => r.recipeId)).toEqual([recipeIds[2], recipeIds[1], recipeIds[0]]);
    expect(page.recipes[0].ingredients.length).toBeGreaterThan(0);
  });

  it("sorts a guest's favorites by their own dates, skipping unknown recipes", async () => {
    session.current = undefined;
    const page = await GetGuestFavoritesPage([
      { id: recipeIds[3], at: "2025-01-01T00:00:00.000Z" },
      { id: 2_000_000_000, at: "2025-06-01T00:00:00.000Z" },
      { id: recipeIds[1], at: "2025-05-01T00:00:00.000Z" },
    ], "favorited", 1);
    expect(page.totalRecipes).toBe(2);
    expect(page.recipes.map((r) => r.recipeId)).toEqual([recipeIds[1], recipeIds[3]]);
  });

  it("supports the recipe sorts for guests too", async () => {
    const page = await GetGuestFavoritesPage(recipeIds.map((id) => ({ id, at: "2025-01-01T00:00:00.000Z" })), "a-z", 1);
    const names = page.recipes.map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it("returns an empty page for a guest with no favorites", async () => {
    expect(await GetGuestFavoritesPage([], "favorited", 1)).toEqual({ recipes: [], totalRecipes: 0, totalPages: 0 });
  });
});
