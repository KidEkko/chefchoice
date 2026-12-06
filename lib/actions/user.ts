"use server"

import { createLocalSession, deleteSession, verifySession } from "@/lib/session";
import { User } from "@/utils/types";

// Function to check User Cookie on page load
// Will return a basic local user session for testing
export async function GetUserWithToken(): Promise<User | undefined> {
  const session = await verifySession();
  if (!session && process.env.ENV === "CHEF_DEV") {
    return await createLocalSession();
  }

  return session;
}

// Remove the user's cookie. Called by UserProvider as server action
export async function LogOut(): Promise<void> {
  await deleteSession();
}
