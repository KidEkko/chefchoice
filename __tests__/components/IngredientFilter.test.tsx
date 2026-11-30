import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IngredientFilter } from "@/components/ingredients/IngredientFilter";

const ingredients = ["egg", "eggplant", "nutmeg", "tomato", "onion"].map((name, i) => ({ ingredientId: i + 1, name }));

// Holds the selection like RecipesDisplay does, and reports each change
function Harness({ initial = [], max = 10, onChange = vi.fn() }: { initial?: number[]; max?: number; onChange?: (ids: number[]) => void }) {
  const [ids, setIds] = useState<number[]>(initial);
  return (
    <IngredientFilter
      ingredients={ingredients}
      selectedIds={ids}
      pantryIds={new Set([4])}
      maxSelected={max}
      onChange={(next) => {
        onChange(next);
        setIds(next);
      }}
    />
  );
}

const box = () => screen.getByRole("combobox", { name: "Filter recipes by ingredient" });
const options = () => screen.getAllByRole("option").map((o) => o.textContent);

describe("IngredientFilter", () => {
  it("suggests names starting with the query before names that only contain it", async () => {
    render(<Harness />);
    await userEvent.type(box(), "eg");
    expect(options()).toEqual(["Egg", "Eggplant", "Nutmeg"]);
  });

  it("marks suggestions that are in the pantry", async () => {
    render(<Harness />);
    await userEvent.type(box(), "tom");
    expect(options()).toEqual(["TomatoIn pantry"]);
  });

  it("adds a suggestion on click, clears the box, and stops suggesting it", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.type(box(), "egg");
    await userEvent.click(screen.getByRole("option", { name: "Egg" }));
    expect(onChange).toHaveBeenLastCalledWith([1]);
    expect(box()).toHaveValue("");
    await userEvent.type(box(), "egg");
    expect(options()).toEqual(["Eggplant"]);
  });

  it("supports the keyboard: arrows to move, Enter to add, Backspace to remove the last chip", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.type(box(), "eg{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith([2]);
    await userEvent.type(box(), "{Backspace}");
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("says so when nothing matches", async () => {
    render(<Harness />);
    await userEvent.type(box(), "zzz");
    expect(screen.getByText("No recipes use that ingredient")).toBeInTheDocument();
  });

  it("removes a chip with its button and clears all at once", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[1, 4]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove egg" }));
    expect(onChange).toHaveBeenLastCalledWith([4]);
    // Only one chip left, so no "Clear all"
    expect(screen.queryByRole("button", { name: "Clear all" })).not.toBeInTheDocument();
  });

  it("clears every chip", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[1, 4]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("disables the box once the limit is reached", () => {
    render(<Harness initial={[1, 2]} max={2} />);
    expect(box()).toBeDisabled();
    expect(box()).toHaveAttribute("placeholder", "Up to 2 ingredients");
  });

  it("fills the chip for a pantry ingredient and dashes the others", () => {
    render(<Harness initial={[1, 4]} />);
    expect(screen.getByText("Tomato").className).toContain("bg-chart-2 ");
    expect(screen.getByText("Egg").className).toContain("border-dashed");
  });
});
