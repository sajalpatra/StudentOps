import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { clearSessionCookie } from "@/lib/auth";

// No sign-in check: clearing a cookie is always safe. route() still blocks
// other websites from logging a user out.
export const POST = route(async () => {
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response);
  return response;
});
