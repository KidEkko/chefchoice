import { describe, expect, it } from "vitest";
import { amountValue, formatQuantity, normalizeAmount, normalizeUnit } from "@/utils/units";

describe("normalizeUnit", () => {
  it.each([
    ["tablespoon", "tbsp"], ["Tablespoons", "tbsp"], ["tblsp", "tbsp"], ["tbls", "tbsp"], ["Tbs", "tbsp"], ["tbsp.", "tbsp"],
    ["teaspoon", "tsp"], ["teaspoons", "tsp"], ["TSP", "tsp"],
    ["lbs", "lb"], ["pound", "lb"], ["ounces", "oz"], ["grams", "g"], ["litres", "l"],
    ["cups", "cup"], ["Cloves", "clove"], ["slices", "slice"], ["bunches", "bunch"], ["Bunch", "bunch"],
    ["g", "g"], ["whole", "whole"],
  ])("%j → %j", (input, expected) => {
    expect(normalizeUnit(input)).toBe(expected);
  });

  it("returns empty for missing units and keeps unknown ones (lowercased)", () => {
    expect(normalizeUnit(null)).toBe("");
    expect(normalizeUnit("  ")).toBe("");
    expect(normalizeUnit("Handful")).toBe("handful");
  });
});

describe("normalizeAmount", () => {
  it.each([["½", "1/2"], ["¼", "1/4"], ["1½", "1 1/2"], ["2 ¾", "2 3/4"], [" 3 ", "3"], ["1 1/2", "1 1/2"], ["", ""], [null, ""]])(
    "%j → %j",
    (input, expected) => {
      expect(normalizeAmount(input)).toBe(expected);
    },
  );
});

describe("amountValue", () => {
  it.each([["2", 2], ["1.5", 1.5], ["1/2", 0.5], ["1 1/2", 1.5], ["½", 0.5], [3, 3]])("%j → %d", (input, expected) => {
    expect(amountValue(input)).toBeCloseTo(expected);
  });

  it("is NaN for non-numeric amounts", () => {
    expect(amountValue("a pinch")).toBeNaN();
    expect(amountValue("")).toBeNaN();
  });
});

describe("formatQuantity", () => {
  it.each([
    ["2", "cup", "2 cups"],
    ["1", "cup", "1 cup"],
    ["1/2", "cup", "1/2 cup"],
    ["1 1/2", "cups", "1 1/2 cups"],
    ["3", "clove", "3 cloves"],
    ["2", "bunch", "2 bunches"],
    ["3", "tbsp", "3 tbsp"],
    ["3", "tablespoons", "3 tbsp"],
    ["200", "g", "200 g"],
    ["½", "teaspoon", "1/2 tsp"],
    ["", "Bunch", "bunch"],
    ["2", "", "2"],
    ["", "", ""],
    [undefined, undefined, ""],
  ])("(%j, %j) → %j", (amount, unit, expected) => {
    expect(formatQuantity(amount, unit)).toBe(expected);
  });
});
