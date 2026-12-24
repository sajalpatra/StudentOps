import type { Metadata } from "next";
import AssignmentsView from "@/components/teacher/assignments-view";
import { NoProfile, NoSubjects } from "@/components/teacher/no-access";
import { getPageSubjects, pickSubject } from "@/components/teacher/queries";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string | string[] }>;
}) {
  const user = await requirePageRole("TEACHER");
  const subjects = await getPageSubjects(user);

  if (!subjects) return <NoProfile />;

  const { subject } = await searchParams;

  return (
    <>
      <PageHeader
        title="Assignments"
        description="Set work and follow who has finished it."
      />
      {subjects.length === 0 ? (
        <NoSubjects />
      ) : (
        <AssignmentsView
          subjects={subjects}
          initialSubjectId={pickSubject(subjects, subject) ?? ""}
        />
      )}
    </>
  );
}
