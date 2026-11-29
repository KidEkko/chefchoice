import { describe, expect, it } from "vitest";
import { formatCost, sumCosts } from "@/utils/cost";

describe("formatCost", () => {
  it.each([
    [1.5, "$1.50"],
    [0.05, "$0.05"],
    [12, "$12.00"],
    ["0.60", "$0.60"], // Neon returns numeric columns as strings
  ])("formats %j as %s", (input, expected) => {
    expect(formatCost(input)).toBe(expected);
  });

  it.each([0, "0.00", null, undefined, "abc", -1])("hides %j", (input) => {
    expect(formatCost(input)).toBe("");
  });
});

describe("sumCosts", () => {
  it("adds numbers and numeric strings, treating missing values as 0", () => {
    expect(sumCosts([{ cost: 1.5 }, { cost: "0.60" }, { cost: null }, {}, { cost: 0 }])).toBeCloseTo(2.1);
  });

  it("is 0 for an empty list", () => {
    expect(sumCosts([])).toBe(0);
  });
});
