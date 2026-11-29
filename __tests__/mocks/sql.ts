import { vi } from "vitest";

/**
 * A fake for the neon `sql` tagged template, used by the route tests via
 *   vi.mock("@/lib/db", () => import("../mocks/sql"))
 *
 * Each call is recorded in `sqlCalls` (with its text and interpolated values) and answered by the
 * first responder whose pattern matches the query text; unmatched queries return [].
 */
type Responder = { pattern: RegExp; result: unknown[] | Error | ((values: unknown[]) => unknown[]) };

export const sqlCalls: { text: string; values: unknown[] }[] = [];
const responders: Responder[] = [];

function run(strings: TemplateStringsArray, ...values: unknown[]) {
  const text = strings.join("$").replace(/\s+/g, " ").trim();
  sqlCalls.push({ text, values });
  const hit = responders.find((r) => r.pattern.test(text));
  if (!hit) return Promise.resolve([]);
  if (hit.result instanceof Error) return Promise.reject(hit.result);
  return Promise.resolve(typeof hit.result === "function" ? hit.result(values) : hit.result);
}

export const sql = Object.assign(vi.fn(run), {
  unsafe: (s: string) => s,
});

/** Answer queries whose text matches `pattern` (checked in the order added) */
export function whenSql(pattern: RegExp, result: Responder["result"]) {
  responders.push({ pattern, result });
}

/** Queries whose text matches `pattern` */
export function sqlMatching(pattern: RegExp) {
  return sqlCalls.filter((c) => pattern.test(c.text));
}

export function resetSql() {
  sqlCalls.length = 0;
  responders.length = 0;
  sql.mockClear();
}
