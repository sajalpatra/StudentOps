import type { Metadata } from "next";
import PasswordForm from "@/components/password-form";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requirePageRole("PLACEMENT");

  return (
    <>
      <PageHeader title="Account" description={`Signed in as ${user.email}.`} />
      <div className="max-w-xl">
        <PasswordForm />
      </div>
    </>
  );
}
