import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md">
        <EmptyState
          title="Page not found"
          message="The address may be wrong, or the page no longer exists."
          action={
            <Link href="/" className={buttonClasses()}>
              Go to the home page
            </Link>
          }
        />
      </div>
    </main>
  );
}
