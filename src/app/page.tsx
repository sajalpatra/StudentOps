import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/guards";

export const dynamic = "force-dynamic";

// "/" has no content of its own: it sends each user to their workspace.
export default async function Home() {
  const user = await getCurrentUser();

  redirect(user ? homePathFor(user.role) : "/login");
}
