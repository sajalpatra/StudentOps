// Shared plumbing for route handlers. Every error reaches the browser as
// { error: string, details?: { field: string[] } }.

import { Prisma } from "@prisma/client";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";
import { announceSave } from "@/lib/live";
import { logger } from "@/lib/logger";
import { readBody } from "@/lib/read-body";

export type FieldErrors = Record<string, string[] | undefined>;

/** Throw this for an expected failure. The message is shown to the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: FieldErrors;

  constructor(status: number, message: string, details?: FieldErrors) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

/** For any record id, whether it comes from the URL, the query or the body. */
export const idSchema = z.string().trim().min(1).max(64);

function validate<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);

  if (!result.success) {
    const { formErrors, fieldErrors } = z.flattenError(result.error);

    throw new ApiError(
      400,
      formErrors[0] ?? "Please check the details you entered.",
      fieldErrors as FieldErrors,
    );
  }

  return result.data;
}

// Far more than any form needs: attendance for 500 students is about 40 KB.
const MAX_JSON_BYTES = 256 * 1024;

export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  const bytes = await readBody(request, MAX_JSON_BYTES);
  if (!bytes) throw new ApiError(413, "The request is too large.");

  let body: unknown;

  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, "Invalid JSON request body.");
  }

  return validate(schema, body);
}

/** Query values are always strings: use z.coerce for numbers. */
export function parseQuery<S extends z.ZodType>(
  request: Request,
  schema: S,
): z.output<S> {
  const { searchParams } = new URL(request.url);

  return validate(schema, Object.fromEntries(searchParams));
}

/** Validates dynamic route params, e.g. parseParams(params, z.object({ id: idSchema })). */
export async function parseParams<S extends z.ZodType>(
  params: Promise<unknown>,
  schema: S,
): Promise<z.output<S>> {
  return validate(schema, await params);
}

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

// CSRF protection. Browsers send Origin with every cross-site write, so a
// missing Origin means a non-browser client, which has no cookie to abuse.
function assertSameOrigin(request: Request) {
  if (SAFE_METHODS.includes(request.method)) return;

  const origin = request.headers.get("origin");
  if (origin === null) return;

  const host = request.headers.get("host");

  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw new ApiError(403, "Cross-origin requests are not allowed.");
  }
}

const PRISMA_ERRORS: Record<string, [number, string]> = {
  P2002: [409, "A record with these details already exists."],
  P2003: [409, "A linked record is missing or still in use."],
  P2025: [404, "Record not found."],
};

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.status },
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const known = PRISMA_ERRORS[error.code];

    if (known) {
      return NextResponse.json({ error: known[1] }, { status: known[0] });
    }
  }

  logger.error("Unhandled API error", error);

  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 },
  );
}

/**
 * Wraps a route handler with the same-origin check and error handling.
 * It does NOT check who the user is: call authorize() inside the handler.
 *
 *   export const PATCH = route<{ id: string }>(async (request, { params }) => {});
 */
export function route<P = Record<string, string>>(
  handler: (
    request: Request,
    context: { params: Promise<P> },
  ) => Promise<Response>,
) {
  return async (
    request: Request,
    context: { params: Promise<P> },
  ): Promise<Response> => {
    try {
      assertSameOrigin(request);
      const response = await handler(request, context);
      if (response.ok && !SAFE_METHODS.includes(request.method)) {
        announceSave(request);
      }

      return response;
    } catch (error) {
      // Lets redirect() and other Next.js control-flow errors pass through.
      unstable_rethrow(error);
      return errorResponse(error);
    }
  };
}
