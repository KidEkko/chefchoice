// Stand-in for next/headers: an in-memory cookie jar shared by the code under test and the test itself.
// Reset between tests by __tests__/setup/unit.ts.
type Cookie = { name: string; value: string; options?: Record<string, unknown> };

export const cookieJar = new Map<string, Cookie>();

const store = {
  get: (name: string) => cookieJar.get(name),
  getAll: () => [...cookieJar.values()],
  has: (name: string) => cookieJar.has(name),
  set: (name: string, value: string, options?: Record<string, unknown>) => {
    cookieJar.set(name, { name, value, options });
  },
  delete: (name: string) => {
    cookieJar.delete(name);
  },
};

export async function cookies() {
  return store;
}

export async function headers() {
  return new Headers();
}
