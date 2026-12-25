// Step 1: send the person to Google.

import { NextResponse } from "next/server";
import {
  authorizationUrl,
  callbackUrl,
  COOKIE_SECONDS,
  googleSettings,
  randomToken,
  shortCookie,
  STATE_COOKIE,
} from "@/lib/google";

export async function GET(request: Request) {
  const settings = googleSettings();
  if (!settings) {
    return new NextResponse(null, {
      status: 302,
      headers: { Location: "/login?google=unavailable" },
    });
  }

  // state stops a forged reply; the verifier stops a stolen code being used.
  const state = randomToken();
  const verifier = randomToken();

  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: authorizationUrl(
        settings,
        callbackUrl(request),
        state,
        verifier,
      ),
      "Set-Cookie": shortCookie(
        STATE_COOKIE,
        `${state}.${verifier}`,
        COOKIE_SECONDS,
      ),
    },
  });
}
