// Step 2: Google sends the person back here. Every answer is a redirect,
// because this is a page the browser is visiting, not an API call.

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import {
  callbackUrl,
  COOKIE_SECONDS,
  createLinkToken,
  fetchIdentity,
  googleSettings,
  LINK_COOKIE,
  shortCookie,
  STATE_COOKIE,
} from "@/lib/google";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

function go(path: string) {
  const response = new NextResponse(null, {
    status: 302,
    headers: { Location: path },
  });
  // The state works once.
  response.headers.append("Set-Cookie", shortCookie(STATE_COOKIE, "", 0));

  return response;
}

export async function GET(request: Request) {
  const settings = googleSettings();
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const saved = (await cookies()).get(STATE_COOKIE)?.value ?? "";
  const [state, verifier] = saved.split(".");

  if (
    !settings ||
    !code ||
    !state ||
    !verifier ||
    searchParams.get("state") !== state
  ) {
    return go("/login?google=failed");
  }

  try {
    const identity = await fetchIdentity(
      settings,
      callbackUrl(request),
      code,
      verifier,
    );

    const user = await prisma.user.findUnique({
      where: { googleId: identity.googleId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        password: true,
        isActive: true,
        pendingApproval: true,
      },
    });

    if (user) {
      if (user.pendingApproval) return go("/login?google=pending");
      if (!user.isActive) return go("/login?google=deactivated");

      const { id, email, name, role, password } = user;
      const safeUser = { id, email, name, role };
      const response = go("/");
      setSessionCookie(response, createSessionToken(safeUser, password));

      return response;
    }

    // Not connected yet. A matching email is not enough on its own, because
    // sign-up does not verify email addresses: the password is asked for once.
    const sameEmail = await prisma.user.findUnique({
      where: { email: identity.email },
      select: { id: true },
    });
    if (!sameEmail) return go("/register?google=none");

    const response = go("/login/connect-google");
    response.headers.append(
      "Set-Cookie",
      shortCookie(LINK_COOKIE, createLinkToken(identity), COOKIE_SECONDS),
    );

    return response;
  } catch (error) {
    logger.error("Google sign-in failed", error);

    return go("/login?google=failed");
  }
}
