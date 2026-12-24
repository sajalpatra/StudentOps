// Public sign-up. It only ever creates STUDENT accounts.

import type { Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  BCRYPT_ROUNDS,
  emailSchema,
  newPasswordSchema,
  tooManyRequests,
} from "../shared";
import { holdBatch, holdDepartment } from "@/lib/academics";
import { ApiError, parseBody, route, type FieldErrors } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";

// High on purpose: a whole class registering together may share one IP address.
const IP_LIMIT = { limit: 200, windowMs: 60 * 60 * 1000 };

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(80, "Name is too long."),
  email: emailSchema,
  password: newPasswordSchema,
  rollNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Enter your roll number.")
    .max(30, "Roll number is too long."),
  department: z.string().trim().min(1, "Choose your department.").max(80),
  batch: z.string().trim().min(1, "Choose your batch.").max(30),
  semester: z
    .number("Choose your semester.")
    .int("Choose your semester.")
    .min(1, "Choose your semester.")
    .max(12, "Choose your semester."),
});

type RegisterData = z.output<typeof registerSchema>;

function rejectIfAny(status: number, message: string, errors: FieldErrors) {
  if (Object.keys(errors).length > 0) {
    throw new ApiError(status, message, errors);
  }
}

// The dropdown only offers real values, but a request can be written by hand.
async function checkDepartmentAndBatch(
  tx: Prisma.TransactionClient,
  { department, batch }: RegisterData,
) {
  const foundDepartment = await holdDepartment(tx, department);
  const foundBatch = await holdBatch(tx, batch);

  const errors: FieldErrors = {};
  if (!foundDepartment) {
    errors.department = ["Choose a department from the list."];
  }
  if (!foundBatch) errors.batch = ["Choose a batch from the list."];

  rejectIfAny(400, "Please check the details you entered.", errors);
}

// Says which field is taken. The unique constraints still catch a race.
async function checkNotTaken({ email, rollNumber }: RegisterData) {
  const [user, students] = await Promise.all([
    prisma.user.findUnique({ where: { email }, select: { id: true } }),
    // Ignores case, to also catch roll numbers saved before they were upper-cased.
    prisma.student.findMany({
      where: { rollNumber: { equals: rollNumber, mode: "insensitive" } },
      select: { rollNumber: true },
    }),
  ]);

  const errors: FieldErrors = {};
  if (user) errors.email = ["This email is already registered."];
  // Compared again because the insensitive filter treats "_" as a wildcard.
  if (students.some((s) => s.rollNumber.toUpperCase() === rollNumber)) {
    errors.rollNumber = ["This roll number is already registered."];
  }

  rejectIfAny(409, "An account with these details already exists.", errors);
}

export const POST = route(async (request) => {
  const data = await parseBody(request, registerSchema);

  const retryAfter = hitRateLimit(`register:ip:${clientIp(request)}`, IP_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  await checkNotTaken(data);
  const passwordHash = await hash(data.password, BCRYPT_ROUNDS);

  const user = await prisma.$transaction(async (tx) => {
    await checkDepartmentAndBatch(tx, data);

    return tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: passwordHash,
        role: "STUDENT",
        student: {
          create: {
            rollNumber: data.rollNumber,
            department: data.department,
            batch: data.batch,
            semester: data.semester,
          },
        },
      },
      select: { id: true, name: true, email: true, role: true },
    });
  });

  const response = NextResponse.json({ user }, { status: 201 });
  setSessionCookie(response, createSessionToken(user, passwordHash));

  return response;
});
