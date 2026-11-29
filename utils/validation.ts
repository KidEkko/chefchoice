import { ErrorMessages } from "@/serverConfig";
import { ApiError } from "@/utils/types/api";

export const USERNAME_MIN = 4;
export const PASSWORD_MIN = 8;

// Deliberately loose: something@something.something, no spaces. The real check is that the user can log in.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface NewUserInput {
  username?: unknown;
  email?: unknown;
  password?: unknown;
}

/**
 * Server-side checks for a signup request. Throws an ApiError (400) with a user-facing message
 * for the first problem found.
 */
export function validateNewUser(user: NewUserInput): { username: string; email: string; password: string } {
  const { username, email, password } = user;

  if (typeof username !== "string" || !username) throw new ApiError(ErrorMessages.Validation.NO_USERNAME, { status: 400 });
  if (username.length < USERNAME_MIN) throw new ApiError(ErrorMessages.Validation.USERNAME_TOO_SHORT, { status: 400 });
  if (!/^[a-zA-Z0-9]+$/.test(username)) throw new ApiError(ErrorMessages.Validation.USERNAME_INVALID_FORMAT, { status: 400 });

  if (typeof email !== "string" || !email) throw new ApiError(ErrorMessages.Validation.NO_EMAIL, { status: 400 });
  if (!EMAIL_PATTERN.test(email)) throw new ApiError(ErrorMessages.Validation.INVALID_EMAIL, { status: 400 });

  if (typeof password !== "string" || !password) throw new ApiError(ErrorMessages.Validation.NO_PASSWORD, { status: 400 });
  if (password.length < PASSWORD_MIN) throw new ApiError(ErrorMessages.Validation.PASSWORD_TOO_SHORT, { status: 400 });

  return { username, email, password };
}
