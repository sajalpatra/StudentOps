import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "./auth-shell";
import LoginForm from "./login-form";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { googleSettings } from "@/lib/google";
import { homePathFor } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

// Why "Continue with Google" sent the person back here.
const GOOGLE_PROBLEMS: Record<string, string> = {
  failed: "Google sign-in did not finish. Please try again.",
  deactivated:
    "This account has been deactivated. Please contact the college office.",
  pending: "Your account is waiting for admin approval.",
  unavailable: "Google sign-in is not set up on this server.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  const { google = "" } = await searchParams;
  const problem = Object.hasOwn(GOOGLE_PROBLEMS, google)
    ? GOOGLE_PROBLEMS[google]
    : null;

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in"
      description="Enter your account details to continue."
      footer={
        <>
          New here?{" "}
          <Link
            href="/register"
            className="font-semibold text-brand-700 hover:text-brand-800"
          >
            Create an account
          </Link>
        </>
      }
    >
      {problem && <Alert tone="error">{problem}</Alert>}
      <LoginForm />

      {googleSettings() && (
        // A plain link: the browser has to leave for Google.
        <a
          href="/api/auth/google"
          className={`${buttonClasses("secondary")} mt-3 w-full`}
        >
          Continue with Google
        </a>
      )}
    </AuthShell>
  );
}
