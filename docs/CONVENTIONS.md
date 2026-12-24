# StudentOps code conventions

Keep it simple, readable and typed. Comment only where the reason is not obvious.

## Security rules (every page and API)

1. Every page calls `requirePageRole`. Every handler calls `authorize`. A layout or
   hidden button is not protection.
2. Never accept `role`, `studentId`, `teacherId` or `userId` from the browser to decide
   ownership. Get them from the session (`requireStudent`, `requireTeacher`).
3. Validate every body, query and URL param with Zod.
4. Use `select` in Prisma. Never return `password`, and never return internal error text.
5. Users are never deleted: set `User.isActive = false`. Never delete a subject that has
   attendance sessions or assignments.

## Server helpers

```ts
// @/lib/guards
requirePageRole(role): Promise<SessionUser>        // pages and layouts: redirects
authorize(...roles): Promise<{ user, denied }>     // handlers: if (denied) return denied;

// @/lib/api
route<P>(handler)                  // wraps a handler: CSRF check + JSON errors
new ApiError(status, message, details?)            // throw for expected failures
parseBody(request, schema)         // Promise<output>, 400 with details
parseQuery(request, schema)        // output; values are strings (use z.coerce)
parseParams(context.params, schema)// Promise<output>
idSchema                           // for every record id

// @/lib/student   (pass the session user)
requireStudent(user)   // { id, rollNumber, department, batch, semester } or 403
getStudentProfile(user)            // same, or null

// @/lib/teacher
requireTeacher(user)   // { id, employeeId, department } or 403
getTeacherProfile(user)            // same, or null
requireOwnSubject(teacherId, subjectId)  // { id, code, name, credits } or 404

// @/lib/attendance  (the only place percentages are calculated)
ATTENDANCE_TARGET                  // 75
isBelowTarget(present, total)      // the only "below 75%" check (exact counts)
attendancePercentage(present, total)       // 0-100; LATE is not present
summarizeAttendance(records)       // { total, present, absent, late, percentage }

// @/lib/dates
dateOnlySchema                     // Zod: "YYYY-MM-DD" -> Date at UTC midnight
parseDateOnly(text)                // Date | null
toDateOnly(date)                   // "YYYY-MM-DD"
todayDateOnly()                    // today in India, "YYYY-MM-DD"
startOfToday()                     // today as a Date at UTC midnight
isPastDay(date)                    // true only after that whole day
formatDate(date)                   // "24 Dec 2026"
formatDateTime(date)               // for timestamps such as createdAt

// @/lib/visibility  (Prisma `where` objects)
noticeVisibilityWhere(departmentCode)
placementVisibilityWhere(departmentCode)
assignmentVisibilityWhere(studentId)

// @/lib/academics  (inside prisma.$transaction, around saving a department or batch)
holdDepartment(tx, code)  holdBatch(tx, name)    // before saving a record that uses it
lockDepartment(tx, id)    lockBatch(tx, id)      // before renaming or deleting it

// @/app/api/auth/shared
newPasswordSchema                  // for every password being set

// @/lib/logger
logger.info(message, context?)  logger.warn(...)  logger.error(message, error?, context?)

// @/lib/prisma
prisma
```

`route` turns Prisma errors into responses: `P2002` 409, `P2003` 409, `P2025` 404.
Anything else is logged and answered with a general 500.

### Data rules

- `sessionDate`, `dueDate` and `deadline` are all stored as **UTC midnight of the day**.
  Use `dateOnlySchema` to read them and `isPastDay` to decide "overdue" or "closed".
- `department` on Student, Teacher and Notice holds the department **code** (e.g. `CSE`).
- Always write `Placement.departmentCodes` (`[]` means everyone). A missing list may be
  stored as NULL, which the "open to all" filter does not match.
- Combine visibility with your own filters using `AND`, so an `OR` is not overwritten.
- An assignment with no submission row for a student is `TODO`.

## API example

`src/app/api/teacher/assignments/route.ts`

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema, parseBody, route } from "@/lib/api";
import { dateOnlySchema } from "@/lib/dates";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireOwnSubject, requireTeacher } from "@/lib/teacher";

const createSchema = z.object({
  subjectId: idSchema,
  title: z.string().trim().min(1, "Enter a title.").max(120),
  dueDate: dateOnlySchema,
});

export const GET = route(async () => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const teacher = await requireTeacher(user);
  const assignments = await prisma.assignment.findMany({
    where: { subject: { teacherId: teacher.id } },
    select: { id: true, title: true, dueDate: true },
    orderBy: { dueDate: "asc" },
  });

  return NextResponse.json({ assignments });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const data = await parseBody(request, createSchema);
  const teacher = await requireTeacher(user);
  await requireOwnSubject(teacher.id, data.subjectId);

  const assignment = await prisma.assignment.create({
    data: { ...data, createdById: user.id },
    select: { id: true },
  });

  return NextResponse.json({ assignment }, { status: 201 });
});
```

For `[id]` routes:

```ts
export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const teacher = await requireTeacher(user);

  // Ownership is part of the query: someone else's record is simply not found.
  const { count } = await prisma.assignment.deleteMany({
    where: { id, subject: { teacherId: teacher.id } },
  });
  if (count === 0) throw new ApiError(404, "Assignment not found.");

  return NextResponse.json({ success: true });
});
```

## Page example

One layout per role draws the shell. `src/app/teacher/layout.tsx`:

```tsx
import AppShell from "@/components/app-shell";
import { requirePageRole } from "@/lib/guards";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageRole("TEACHER");

  return (
    <AppShell role="TEACHER" userName={user.name}>
      {children}
    </AppShell>
  );
}
```

The shell already provides `<main>` and spacing, so pages and their components return a
fragment, without their own `<main>`, sidebar or logout button.

`src/app/teacher/assignments/page.tsx` stays a server component:

```tsx
import type { Metadata } from "next";
import AssignmentList from "@/components/teacher/assignment-list";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
  await requirePageRole("TEACHER"); // required even with the layout

  return <AssignmentList />;
}
```

`src/components/teacher/assignment-list.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";

type Assignment = { id: string; title: string; dueDate: string };

export default function AssignmentList() {
  const { data, error, loading, reload } = useApi<{ assignments: Assignment[] }>(
    "/api/teacher/assignments",
  );
  const [target, setTarget] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  async function remove() {
    if (!target) return;
    setDeleting(true);
    setDeleteError("");

    try {
      await apiFetch(`/api/teacher/assignments/${target.id}`, { method: "DELETE" });
      setTarget(null);
      reload();
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader title="Assignments" description="Work set for your subjects." />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <Card>
          <Table
            caption="Assignments"
            rows={data.assignments}
            rowKey={(row) => row.id}
            columns={[
              { header: "Title", cell: (row) => row.title },
              { header: "Due", cell: (row) => formatDate(row.dueDate) },
              {
                header: "Actions",
                cell: (row) => (
                  <Button variant="ghost" size="sm" onClick={() => setTarget(row)}>
                    Delete
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      )}

      <ConfirmDialog
        open={target !== null}
        title="Delete assignment?"
        message={`"${target?.title}" and all progress on it will be removed.`}
        confirmLabel="Delete"
        loading={deleting}
        error={deleteError}
        onConfirm={remove}
        onCancel={() => {
          setTarget(null);
          setDeleteError("");
        }}
      />
    </>
  );
}
```

## UI components

| Import from | Exports and main props |
|---|---|
| `@/components/ui/button` | `Button` (`variant`: primary, secondary, danger, ghost; `size`: sm, md; `loading`), `buttonClasses(variant, size, className)` for links |
| `@/components/ui/card` | `Card` (`title`, `subtitle`, `actions`, `className`) |
| `@/components/ui/field` | `Input`, `Select`, `Textarea` (`label`, `error`, `hint` + native props), `Checkbox` (`label`) |
| `@/components/ui/table` | `Table` (`caption`, `columns: { header, cell }[]`, `rows`, `rowKey`, `empty`) |
| `@/components/ui/badge` | `Badge` (`tone`: neutral, indigo, sky, green, amber, red), type `BadgeTone` |
| `@/components/ui/modal` | `Modal` (`open`, `onClose`, `title`), `ConfirmDialog` (`open`, `title`, `message`, `confirmLabel`, `danger`, `loading`, `error`, `onConfirm`, `onCancel`), `useDialog` |
| `@/components/ui/states` | `Spinner` (`label`), `Skeleton` (`className`), `EmptyState` (`title`, `message`, `action`), `ErrorState` (`message`, `onRetry`) |
| `@/components/ui/alert` | `Alert` (`tone`: success, error, info; `onDismiss`) |
| `@/components/ui/page-header` | `PageHeader` (`title`, `description`, `actions`) |
| `@/components/ui/stat-card` | `StatCard` (`label`, `value`, `hint`, `icon`, `tone`) |
| `@/components/app-shell` | default `AppShell` (`role`, `userName`) |
| `@/components/nav-config` | `NAVIGATION` (menu items per role) |

- `Button` is `type="button"` by default. Inside a form, set `type="submit"`.
- Mark the field that should get focus in a modal with `data-autofocus` (otherwise the
  first input is focused).
- The app is light mode only. Style: indigo for actions, slate for text and borders.

## Client helpers (`@/lib/client-api`)

```ts
apiFetch<T>(url, { method?, body?, signal? })  // body is sent as JSON
useApi<T>(url | null)   // { data, error, loading, reload }
ClientApiError          // .status, .message, .details (field errors)
errorMessage(error)     // text to show the user
```

A 401 sends the browser to `/login`, so the login and register forms use plain `fetch`.

Show field errors in a form like this:

```ts
catch (err) {
  setMessage(errorMessage(err));
  if (err instanceof ClientApiError) setFieldErrors(err.details ?? {});
}
// <Input label="Title" error={fieldErrors.title?.[0]} ... />
```

## Checks before finishing

```
npx tsc --noEmit
npx eslint <your files>
```
