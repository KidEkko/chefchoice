import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetSql, sqlMatching, whenSql } from "@/__tests__/mocks/sql";
import { jsonRequest, sessionMock } from "./helpers";
import { POST as login } from "@/app/api/auth/route";
import { POST as signup } from "@/app/api/signup/route";
import { SaltyPass, checkPassword } from "@/lib/passwords";
import { ErrorMessages } from "@/serverConfig";

vi.mock("@/lib/db", () => import("../mocks/sql"));
vi.mock("@/lib/session", async () => (await import("./helpers")).sessionMock);

beforeEach(() => {
  resetSql();
  sessionMock.createSession.mockReset();
});

describe("POST /api/auth", () => {
  const stored = { user_id: 5, username: "chef", email: "chef@example.com", password: SaltyPass("rightpassword") };

  it("logs in with the right password and starts a session", async () => {
    whenSql(/FROM Users WHERE Email/, [stored]);
    const res = await login(jsonRequest({ email: "chef@example.com", password: "rightpassword" }));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ id: 5, username: "chef", email: "chef@example.com" });
    expect(JSON.stringify(body)).not.toContain(stored.password);
    expect(sessionMock.createSession).toHaveBeenCalledOnce();
    expect(sessionMock.createSession.mock.calls[0][0]).not.toHaveProperty("password");
  });

  it("rejects a wrong password without starting a session", async () => {
    whenSql(/FROM Users WHERE Email/, [stored]);
    const res = await login(jsonRequest({ email: "chef@example.com", password: "wrongpassword" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Auth.INVALID_CREDENTIALS });
    expect(sessionMock.createSession).not.toHaveBeenCalled();
  });

  it("gives the same message for an unknown email as for a wrong password", async () => {
    const res = await login(jsonRequest({ email: "nobody@example.com", password: "whatever1" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Auth.INVALID_CREDENTIALS });
  });
});

describe("POST /api/signup", () => {
  const newUser = { username: "newchef", email: "new@example.com", password: "longenough" };

  it("creates the user with a hashed password and starts a session", async () => {
    whenSql(/INSERT INTO users/, [{ user_id: 11 }]);
    const res = await signup(jsonRequest(newUser));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 11, username: "newchef", email: "new@example.com" });

    const [username, email, hash] = sqlMatching(/INSERT INTO users/)[0].values as string[];
    expect([username, email]).toEqual(["newchef", "new@example.com"]);
    expect(hash).not.toBe("longenough");
    expect(() => checkPassword("longenough", hash)).not.toThrow();
    expect(sessionMock.createSession).toHaveBeenCalledWith({ id: 11, username: "newchef", email: "new@example.com" });
  });

  it("returns 409 when the email is taken", async () => {
    whenSql(/SELECT 1 FROM users WHERE email/, [{ "?column?": 1 }]);
    const res = await signup(jsonRequest(newUser));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Auth.EMAIL_IN_USE });
    expect(sqlMatching(/INSERT INTO users/)).toHaveLength(0);
  });

  it("rejects invalid input before touching the database", async () => {
    const res = await signup(jsonRequest({ ...newUser, password: "short" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Validation.PASSWORD_TOO_SHORT });
    expect(sqlMatching(/users/)).toHaveLength(0);
  });

  it("returns 500 when the insert returns nothing", async () => {
    const res = await signup(jsonRequest(newUser));
    expect(res.status).toBe(500);
    expect(sessionMock.createSession).not.toHaveBeenCalled();
  });
});
