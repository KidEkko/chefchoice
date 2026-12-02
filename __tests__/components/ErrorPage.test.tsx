import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ErrorPage from "@/app/error";

describe("Error page", () => {
  it("explains the problem and offers ways forward", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorPage error={new Error("boom")} retry={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Something Went Wrong" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Browse Recipes" })).toHaveAttribute("href", "/recipes");
    // The raw message isn't shown to users
    expect(screen.queryByText("boom")).not.toBeInTheDocument();
  });

  it("retries when asked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const retry = vi.fn();
    render(<ErrorPage error={new Error("boom")} retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows the error ID when there is one, and logs the error", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new Error("boom"), { digest: "abc123" });
    render(<ErrorPage error={error} retry={vi.fn()} />);
    expect(screen.getByText("abc123")).toBeInTheDocument();
    expect(log).toHaveBeenCalledWith(error);
  });

  it("shows no error ID without a digest", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorPage error={new Error("boom")} retry={vi.fn()} />);
    expect(screen.queryByText(/Error ID/)).not.toBeInTheDocument();
  });
});
