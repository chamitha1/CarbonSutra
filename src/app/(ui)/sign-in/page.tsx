"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FirebaseError } from "firebase/app";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";

/** Friendly text for the Firebase errors a user can actually hit; null means "say nothing". */
function signInErrorMessage(err: unknown): string | null {
  const code = err instanceof FirebaseError ? err.code : null;
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return null; // the user closed the popup: not an error
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in popup. Allow popups for this site and try again.";
    case "auth/unauthorized-domain":
      return "This domain is not authorised for sign-in. Add it under Firebase console → Authentication → Settings → Authorised domains.";
    case "auth/network-request-failed":
      return "Network error. Check your connection and try again.";
    default:
      return "Sign-in failed. Please try again.";
  }
}

export default function SignInPage() {
  const { status, signIn } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in (or just finished signing in): go to the app.
  useEffect(() => {
    if (status === "signed-in") router.replace("/");
  }, [status, router]);

  async function handleSignIn() {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch (err) {
      setError(signInErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">CarbonSutra</h1>
        <p className="text-muted-foreground">
          Scope 1 &amp; 2 carbon accounting from your bills and fuel receipts. Sign in to continue.
        </p>
      </div>

      <Button size="lg" onClick={handleSignIn} disabled={busy || status !== "signed-out"}>
        {status === "signed-in" ? "Opening CarbonSutra…" : busy ? "Signing in…" : "Sign in with Google"}
      </Button>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </main>
  );
}
