import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuthShell from "./auth-shell";
import LoginForm from "./login-form";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in"
      description="Enter your account details to continue."
      footer={
        <>
          New student?{" "}
          <Link
            href="/register"
            className="font-bold text-indigo-700 hover:text-indigo-800"
          >
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
