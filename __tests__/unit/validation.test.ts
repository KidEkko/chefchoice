import { describe, expect, it } from "vitest";
import { validateNewUser } from "@/utils/validation";
import { ApiError } from "@/utils/types/api";
import { ErrorMessages } from "@/serverConfig";

const valid = { username: "chef42", email: "chef@example.com", password: "longenough" };
const V = ErrorMessages.Validation;

function errorFor(input: object): ApiError | undefined {
  try {
    validateNewUser(input);
  } catch (err) {
    return err as ApiError;
  }
}

describe("validateNewUser", () => {
  it("accepts a valid user", () => {
    expect(validateNewUser(valid)).toEqual(valid);
  });

  it.each([
    ["missing username", { ...valid, username: undefined }, V.NO_USERNAME],
    ["username that isn't a string", { ...valid, username: 12345 }, V.NO_USERNAME],
    ["username under 4 characters", { ...valid, username: "abc" }, V.USERNAME_TOO_SHORT],
    ["username with a space", { ...valid, username: "chef 42" }, V.USERNAME_INVALID_FORMAT],
    ["username with symbols", { ...valid, username: "chef_42!" }, V.USERNAME_INVALID_FORMAT],
    ["missing email", { ...valid, email: "" }, V.NO_EMAIL],
    ["email without @", { ...valid, email: "chef.example.com" }, V.INVALID_EMAIL],
    ["email without a domain dot", { ...valid, email: "chef@example" }, V.INVALID_EMAIL],
    ["email with a space", { ...valid, email: "chef @example.com" }, V.INVALID_EMAIL],
    ["missing password", { ...valid, password: undefined }, V.NO_PASSWORD],
    ["password under 8 characters", { ...valid, password: "1234567" }, V.PASSWORD_TOO_SHORT],
  ])("rejects %s", (_label, input, message) => {
    const err = errorFor(input);
    expect(err).toBeInstanceOf(ApiError);
    expect(err?.status).toBe(400);
    expect(err?.message).toBe(message);
  });

  it("accepts exactly 4-character usernames and 8-character passwords", () => {
    expect(() => validateNewUser({ ...valid, username: "abcd", password: "12345678" })).not.toThrow();
  });
});
