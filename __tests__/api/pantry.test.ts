import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetSql, sqlMatching, whenSql } from "@/__tests__/mocks/sql";
import { jsonRequest, sessionMock, testUser } from "./helpers";
import { POST as updatePantry } from "@/app/api/updatePantry/route";
import { POST as createPantry } from "@/app/api/createPantry/route";
import { ErrorMessages } from "@/serverConfig";

vi.mock("@/lib/db", () => import("../mocks/sql"));
vi.mock("@/lib/session", async () => (await import("./helpers")).sessionMock);

beforeEach(() => {
  resetSql();
  sessionMock.verifySession.mockResolvedValue(testUser);
  whenSql(/FROM ingredients WHERE ingredient_id = ANY/, [
    { ingredient_id: 1, name: "flour" },
    { ingredient_id: 2, name: "egg" },
  ]);
  whenSql(/WITH pantry AS/, [{ pantry_id: 42 }]);
});

// The single replace statement, with its values split out by meaning
function replaceCall() {
  const calls = sqlMatching(/WITH pantry AS/);
  if (!calls.length) return undefined;
  // ids appear twice: the DELETE keeps only rows in the list, then the INSERT upserts the list
  const [userId, keptIds, ids, amounts, units, notes] = calls[0].values;
  expect(keptIds).toEqual(ids);
  return { count: calls.length, userId, ids, amounts, units, notes };
}

describe("POST /api/updatePantry", () => {
  it("rejects a request with no session", async () => {
    sessionMock.verifySession.mockResolvedValue(undefined);
    const res = await updatePantry(jsonRequest({ ingredients: [] }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Auth.INVALID_SESSION });
    expect(replaceCall()).toBeUndefined();
  });

  it("replaces the pantry with the valid ingredients in one statement", async () => {
    const res = await updatePantry(jsonRequest({
      ingredients: [{ ingredientId: 2, name: "x", amount: 6, unit: "large" }, { ingredientId: 999, name: "ghost" }],
    }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ pantryId: 42, ingredients: [{ ingredientId: 2, name: "egg", amount: 6, unit: "large" }] });
    expect(replaceCall()).toEqual({ count: 1, userId: testUser.id, ids: [2], amounts: ["6"], units: ["large"], notes: [null] });
  });

  it("stores a missing amount as empty text, not 0", async () => {
    await updatePantry(jsonRequest({ ingredients: [{ ingredientId: 1 }] }));
    expect(replaceCall()?.amounts).toEqual([""]);
  });

  it("uses the session's user, not anything in the body", async () => {
    await updatePantry(jsonRequest({ userId: 1, ingredients: [{ ingredientId: 1 }] }));
    expect(replaceCall()?.userId).toBe(testUser.id);
  });

  it("clears the pantry when sent an empty list", async () => {
    const res = await updatePantry(jsonRequest({ ingredients: [] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ pantryId: 42, ingredients: [] });
    expect(replaceCall()?.ids).toEqual([]);
  });

  it("returns 400 and leaves the pantry alone when every id is invalid", async () => {
    const res = await updatePantry(jsonRequest({ ingredients: [{ ingredientId: 999 }, { ingredientId: "abc" }] }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Pantry.UPDATE_FAILED });
    expect(replaceCall()).toBeUndefined();
  });

  it("returns a generic 500 when the database fails", async () => {
    resetSql();
    whenSql(/./, new Error("db down"));
    const res = await updatePantry(jsonRequest({ ingredients: [{ ingredientId: 1 }] }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ message: ErrorMessages.Server.GENERIC });
  });
});

describe("POST /api/createPantry", () => {
  it("rejects a request with no session", async () => {
    sessionMock.verifySession.mockResolvedValue(undefined);
    const res = await createPantry(jsonRequest({ ingredients: [{ ingredientId: 1 }] }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when no ids are valid, without touching the pantry", async () => {
    const res = await createPantry(jsonRequest({ ingredients: [{ ingredientId: 999 }] }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ message: ErrorMessages.Pantry.CREATE_FAILED });
    expect(replaceCall()).toBeUndefined();
  });

  it("returns 400 for a missing ingredients list", async () => {
    const res = await createPantry(jsonRequest({}));
    expect(res.status).toBe(400);
  });

  it("saves the pantry with the valid ingredients", async () => {
    const res = await createPantry(jsonRequest({ ingredients: [{ ingredientId: 1, amount: 2, unit: "cup" }] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ pantryId: 42, ingredients: [{ ingredientId: 1, name: "flour", amount: 2, unit: "cup" }] });
    expect(replaceCall()).toMatchObject({ ids: [1], amounts: ["2"], units: ["cup"] });
  });
});
