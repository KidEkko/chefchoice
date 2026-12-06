// Shared Neon SQL client, for server components, route handlers and server actions.
// Uses server-only to ensure that clients cannot attempt to access client and expost URL
import "server-only";

import { neon } from "@neondatabase/serverless";

export const sql = neon(`${process.env.DATABASE_URL}`);
