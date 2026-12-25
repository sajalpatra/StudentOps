import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/app/login/auth-shell";
import LinkRequestForm from "@/app/login/link-request-form";
import { Alert } from "@/components/ui/alert";
import { emailLinksReady } from "@/lib/account-links";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Account help"
      title="Forgot your password?"
      description="We will email you a link to choose a new one."
      footer={
        <Link
          href="/login"
          className="font-semibold text-brand-700 hover:text-brand-800"
        >
          Back to sign in
        </Link>
      }
    >
      {emailLinksReady() ? (
        <LinkRequestForm
          url="/api/auth/forgot-password"
          submitLabel="Email me a link"
          doneMessage="If an account uses this email, a link is on its way. It works for 1 hour."
        />
      ) : (
        <Alert tone="info">
          This server cannot send emails yet. Please ask the college office to
          reset your password.
        </Alert>
      )}
    </AuthShell>
  );
}
