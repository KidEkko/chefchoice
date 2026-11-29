// server-only: reads PEPPER and is only used by auth routes and profile actions
import "server-only";

import { ErrorMessages } from "@/serverConfig";
import { ApiError } from "@/utils/types/api";
import bcrypt from "bcryptjs-react";

// bcryptjs-react only looks for `self.crypto`, which Node doesn't define, so on the server it always
// uses this fallback. Node's Web Crypto (globalThis.crypto) is cryptographically secure.
bcrypt.setRandomFallback((len) => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(len))));

const SALT_ROUNDS = 10;

// A new salt per hash, so identical passwords get different hashes. checkPassword still works for
// older hashes because bcrypt stores the salt inside each hash.
export function SaltyPass(password: string) {
  return bcrypt.hashSync(classicCombo(password), bcrypt.genSaltSync(SALT_ROUNDS));
}

export function checkPassword(input: string, saved: string) {
  if (!bcrypt.compareSync(classicCombo(input), saved))
    throw new ApiError(ErrorMessages.Auth.INVALID_CREDENTIALS, {status: 400});
}

// Read at call time (not import time) so builds without the env var still work.
// Without this check, a missing PEPPER would silently hash with the string "undefined".
function classicCombo(password: string) {
  const pepper = process.env.PEPPER;
  if (!pepper) throw new Error("PEPPER environment variable is not set");
  return `${password}-${pepper}`;
}
