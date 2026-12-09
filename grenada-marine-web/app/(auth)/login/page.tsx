import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to the Grenada Marine portal.",
};

export default function LoginPage() {
  return (
    <>
      <p className="type-eyebrow text-teal-ink">Grenada Marine portal</p>
      <h1 className="type-h2 mt-3">Sign in</h1>
      <p className="mt-4 text-muted">
        Open the staff portal with your secret admin key. It is exchanged for a 12-hour session and is never stored in the browser.
      </p>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
      <p className="mt-10 border-t border-line pt-6 text-sm text-muted">
        Need access or lost your key? Ask the yard office to issue a new one.
      </p>
    </>
  );
}
