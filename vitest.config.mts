import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Vitest only uses Vite to compile test files; the app itself is still built by Next.
// @vitejs/plugin-react and vite-tsconfig-paths (from the Next guide) aren't needed:
// Vite 8 compiles TSX itself and reads the tsconfig path aliases with resolve.tsconfigPaths.
const mock = (file: string) => fileURLToPath(new URL(`./__tests__/mocks/${file}`, import.meta.url));

// Next-only modules that don't work outside a Next server are swapped for small stand-ins
const alias = {
  "server-only": mock("empty.ts"),
  "next/headers": mock("next-headers.ts"),
  "next/cache": mock("next-cache.ts"),
};

const shared = {
  resolve: { tsconfigPaths: true, alias },
};

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        test: {
          name: "unit",
          environment: "node",
          include: ["__tests__/unit/**/*.test.ts", "__tests__/api/**/*.test.ts"],
          // Fake values so modules that read env at import time load. The real DB is never reached:
          // tests that run SQL either mock @/utils/sql or live in the "db" project.
          env: {
            SESSION_SECRET: "test-session-secret-that-is-long-enough",
            PEPPER: "test-pepper",
            DATABASE_URL: "postgresql://test:test@localhost:5432/unused",
          },
          setupFiles: ["__tests__/setup/unit.ts"],
        },
      },
      {
        ...shared,
        test: {
          name: "components",
          environment: "jsdom",
          include: ["__tests__/components/**/*.test.tsx"],
          env: { DATABASE_URL: "postgresql://test:test@localhost:5432/unused" },
          setupFiles: ["__tests__/setup/components.ts"],
        },
      },
      {
        ...shared,
        test: {
          name: "db",
          environment: "node",
          include: ["__tests__/db/**/*.test.ts"],
          setupFiles: ["__tests__/setup/db.ts"],
          // Files share one database, so run them one at a time
          fileParallelism: false,
          testTimeout: 20_000,
          hookTimeout: 20_000,
        },
      },
    ],
  },
});
