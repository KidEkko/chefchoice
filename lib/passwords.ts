// Uses server-only to ensure client components don't read password PEPPER
import "server-only";

import { ErrorMessages } from "@/serverConfig";
import { ApiError } from "@/utils/types/api";
import bcrypt from "bcryptjs-react";

bcrypt.setRandomFallback((len) => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(len))));

const SALT_ROUNDS = 10;

// A new salt per hash. Identical passwords get different hashes to prevent easy DB cracking
export function SaltyPass(password: string) {
  return bcrypt.hashSync(classicCombo(password), bcrypt.genSaltSync(SALT_ROUNDS));
}

export function checkPassword(input: string, saved: string) {
  if (!bcrypt.compareSync(classicCombo(input), saved))
    throw new ApiError(ErrorMessages.Auth.INVALID_CREDENTIALS, {status: 400});
}

// Read at call time (not import time) so builds without the env var still work.
function classicCombo(password: string) {
  const pepper = process.env.PEPPER;
  if (!pepper) throw new Error("PEPPER environment variable is not set");
  return `${password}-${pepper}`;
}
