import { describe, expect, it, vi, afterEach } from "vitest";
import { SignJWT } from "jose";
import { decrypt, encrypt, createSession, verifySession, deleteSession } from "@/lib/session";
import { cookieJar } from "@/__tests__/mocks/next-headers";
import { CookieString } from "@/utils/constants";

const user = { id: 7, username: "tester", email: "tester@example.com" };
const key = new TextEncoder().encode(process.env.SESSION_SECRET);

afterEach(() => {
  vi.useRealTimers();
});

describe("session tokens", () => {
  it("round-trips a payload", async () => {
    const token = await encrypt({ ...user });
    const decoded = await decrypt(token);
    expect(decoded).toMatchObject(user);
    expect(decoded?.exp).toBeDefined();
  });

  it("expires after 7 days", async () => {
    const token = await encrypt({ ...user });
    const decoded = await decrypt(token);
    expect(decoded!.exp! - decoded!.iat!).toBe(60 * 60 * 24 * 7);
  });

  it("rejects an expired token", async () => {
    const token = await new SignJWT({ ...user })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 60 * 60 * 24 * 8)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(key);
    expect(await decrypt(token)).toBeUndefined();
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await new SignJWT({ ...user })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("some-other-secret"));
    expect(await decrypt(token)).toBeUndefined();
  });

  it("rejects a tampered payload", async () => {
    const token = await encrypt({ ...user });
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...user, id: 1 })).toString("base64url");
    expect(await decrypt(`${header}.${forged}.${signature}`)).toBeUndefined();
  });

  it("rejects an unsigned (alg: none) token", async () => {
    const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ ...user, exp: 9999999999 })).toString("base64url");
    expect(await decrypt(`${header}.${payload}.`)).toBeUndefined();
  });

  it("returns undefined for a missing or garbage token", async () => {
    expect(await decrypt(undefined)).toBeUndefined();
    expect(await decrypt("not-a-jwt")).toBeUndefined();
  });
});

describe("session cookies", () => {
  it("createSession sets a secure, http-only cookie that verifySession reads back", async () => {
    await createSession(user);

    const cookie = cookieJar.get(CookieString.UserToken);
    expect(cookie?.options).toMatchObject({ httpOnly: true, secure: true, sameSite: "strict", path: "/" });

    expect(await verifySession()).toMatchObject(user);
  });

  it("never puts a password hash in the token", async () => {
    await createSession({ ...user, password: "$2a$10$hash" });
    const decoded = await decrypt(cookieJar.get(CookieString.UserToken)!.value);
    expect(decoded).not.toHaveProperty("password");
  });

  it("verifySession returns undefined when there is no cookie", async () => {
    expect(await verifySession()).toBeUndefined();
  });

  it("verifySession deletes an invalid cookie", async () => {
    cookieJar.set(CookieString.UserToken, { name: CookieString.UserToken, value: "garbage" });
    expect(await verifySession()).toBeUndefined();
    expect(cookieJar.has(CookieString.UserToken)).toBe(false);
  });

  it("deleteSession removes the cookie", async () => {
    await createSession(user);
    await deleteSession();
    expect(cookieJar.has(CookieString.UserToken)).toBe(false);
  });
});
