import { verifySession } from "@/lib/session";
import { PATHS } from "@/utils/constants";
import { redirect } from "next/navigation";
import { ProfileForm } from "./ProfileForm";
import { Suspense } from "react";

export default function ProfilePage() {
  // Page is entirely dependent on having a user, and is intended to show a user's information
  // We don't retain this information outside of a profile page or other relevant page for security reasons
  // So the skeleton will be there until all information is loaded
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const session = await verifySession();
  if (!session) redirect(PATHS.HOME); // No user session means we send them to the home page.

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Profile Settings</h1>
        <p className="text-muted-foreground">
          Manage your account information and preferences
        </p>
      </div>

      {/* Profile Form uses client functions like useState. verifySession requires a server component, so render the form once the server queries have been made */}
      <ProfileForm user={session} />
    </main>
  );
}

function ProfileSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <div className="space-y-2 animate-pulse">
        <div className="h-8 w-48 bg-muted rounded"></div>
        <div className="h-4 w-96 bg-muted rounded"></div>
      </div>
      <div className="space-y-4 animate-pulse">
        <div className="h-10 bg-muted rounded"></div>
        <div className="h-10 bg-muted rounded"></div>
        <div className="h-10 bg-muted rounded"></div>
        <div className="h-10 bg-muted rounded"></div>
      </div>
    </main>
  );
}
