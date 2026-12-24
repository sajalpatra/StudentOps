import type { Metadata } from "next";
import ProfileView from "@/components/student/profile-view";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  await requirePageRole("STUDENT");

  return <ProfileView />;
}
