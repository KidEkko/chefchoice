import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RecipeNameSearch } from "@/components/recipe/RecipeNameSearch";

const box = () => screen.getByRole("searchbox", { name: "Search recipes by name" });

describe("RecipeNameSearch", () => {
  it("searches once, with trimmed text, after typing pauses", async () => {
    const onSearch = vi.fn();
    render(<RecipeNameSearch query="" onSearch={onSearch} maxLength={100} />);
    await userEvent.type(box(), " curry ");
    expect(onSearch).not.toHaveBeenCalled();
    await waitFor(() => expect(onSearch).toHaveBeenCalledWith("curry"));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("starts from the current search", () => {
    render(<RecipeNameSearch query="pie" onSearch={vi.fn()} maxLength={100} />);
    expect(box()).toHaveValue("pie");
  });

  it("clears with the X button and searches for everything again", async () => {
    const onSearch = vi.fn();
    render(<RecipeNameSearch query="pie" onSearch={onSearch} maxLength={100} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(box()).toHaveValue("");
    await waitFor(() => expect(onSearch).toHaveBeenCalledWith(""));
  });

  it("follows the URL when it changes elsewhere (e.g. Clear Filters)", () => {
    const { rerender } = render(<RecipeNameSearch query="pie" onSearch={vi.fn()} maxLength={100} />);
    rerender(<RecipeNameSearch query="" onSearch={vi.fn()} maxLength={100} />);
    expect(box()).toHaveValue("");
  });

  it("keeps text typed after its own search was sent", async () => {
    const onSearch = vi.fn();
    const { rerender } = render(<RecipeNameSearch query="" onSearch={onSearch} maxLength={100} />);
    await userEvent.type(box(), "pie");
    await waitFor(() => expect(onSearch).toHaveBeenCalledWith("pie"));
    await userEvent.type(box(), "s");
    // The results for "pie" arrive while the box already says "pies"
    rerender(<RecipeNameSearch query="pie" onSearch={onSearch} maxLength={100} />);
    expect(box()).toHaveValue("pies");
    await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith("pies"));
  });
});
