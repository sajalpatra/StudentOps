// "Continue with Google": the OAuth authorization code flow with PKCE. Google
// only says who the person is; the session is our usual cookie from lib/auth.

import { createHash, randomBytes } from "node:crypto";
import * as jwt from "jsonwebtoken";
import { getAuthSecret } from "@/lib/auth";

/** Holds `state.verifier` while the person is at Google. */
export const STATE_COOKIE = "studentops_google_state";
/** Holds a verified Google identity that is not connected to a user yet. */
export const LINK_COOKIE = "studentops_google_link";
export const COOKIE_SECONDS = 10 * 60;

export type GoogleIdentity = { googleId: string; email: string };
export type GoogleSettings = { clientId: string; clientSecret: string };

export function googleSettings(): GoogleSettings | null {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export const randomToken = () => randomBytes(32).toString("base64url");

/** Must match a redirect address registered with Google. */
export function callbackUrl(request: Request): string {
  const base = process.env.APP_URL?.trim() || new URL(request.url).origin;

  return new URL("/api/auth/google/callback", base).href;
}

export function authorizationUrl(
  { clientId }: GoogleSettings,
  redirectUri: string,
  state: string,
  verifier: string,
): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");

  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  return url.href;
}

/** Swaps the one-time code for the identity. Throws if anything is off. */
export async function fetchIdentity(
  { clientId, clientSecret }: GoogleSettings,
  redirectUri: string,
  code: string,
  verifier: string,
): Promise<GoogleIdentity> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Google refused the sign-in code (${response.status}).`);
  }

  // The signature is not checked because this token came straight from Google
  // over HTTPS, in answer to our secret. Its claims still are.
  const { id_token: idToken } = (await response.json()) as { id_token: string };
  const claims = jwt.decode(idToken);

  if (
    !claims ||
    typeof claims === "string" ||
    !["https://accounts.google.com", "accounts.google.com"].includes(
      claims.iss ?? "",
    ) ||
    claims.aud !== clientId ||
    !claims.exp ||
    claims.exp * 1000 < Date.now() ||
    claims.email_verified !== true ||
    typeof claims.sub !== "string" ||
    typeof claims.email !== "string"
  ) {
    throw new Error("Google's answer could not be trusted.");
  }

  return { googleId: claims.sub, email: claims.email.toLowerCase() };
}

// A different key from session tokens, so one can never be used as the other.
const linkKey = () => `${getAuthSecret()}|google-link`;

export function createLinkToken(identity: GoogleIdentity): string {
  return jwt.sign(identity, linkKey(), { expiresIn: COOKIE_SECONDS });
}

export function readLinkToken(token: string | undefined): GoogleIdentity | null {
  if (!token) return null;

  try {
    const payload = jwt.verify(token, linkKey());

    return typeof payload === "string"
      ? null
      : { googleId: payload.googleId, email: payload.email };
  } catch {
    return null;
  }
}

/** A Set-Cookie value. Pass maxAge 0 to remove the cookie. */
export function shortCookie(name: string, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";

  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
