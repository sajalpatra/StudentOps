import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import ResetForm from "./reset-form";
import AuthShell from "@/app/login/auth-shell";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The address of this page holds a secret, so it is never passed on.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  if (typeof token !== "string") redirect("/forgot-password");

  return (
    <AuthShell
      eyebrow="Account help"
      title="Choose a new password"
      description="Then sign in with it."
      footer={
        <Link
          href="/forgot-password"
          className="font-semibold text-brand-700 hover:text-brand-800"
        >
          Get a new link
        </Link>
      }
    >
      <ResetForm key={token} token={token} />
    </AuthShell>
  );
}
