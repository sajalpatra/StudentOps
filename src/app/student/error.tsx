"use client";

import { ErrorState } from "@/components/ui/states";

// The error itself is not shown: it may contain internal details.
export default function StudentError({ retry }: { retry: () => void }) {
  return (
    <ErrorState
      message="This page could not be loaded. Please try again."
      onRetry={retry}
    />
  );
}
