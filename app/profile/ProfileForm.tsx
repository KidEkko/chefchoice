"use client"

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Loader2 } from "lucide-react";
import { User } from "@/utils/types";
import { updateUserProfile, updateUserPassword } from "@/lib/actions";
import { ErrorMessages } from "@/serverConfig";

interface ProfileFormProps {
  user: User;
}

const PASSWORD_FORM_ID = "password-form";

export function ProfileForm({ user }: ProfileFormProps) {
  const router = useRouter();
  // Basic profile update state vars
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Password update state vars
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  async function handleSubmit(formData: FormData) {
    // Update state variables. Start loading, terminate error message, and remove success now that we're doing something new
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const result = await updateUserProfile(formData);

      if (result.success) {
        setSuccess(true);
        router.refresh(); // Refresh page will show the new state of the user's profile across the page (Sidebar)
      } else {
        setError(result.error || ErrorMessages.User.UPDATE_FAILED);
      }
    } catch (err) {
      setError(ErrorMessages.User.UNEXPECTED_ERROR);
    } finally {
      setLoading(false); // Always stop loading
    }
  }

  async function handlePasswordSubmit(formData: FormData) {
    // Same logic as handleSubmit
    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSuccess(false);

    try {
      const result = await updateUserPassword(formData);

      if (result.success) {
        setPasswordSuccess(true);
        // Clear form
        const passwordForm = document.getElementById(PASSWORD_FORM_ID) as HTMLFormElement;
        passwordForm.reset();
      } else {
        setPasswordError(result.error || ErrorMessages.User.PASSWORD_UPDATE_FAILED);
      }
    } catch (err) {
      setPasswordError(ErrorMessages.User.UNEXPECTED_ERROR);
    } finally {
      setPasswordLoading(false); // Always stop loading
    }
  }

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>Account Information</CardTitle>
        <CardDescription>
          Update your username and email. You&apos;ll need to verify your current password to make changes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              name="username"
              type="text"
              defaultValue={user.username}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={user.email}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="currentPassword">Current Password</Label>
            <Input
              id="currentPassword"
              name="currentPassword"
              type="password"
              placeholder="Enter your current password to confirm changes"
              required
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">
              Required to verify your identity before updating
            </p>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="border-primary/40 bg-primary/10">
              <CheckCircle2 className="size-4 text-primary" />
              <AlertDescription className="font-medium text-foreground">Profile Updated Successfully!</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={loading} className="cursor-pointer">
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </form>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle>Change Password</CardTitle>
        <CardDescription>
          Update your password to keep your account secure
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form id={PASSWORD_FORM_ID} action={handlePasswordSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currentPasswordForChange">Current Password</Label>
            <Input
              id="currentPasswordForChange"
              name="currentPassword"
              type="password"
              placeholder="Enter your current password"
              required
              disabled={passwordLoading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">New Password</Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              placeholder="Enter your new password"
              required
              disabled={passwordLoading}
              minLength={8}
            />
            <p className="text-xs text-muted-foreground">
              Must be at least 8 characters
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              placeholder="Confirm your new password"
              required
              disabled={passwordLoading}
              minLength={8}
            />
          </div>

          {passwordError && (
            <Alert variant="destructive">
              <AlertDescription>{passwordError}</AlertDescription>
            </Alert>
          )}

          {passwordSuccess && (
            <Alert className="border-primary/40 bg-primary/10">
              <CheckCircle2 className="size-4 text-primary" />
              <AlertDescription className="font-medium text-foreground">Password Updated Successfully!</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={passwordLoading} className="cursor-pointer">
            {passwordLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Password
          </Button>
        </form>
      </CardContent>
    </Card>
    </>
  );
}
