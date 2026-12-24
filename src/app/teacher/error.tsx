"use client";

import { ErrorState } from "@/components/ui/states";

export default function TeacherError({ retry }: { retry: () => void }) {
  return <ErrorState message="This page could not be loaded." onRetry={retry} />;
}
