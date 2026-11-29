// Points @/lib/db at the Neon test branch. Runs before each db test file's imports,
// so the module-level neon() client in lib/db.ts picks up the test URL.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) {
  throw new Error("DATABASE_URL_TEST is not set in .env.local; the db tests need the Neon test branch.");
}
if (testUrl === process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL_TEST is the same as DATABASE_URL; refusing to run db tests against the main database.");
}

process.env.DATABASE_URL = testUrl;
