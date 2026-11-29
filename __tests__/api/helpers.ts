import { vi } from "vitest";

/** Builds a JSON POST request the way the client's request() helper sends it */
export function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export const testUser = { id: 7, username: "tester", email: "tester@example.com" };

/** Shared fake for @/lib/session: tests set verifySession's return value per case */
export const sessionMock = {
  verifySession: vi.fn(),
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  updateSession: vi.fn(),
};
