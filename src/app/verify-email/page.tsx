import type { Metadata } from "next";
import Link from "next/link";
import ConfirmEmail from "./confirm-email";
import AuthShell from "@/app/login/auth-shell";
import LinkRequestForm from "@/app/login/link-request-form";

export const metadata: Metadata = {
  title: "Confirm your email",
  // The address of this page holds a secret, so it is never passed on.
  referrer: "no-referrer",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;

  return (
    <AuthShell
      eyebrow="One more step"
      title="Confirm your email"
      description={
        typeof token === "string"
          ? "This shows that the email address is really yours."
          : "Did the email not arrive? Look in your spam folder, or get a new link."
      }
      footer={
        <Link
          href="/login"
          className="font-semibold text-brand-700 hover:text-brand-800"
        >
          Back to sign in
        </Link>
      }
    >
      {typeof token === "string" ? (
        <ConfirmEmail key={token} token={token} />
      ) : (
        <LinkRequestForm
          url="/api/auth/verify/resend"
          submitLabel="Send a new link"
          doneMessage="If this account still needs confirming, a new link is on its way. Only the newest link works."
        />
      )}
    </AuthShell>
  );
}
