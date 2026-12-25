// Authorization: who may use a page or an API. The role always comes from the
// database (see getCurrentUser), never from anything the browser sends.
// Call these in every page and route handler, not in layouts.

import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "@/lib/auth";

export type Role = SessionUser["role"];

const HOME_PATHS: Record<Role, string> = {
  STUDENT: "/student",
  TEACHER: "/teacher",
  PLACEMENT: "/placement",
  ADMIN: "/admin",
};

export function homePathFor(role: Role): string {
  return HOME_PATHS[role];
}

/** For pages: returns the user, or redirects them to where they belong. */
export async function requirePageRole(role: Role): Promise<SessionUser> {
  const user = await getCurrentUser();

  if (!user) redirect("/login");
  if (user.role !== role) redirect(homePathFor(user.role));

  return user;
}

type Authorization =
  | { user: SessionUser; denied: null }
  | { user: null; denied: NextResponse };

/**
 * For route handlers. With no roles listed, any signed-in user is allowed.
 *
 *   const { user, denied } = await authorize("TEACHER", "ADMIN");
 *   if (denied) return denied;
 */
export async function authorize(...allowed: Role[]): Promise<Authorization> {
  const user = await getCurrentUser();

  if (!user) {
    return {
      user: null,
      denied: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (allowed.length > 0 && !allowed.includes(user.role)) {
    return {
      user: null,
      denied: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { user, denied: null };
}
