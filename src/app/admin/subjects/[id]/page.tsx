import type { Metadata } from "next";
import EnrollmentManager from "@/components/admin/enrollment-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Enrollments" };

export default async function EnrollmentsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole("ADMIN");
  const { id } = await params;

  // The API validates the id and answers 404 for an unknown subject.
  return <EnrollmentManager key={id} subjectId={id} />;
}
