// Signup → login → pantry update against the Neon test branch, with only the session cookie faked
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "@/lib/db";
import { POST as signup } from "@/app/api/signup/route";
import { POST as login } from "@/app/api/auth/route";
import { POST as updatePantry } from "@/app/api/updatePantry/route";
import { GetUserPantry, MergeGuestPantry } from "@/lib/actions/pantry";
import type { User } from "@/utils/types";

const session = vi.hoisted(() => ({ current: undefined as User | undefined }));
// A function, so TypeScript doesn't narrow session.current after the test sets it to undefined
const sessionUser = () => session.current;

vi.mock("@/lib/session", () => ({
  verifySession: async () => session.current,
  createSession: async (user: User) => {
    session.current = { id: user.id, username: user.username, email: user.email };
  },
  deleteSession: async () => {
    session.current = undefined;
  },
}));

vi.spyOn(console, "log").mockImplementation(() => {});
vi.spyOn(console, "time").mockImplementation(() => {});
vi.spyOn(console, "timeEnd").mockImplementation(() => {});

const tag = Date.now().toString(36);
const email = `zz_test_${tag}@example.com`;
const password = "testpassword1";

const post = (handler: (req: Request) => Promise<Response>, body: unknown) =>
  handler(new Request("http://localhost/api/test", { method: "POST", body: JSON.stringify(body) }));

afterAll(async () => {
  const users = await sql`SELECT user_id FROM users WHERE email = ${email}`;
  const ids = users.map((u) => u.user_id as number);
  if (!ids.length) return;
  await sql`DELETE FROM pantry_to_ingredients WHERE pantry_id IN (SELECT pantry_id FROM pantries WHERE user_id = ANY(${ids}::int[]))`;
  await sql`DELETE FROM pantries WHERE user_id = ANY(${ids}::int[])`;
  await sql`DELETE FROM users WHERE user_id = ANY(${ids}::int[])`;
});

describe("user flow", () => {
  let ingredientIds: number[] = [];

  beforeEach(async () => {
    if (!ingredientIds.length) {
      const rows = await sql`SELECT ingredient_id FROM ingredients ORDER BY ingredient_id LIMIT 3`;
      ingredientIds = rows.map((r) => r.ingredient_id as number);
    }
  });

  it("signs up a new user", async () => {
    const res = await post(signup, { username: `test${tag}`, email, password });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ username: `test${tag}`, email });
    expect(session.current?.id).toBe(body.id);

    const [row] = await sql`SELECT password FROM users WHERE email = ${email}`;
    expect(row.password).not.toContain(password);
  });

  it("refuses a second signup with the same email", async () => {
    const res = await post(signup, { username: `other${tag}`, email, password });
    expect(res.status).toBe(409);
  });

  it("logs in with the new password, and not with a wrong one", async () => {
    session.current = undefined;
    expect((await post(login, { email, password: "wrongpassword" })).status).toBe(400);
    expect(session.current).toBeUndefined();

    const res = await post(login, { email, password });
    expect(res.status).toBe(200);
    expect(sessionUser()?.email).toBe(email);
  });

  it("saves a pantry and reads it back", async () => {
    const res = await post(updatePantry, { ingredients: ingredientIds.map((id) => ({ ingredientId: id, amount: 1 })) });
    expect(res.status).toBe(200);

    const pantry = await GetUserPantry();
    expect(pantry?.ingredients.map((i) => i.ingredientId).sort((a, b) => a - b)).toEqual(ingredientIds);
    expect(pantry?.ingredients.every((i) => typeof i.cost === "number")).toBe(true);
  });

  it("stores amounts, units and notes as sent, with no made-up 0 amount", async () => {
    await post(updatePantry, { ingredients: [
      { ingredientId: ingredientIds[0], amount: 2, unit: "cup", note: "sifted" },
      { ingredientId: ingredientIds[1] },
    ] });
    const rows = await sql`SELECT pti.ingredient_id, pti.amount, pti.unit, pti.note FROM pantry_to_ingredients pti
      JOIN pantries p USING (pantry_id) JOIN users u USING (user_id) WHERE u.email = ${email} ORDER BY pti.ingredient_id`;
    expect(rows).toEqual([
      { ingredient_id: ingredientIds[0], amount: "2", unit: "cup", note: "sifted" },
      { ingredient_id: ingredientIds[1], amount: "", unit: null, note: null },
    ]);
  });

  it("rolls back the whole save if any row fails, keeping the old pantry", async () => {
    const before = await GetUserPantry();
    // Bypass the route's id check to force a foreign-key failure partway through the statement
    const { ReplacePantryIngredients } = await import("@/utils/queries/pantry");
    await expect(ReplacePantryIngredients(sessionUser()!.id, [
      { ingredientId: ingredientIds[2], name: "ok" },
      { ingredientId: 2_000_000_000, name: "missing" },
    ])).rejects.toThrow();
    expect(await GetUserPantry()).toEqual(before);
  });

  it("replaces the pantry rather than adding to it", async () => {
    await post(updatePantry, { ingredients: [{ ingredientId: ingredientIds[0] }] });
    const pantry = await GetUserPantry();
    expect(pantry?.ingredients.map((i) => i.ingredientId)).toEqual([ingredientIds[0]]);
  });

  // Used to fail with a unique violation: the save deleted and re-inserted kept ingredients in one statement
  it("updates an ingredient that stays in the pantry, alongside new ones", async () => {
    const res = await post(updatePantry, { ingredients: [
      { ingredientId: ingredientIds[0], amount: "5", unit: "cup", note: "updated" },
      { ingredientId: ingredientIds[1] },
    ] });
    expect(res.status).toBe(200);
    const rows = await sql`SELECT pti.ingredient_id, pti.amount, pti.unit, pti.note FROM pantry_to_ingredients pti
      JOIN pantries p USING (pantry_id) JOIN users u USING (user_id) WHERE u.email = ${email} ORDER BY pti.ingredient_id`;
    expect(rows).toEqual([
      { ingredient_id: ingredientIds[0], amount: "5", unit: "cup", note: "updated" },
      { ingredient_id: ingredientIds[1], amount: "", unit: null, note: null },
    ]);
    // Back to one ingredient for the next test
    await post(updatePantry, { ingredients: [{ ingredientId: ingredientIds[0] }] });
  });

  it("keeps the pantry when every submitted id is invalid", async () => {
    const res = await post(updatePantry, { ingredients: [{ ingredientId: 2_000_000_000 }] });
    expect(res.status).toBe(400);
    expect((await GetUserPantry())?.ingredients).toHaveLength(1);
  });

  it("clears the pantry with an empty list", async () => {
    expect((await post(updatePantry, { ingredients: [] })).status).toBe(200);
    expect((await GetUserPantry())?.ingredients).toEqual([]);
  });

  it("merges a guest pantry: adds new ingredients, keeps the account's own values, drops unknown ids", async () => {
    await post(updatePantry, { ingredients: [{ ingredientId: ingredientIds[0], amount: "3", unit: "cup" }] });
    expect(await MergeGuestPantry([
      { ingredientId: ingredientIds[0], name: "ignored", amount: 99, unit: "tbsp" },
      { ingredientId: ingredientIds[1], name: "whatever the browser said", amount: 2, note: "guest" },
      { ingredientId: 2_000_000_000, name: "ghost" },
    ])).toBe(true);

    const rows = await sql`SELECT pti.ingredient_id, pti.amount, pti.unit, pti.note FROM pantry_to_ingredients pti
      JOIN pantries p USING (pantry_id) JOIN users u USING (user_id) WHERE u.email = ${email} ORDER BY pti.ingredient_id`;
    expect(rows).toEqual([
      { ingredient_id: ingredientIds[0], amount: "3", unit: "cup", note: null },
      { ingredient_id: ingredientIds[1], amount: "2", unit: null, note: "guest" },
    ]);
    // Names come from the database, not the browser
    const pantry = await GetUserPantry();
    expect(pantry?.ingredients.find((i) => i.ingredientId === ingredientIds[1])?.name).not.toBe("whatever the browser said");
  });

  it("refuses to merge a guest pantry without a session", async () => {
    const saved = session.current;
    session.current = undefined;
    expect(await MergeGuestPantry([{ ingredientId: ingredientIds[2], name: "x" }])).toBe(false);
    session.current = saved;
  });
});
