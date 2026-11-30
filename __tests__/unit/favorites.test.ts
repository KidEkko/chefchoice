import { describe, expect, it } from "vitest";
import { cleanGuestFavorites, MAX_GUEST_FAVORITES, parseGuestFavorites } from "@/utils/favorites";
import { FAVORITE_SORT_CLAUSES, FAVORITE_SORT_OPTIONS, parseFavoriteListParams } from "@/app/favorites/params";
import { RECIPES_PER_PAGE } from "@/app/recipes/params";

const now = new Date("2026-06-01T12:00:00.000Z");

describe("cleanGuestFavorites", () => {
  it("keeps well-formed entries in order", () => {
    const list = [{ id: 3, at: "2026-05-01T00:00:00.000Z" }, { id: 1, at: "2026-04-01T00:00:00.000Z" }];
    expect(cleanGuestFavorites(list, now)).toEqual(list);
  });

  it("drops malformed entries instead of failing the whole list", () => {
    const at = "2026-05-01T00:00:00.000Z";
    expect(cleanGuestFavorites([
      { id: 0, at }, { id: -1, at }, { id: 1.5, at }, { id: "7", at }, { id: 2_147_483_648, at },
      { id: 4, at: "not a date" }, null, "x", { id: 5, at },
    ], now)).toEqual([{ id: 5, at }]);
  });

  it("keeps only the first of a repeated id", () => {
    expect(cleanGuestFavorites([{ id: 2, at: "2026-05-02" }, { id: 2, at: "2026-05-01" }], now).map((g) => g.at))
      .toEqual(["2026-05-02T00:00:00.000Z"]);
  });

  it("moves future dates back to now", () => {
    expect(cleanGuestFavorites([{ id: 1, at: "2099-01-01" }], now)[0].at).toBe(now.toISOString());
  });

  it(`keeps at most ${MAX_GUEST_FAVORITES}`, () => {
    const list = Array.from({ length: MAX_GUEST_FAVORITES + 50 }, (_, i) => ({ id: i + 1, at: "2026-01-01" }));
    expect(cleanGuestFavorites(list, now)).toHaveLength(MAX_GUEST_FAVORITES);
  });

  it("treats anything that isn't a list as empty", () => {
    expect(cleanGuestFavorites({ id: 1 })).toEqual([]);
    expect(cleanGuestFavorites(undefined)).toEqual([]);
  });
});

describe("parseGuestFavorites", () => {
  it("treats missing or corrupt storage as empty", () => {
    expect(parseGuestFavorites(null)).toEqual([]);
    expect(parseGuestFavorites("{not json")).toEqual([]);
  });
});

describe("parseFavoriteListParams", () => {
  it("defaults to recently favorited, page 1", () => {
    expect(parseFavoriteListParams({})).toEqual({
      page: 1, offset: 0, sort: "favorited", sortClause: FAVORITE_SORT_CLAUSES.favorited,
    });
  });

  it("accepts every recipe sort too", () => {
    for (const sort of FAVORITE_SORT_OPTIONS) expect(parseFavoriteListParams({ sort }).sortClause).toBe(FAVORITE_SORT_CLAUSES[sort]);
  });

  it("falls back to the default for an unknown sort", () => {
    expect(parseFavoriteListParams({ sort: "r.name; DROP TABLE favorites" }).sort).toBe("favorited");
  });

  it("computes the offset", () => {
    expect(parseFavoriteListParams({ page: "3" }).offset).toBe(2 * RECIPES_PER_PAGE);
  });
});
