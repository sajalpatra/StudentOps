// Public sign-up. A student can sign in at once. Teachers and placement
// officers wait for an admin, because they can see students' records.
// Admin accounts cannot be created here.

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
import { assertDepartment } from "@/app/api/admin/_lib";
import {
  assertTeacherUnique,
  teacherFields,
} from "@/app/api/admin/teachers/_schema";
import { holdBatch, holdDepartment } from "@/lib/academics";
import { ApiError, parseBody, route, type FieldErrors } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";

// High on purpose: a whole class registering together may share one IP address.
const IP_LIMIT = { limit: 200, windowMs: 60 * 60 * 1000 };

const accountFields = {
  name: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(80, "Name is too long."),
  email: emailSchema,
  password: newPasswordSchema,
};

const studentSchema = z.object({
  role: z.literal("STUDENT"),
  ...accountFields,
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

const teacherSchema = z.object({
  role: z.literal("TEACHER"),
  ...accountFields,
  employeeId: teacherFields.employeeId,
  department: teacherFields.department,
});

const officerSchema = z.object({
  role: z.literal("PLACEMENT"),
  ...accountFields,
});

const registerSchema = z.preprocess(
  // Without a role it is a student.
  (body) =>
    body && typeof body === "object" && !("role" in body)
      ? { ...body, role: "STUDENT" }
      : body,
  z.discriminatedUnion("role", [studentSchema, teacherSchema, officerSchema]),
);

// Fewer than students: each one lands in the admin's approval list.
const STAFF_IP_LIMIT = { limit: 20, windowMs: 60 * 60 * 1000 };

type RegisterData = z.output<typeof studentSchema>;
type StaffData =
  z.output<typeof teacherSchema> | z.output<typeof officerSchema>;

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

/** Saves an account that stays inactive until an admin approves it. */
async function requestStaffAccount(data: StaffData) {
  if (data.role === "TEACHER") {
    await assertTeacherUnique(data);
  } else if (
    await prisma.user.findUnique({
      where: { email: data.email },
      select: { id: true },
    })
  ) {
    throw new ApiError(409, "An account with these details already exists.", {
      email: ["This email is already registered."],
    });
  }

  const password = await hash(data.password, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    if (data.role === "TEACHER") await assertDepartment(tx, data.department);

    await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        password,
        role: data.role,
        isActive: false,
        pendingApproval: true,
        teacher:
          data.role === "TEACHER"
            ? {
                create: {
                  employeeId: data.employeeId,
                  department: data.department,
                },
              }
            : undefined,
      },
      select: { id: true },
    });
  });
}

export const POST = route(async (request) => {
  const data = await parseBody(request, registerSchema);

  if (data.role !== "STUDENT") {
    const wait = hitRateLimit(
      `register-staff:ip:${clientIp(request)}`,
      STAFF_IP_LIMIT,
    );
    if (wait) return tooManyRequests(wait);

    await requestStaffAccount(data);
    // No session: they cannot sign in yet.
    return NextResponse.json({ pending: true }, { status: 201 });
  }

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
