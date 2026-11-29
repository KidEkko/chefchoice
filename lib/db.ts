// Shared Neon SQL client, for server components, route handlers and server actions.
// server-only: importing this from a client component is a build error, so the database client
// (and DATABASE_URL) can never end up in the browser bundle.
import "server-only";

import { neon } from "@neondatabase/serverless";

export const sql = neon(`${process.env.DATABASE_URL}`);
