import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AuthShell from "../auth-shell";
import ConnectForm from "./connect-form";
import { LINK_COOKIE, readLinkToken } from "@/lib/google";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Connect Google" };

export default async function ConnectGooglePage() {
  const identity = readLinkToken((await cookies()).get(LINK_COOKIE)?.value);
  if (!identity) redirect("/login");

  return (
    <AuthShell
      eyebrow="One time only"
      title="Connect Google"
      description={`Enter the StudentOps password for ${identity.email}. After this, Continue with Google signs you in directly.`}
      footer={
        <>
          Did not create this account? Contact the college office.{" "}
          <Link href="/login" className="font-semibold text-brand-700">
            Cancel
          </Link>
        </>
      }
    >
      <ConnectForm />
    </AuthShell>
  );
}
