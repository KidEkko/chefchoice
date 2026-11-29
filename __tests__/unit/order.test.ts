import { describe, expect, it } from "vitest";
import { orderByIds } from "@/utils/order";

describe("orderByIds", () => {
  const rows = [{ id: 3 }, { id: 1 }, { id: 2 }];

  it("sorts items into the order of the ids", () => {
    expect(orderByIds(rows, [2, 3, 1], (r) => r.id)).toEqual([{ id: 2 }, { id: 3 }, { id: 1 }]);
  });

  it("skips ids with no matching item", () => {
    expect(orderByIds(rows, [9, 1], (r) => r.id)).toEqual([{ id: 1 }]);
  });

  it("drops items whose id isn't listed", () => {
    expect(orderByIds(rows, [1], (r) => r.id)).toEqual([{ id: 1 }]);
  });
});
