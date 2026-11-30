"use server"

import { createLocalSession, deleteSession, verifySession } from "@/lib/session";
import { User } from "@/utils/types";

/**
 * User-related server actions
 */

// Function to check User Cookie on page load
// Will return a basic local user session for testing
export async function GetUserWithToken(): Promise<User | undefined> {
  const session = await verifySession();
  if (!session && process.env.ENV === "CHEF_DEV") {
    return await createLocalSession();
  }

  return session;
}

/**
 * Logs out by deleting the session cookie. The cookie is httpOnly, so only the server can remove it:
 * clearing the user in the browser alone would leave the session valid, and a refresh would log back in.
 */
export async function LogOut(): Promise<void> {
  await deleteSession();
}
