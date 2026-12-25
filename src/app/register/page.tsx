import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import RegisterForm from "./register-form";
import AuthShell from "@/app/login/auth-shell";
import { Alert } from "@/components/ui/alert";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ google?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  const { google } = await searchParams;

  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      description="Choose who you are. Teacher and placement accounts need admin approval."
      footer={
        <>
          Already registered?{" "}
          <Link
            href="/login"
            className="font-semibold text-brand-700 hover:text-brand-800"
          >
            Sign in
          </Link>
        </>
      }
    >
      {google === "none" && (
        <Alert tone="info">
          No StudentOps account uses that Google email yet. Register with the
          same email, then use Continue with Google.
        </Alert>
      )}
      <RegisterForm />
    </AuthShell>
  );
}
