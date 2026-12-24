import type { Metadata } from "next";
import { NoProfile, NoSubjects } from "@/components/teacher/no-access";
import { getPageSubjects, pickSubject } from "@/components/teacher/queries";
import StudentsView from "@/components/teacher/students-view";
import { PageHeader } from "@/components/ui/page-header";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({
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
        title="Students"
        description="Attendance and assignment progress for each subject."
      />
      {subjects.length === 0 ? (
        <NoSubjects />
      ) : (
        <StudentsView
          subjects={subjects}
          initialSubjectId={pickSubject(subjects, subject) ?? subjects[0].id}
        />
      )}
    </>
  );
}
