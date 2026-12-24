import { EmptyState } from "@/components/ui/states";

export function NoProfile() {
  return (
    <EmptyState
      title="Teacher profile not found"
      message="Ask an administrator to set up your teacher profile."
    />
  );
}

export function NoSubjects() {
  return (
    <EmptyState
      title="No subjects assigned yet"
      message="Ask an administrator to assign a subject to you."
    />
  );
}
