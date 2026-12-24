"use client";

import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";

// The error itself is not shown: it may contain internal details.
export default function AppError({ retry }: { retry: () => void }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6">
      <div className="w-full max-w-md">
        <ErrorState
          message="Something went wrong. Please try again."
          onRetry={retry}
        />
      </div>
      <Link href="/" className={buttonClasses("ghost", "sm")}>
        Go to the home page
      </Link>
    </main>
  );
}
