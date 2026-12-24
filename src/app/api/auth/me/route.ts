import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";

export const GET = route(async () => {
  const { user, denied } = await authorize();
  if (denied) return denied;

  return NextResponse.json({ user });
});
