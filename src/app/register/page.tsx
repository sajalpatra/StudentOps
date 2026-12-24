import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import RegisterForm from "./register-form";
import AuthShell from "@/app/login/auth-shell";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      description="Set up your student profile. Teacher accounts are created by the admin."
      footer={
        <>
          Already registered?{" "}
          <Link
            href="/login"
            className="font-bold text-indigo-700 hover:text-indigo-800"
          >
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
