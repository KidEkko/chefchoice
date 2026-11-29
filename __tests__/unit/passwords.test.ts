import { describe, expect, it, vi } from "vitest";
import { SaltyPass, checkPassword } from "@/lib/passwords";
import { ApiError } from "@/utils/types/api";
import { ErrorMessages } from "@/serverConfig";

describe("passwords", () => {
  it("hashes a password so the plain text isn't stored", () => {
    const hash = SaltyPass("correct horse");
    expect(hash).not.toContain("correct horse");
    expect(hash).toMatch(/^\$2[aby]\$10\$/);
  });

  it("uses a fresh random salt for every hash", () => {
    const a = SaltyPass("same password");
    const b = SaltyPass("same password");
    expect(a).not.toBe(b);
    // bcrypt layout: $2a$10$ + 22-char salt + hash. An all-"." salt means the salt bytes were all zero.
    expect(a.slice(7, 29)).not.toMatch(/^\.+$/);
    expect(() => checkPassword("same password", a)).not.toThrow();
    expect(() => checkPassword("same password", b)).not.toThrow();
  });

  it("accepts the right password", () => {
    const hash = SaltyPass("correct horse");
    expect(() => checkPassword("correct horse", hash)).not.toThrow();
  });

  it("rejects a wrong password with a 400 ApiError", () => {
    const hash = SaltyPass("correct horse");
    let caught: unknown;
    try {
      checkPassword("wrong horse", hash);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect((caught as ApiError).status).toBe(400);
    expect((caught as ApiError).message).toBe(ErrorMessages.Auth.INVALID_CREDENTIALS);
  });

  it("is case sensitive", () => {
    const hash = SaltyPass("Password123");
    expect(() => checkPassword("password123", hash)).toThrow(ApiError);
  });

  it("refuses to hash when PEPPER isn't set", () => {
    vi.stubEnv("PEPPER", "");
    try {
      expect(() => SaltyPass("anything")).toThrow("PEPPER");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
