import { describe, expect, it } from "vitest";
import { toTitleCase } from "@/utils/titleCase";

describe("toTitleCase", () => {
  it.each([
    ["Chilli prawn linguine", "Chilli Prawn Linguine"],
    ["Avocado dip with new potatoes", "Avocado Dip with New Potatoes"],
    ["Arroz con gambas y calamar", "Arroz con Gambas y Calamar"],
    ["Arroz al horno (baked rice)", "Arroz al Horno (Baked Rice)"],
    ["15-minute chicken & halloumi burgers", "15-Minute Chicken & Halloumi Burgers"],
    ["Imam bayildi with BBQ lamb & tzatziki", "Imam Bayildi with BBQ Lamb & Tzatziki"],
    ["  Bubble   & Squeak ", "Bubble & Squeak"],
  ])("%j → %j", (input, expected) => {
    expect(toTitleCase(input)).toBe(expected);
  });

  it("leaves names that are already title case alone", () => {
    for (const name of ["Chick-Fil-A Sandwich", "Bai Sach Chrouk – Grilled Pork with Rice", "Æbleskiver",
      "Antiguan Breakfast (Chop Up and ‘Saltfish’)", "Chorba Hamra bel Frik (Algerian Lamb, Tomato, and Freekeh Soup)"]) {
      expect(toTitleCase(name)).toBe(name);
    }
  });

  it("capitalizes a small word at the start, or after a dash or bracket", () => {
    expect(toTitleCase("the best pie")).toBe("The Best Pie");
    expect(toTitleCase("Curry – a quick one")).toBe("Curry – A Quick One");
    expect(toTitleCase("Pie (with cream)")).toBe("Pie (With Cream)");
  });

  it("capitalizes after an opening quote", () => {
    expect(toTitleCase("‘saltfish’ fritters")).toBe("‘Saltfish’ Fritters");
  });
});
