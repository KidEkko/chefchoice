import { describe, expect, it } from "vitest";
import { cleanGuestPantry, MAX_GUEST_PANTRY, parseGuestPantry } from "@/utils/guestPantry";

describe("cleanGuestPantry", () => {
  it("keeps well-formed entries, with optional amount, unit and note", () => {
    const list = [
      { ingredientId: 1, name: "flour", amount: 2, unit: "cup", note: "sifted" },
      { ingredientId: 2, name: "egg" },
    ];
    expect(cleanGuestPantry(list)).toEqual(list);
  });

  it("drops entries without a valid id or name", () => {
    expect(cleanGuestPantry([
      { ingredientId: 0, name: "a" }, { ingredientId: 1.5, name: "b" }, { ingredientId: "3", name: "c" },
      { ingredientId: 4 }, { ingredientId: 5, name: "   " }, null, "x", { ingredientId: 6, name: "ok" },
    ])).toEqual([{ ingredientId: 6, name: "ok" }]);
  });

  it("drops bad optional fields but keeps the ingredient", () => {
    expect(cleanGuestPantry([{ ingredientId: 1, name: "egg", amount: -1, unit: 5, note: "" }]))
      .toEqual([{ ingredientId: 1, name: "egg" }]);
    expect(cleanGuestPantry([{ ingredientId: 1, name: "egg", amount: Number.NaN }])).toEqual([{ ingredientId: 1, name: "egg" }]);
  });

  it("trims and length-caps text", () => {
    const [entry] = cleanGuestPantry([{ ingredientId: 1, name: "  egg  ", note: "n".repeat(500) }]);
    expect(entry.name).toBe("egg");
    expect(entry.note).toHaveLength(200);
  });

  it("keeps only the first of a repeated id", () => {
    expect(cleanGuestPantry([{ ingredientId: 1, name: "a" }, { ingredientId: 1, name: "b" }])).toEqual([{ ingredientId: 1, name: "a" }]);
  });

  it(`keeps at most ${MAX_GUEST_PANTRY}`, () => {
    const list = Array.from({ length: MAX_GUEST_PANTRY + 10 }, (_, i) => ({ ingredientId: i + 1, name: "x" }));
    expect(cleanGuestPantry(list)).toHaveLength(MAX_GUEST_PANTRY);
  });

  it("treats missing or corrupt storage as empty", () => {
    expect(parseGuestPantry(null)).toEqual([]);
    expect(parseGuestPantry("{oops")).toEqual([]);
    expect(cleanGuestPantry({ ingredientId: 1 })).toEqual([]);
  });
});
