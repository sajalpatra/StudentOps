/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS script */

// Demo data for LOCAL development: npm run db:seed
//
// - Runs only when DATABASE_URL points at localhost or 127.0.0.1, and never
//   when NODE_ENV is "production". For a real server use create-admin.cjs.
// - Every demo account ends in @example.test, a domain nobody can own.
// - It only creates what is missing. It never updates or deletes anything, so it
//   is safe to run again (a changed SEED_PASSWORD will not change old accounts).
// - Password: SEED_PASSWORD (required, there is no default).

const { existsSync } = require("node:fs");

if (existsSync(".env")) process.loadEnvFile();

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const { hash, truncates } = require("bcryptjs");

const DOMAIN = "@example.test";
const BATCH = "2023-2027";
const DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const DEPARTMENTS = [
  { code: "CSE", name: "Computer Science" },
  { code: "ECE", name: "Electronics" },
];

const ADMIN = { email: `admin${DOMAIN}`, name: "Demo Admin" };

const TEACHERS = [
  {
    email: `teacher.anita${DOMAIN}`,
    name: "Anita Sen",
    employeeId: "DEMO-T-001",
    department: "CSE",
  },
  {
    email: `teacher.rahul${DOMAIN}`,
    name: "Rahul Das",
    employeeId: "DEMO-T-002",
    department: "ECE",
  },
];

// skips: every Nth class is missed, so some students fall below the 75% target.
const STUDENTS = [
  { key: "aarav", name: "Aarav Roy", roll: "DEMO-CSE-001", department: "CSE", skips: 10 },
  { key: "diya", name: "Diya Ghosh", roll: "DEMO-CSE-002", department: "CSE", skips: 6 },
  { key: "ishaan", name: "Ishaan Paul", roll: "DEMO-CSE-003", department: "CSE", skips: 3 },
  { key: "meera", name: "Meera Nair", roll: "DEMO-CSE-004", department: "CSE", skips: 8 },
  { key: "kabir", name: "Kabir Khan", roll: "DEMO-ECE-001", department: "ECE", skips: 4 },
  { key: "sara", name: "Sara Mondal", roll: "DEMO-ECE-002", department: "ECE", skips: 9 },
].map((student) => ({ ...student, email: `student.${student.key}${DOMAIN}` }));

// teacher: index in TEACHERS. departments: who is enrolled. days: 1 = Monday.
const SUBJECTS = [
  { code: "DEMO-CS701", name: "Machine Learning", credits: 4, teacher: 0, departments: ["CSE"], days: [1, 3, 5] },
  { code: "DEMO-CS702", name: "Cloud Computing", credits: 3, teacher: 0, departments: ["CSE"], days: [2, 4] },
  { code: "DEMO-EC701", name: "Digital Signal Processing", credits: 4, teacher: 1, departments: ["ECE"], days: [1, 2, 4] },
  { code: "DEMO-HS701", name: "Professional Ethics", credits: 2, teacher: 1, departments: ["CSE", "ECE"], days: [3, 5] },
];

function assertLocalDatabase(connectionString) {
  const refuse = (reason) => {
    throw new Error(`Refusing to seed: ${reason}`);
  };

  if (!connectionString) refuse("DATABASE_URL is not set.");
  if (!URL.canParse(connectionString)) refuse("DATABASE_URL is not a valid URL.");

  const url = new URL(connectionString);

  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    refuse("DATABASE_URL must start with postgresql://");
  }
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
    refuse("the database host must be localhost or 127.0.0.1.");
  }
  // The pg driver lets ?host= replace the host checked above.
  if (url.searchParams.has("host") || url.searchParams.has("hostaddr")) {
    refuse("DATABASE_URL must not override the host in its query string.");
  }
}

// Midnight UTC of the Indian calendar day, `offset` days from today.
function day(offset) {
  const today = new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);

  return new Date(new Date(`${today}T00:00:00.000Z`).getTime() + offset * DAY_MS);
}

async function ensureUser(prisma, { email, name, role, password, profile }) {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      role: true,
      student: { select: { id: true } },
      teacher: { select: { id: true } },
    },
  });

  const user =
    existing ??
    (await prisma.user.create({
      data: {
        email,
        name,
        role,
        password,
        emailVerifiedAt: new Date(),
        ...profile,
      },
      select: {
        id: true,
        role: true,
        student: { select: { id: true } },
        teacher: { select: { id: true } },
      },
    }));

  const missingProfile =
    (role === "STUDENT" && !user.student) ||
    (role === "TEACHER" && !user.teacher);

  if (user.role !== role || missingProfile) {
    throw new Error(
      `${email} already exists but is not a demo ${role} account. Nothing about it was changed.`,
    );
  }

  return user;
}

async function seedPeople(prisma, password) {
  for (const department of DEPARTMENTS) {
    await prisma.department.upsert({
      where: { code: department.code },
      update: {},
      create: department,
    });
  }
  await prisma.batch.upsert({
    where: { name: BATCH },
    update: {},
    create: { name: BATCH },
  });

  const admin = await ensureUser(prisma, { ...ADMIN, role: "ADMIN", password });

  const teachers = [];
  for (const { email, name, employeeId, department } of TEACHERS) {
    const user = await ensureUser(prisma, {
      email,
      name,
      role: "TEACHER",
      password,
      profile: { teacher: { create: { employeeId, department } } },
    });
    teachers.push({ userId: user.id, id: user.teacher.id });
  }

  const students = [];
  for (const { email, name, roll, department, skips } of STUDENTS) {
    const user = await ensureUser(prisma, {
      email,
      name,
      role: "STUDENT",
      password,
      profile: {
        student: {
          create: { rollNumber: roll, department, batch: BATCH, semester: 7 },
        },
      },
    });
    students.push({ id: user.student.id, department, skips });
  }

  return { admin, teachers, students };
}

async function seedSubjects(prisma, teachers, students) {
  const subjects = [];

  for (const { code, name, credits, teacher, departments, days } of SUBJECTS) {
    const subject = await prisma.subject.upsert({
      where: { code },
      update: {},
      create: { code, name, credits, teacherId: teachers[teacher].id },
      select: { id: true },
    });
    const enrolled = students.filter((s) => departments.includes(s.department));

    await prisma.enrollment.createMany({
      data: enrolled.map((s) => ({ studentId: s.id, subjectId: subject.id })),
      skipDuplicates: true,
    });

    subjects.push({
      id: subject.id,
      teacherUserId: teachers[teacher].userId,
      students: enrolled,
      days,
    });
  }

  return subjects;
}

// Four weeks up to yesterday. A subject that already has any session is skipped,
// so running again never adds to (or clashes with) attendance marked in the app.
async function seedAttendance(prisma, subjects) {
  for (const subject of subjects) {
    const existing = await prisma.attendanceSession.count({
      where: { subjectId: subject.id },
    });
    if (existing > 0) continue;

    const dates = [];
    for (let offset = -28; offset < 0; offset++) {
      const date = day(offset);
      if (subject.days.includes(date.getUTCDay())) dates.push(date);
    }

    await prisma.$transaction(
      dates.map((sessionDate, index) =>
        prisma.attendanceSession.create({
          data: {
            subjectId: subject.id,
            sessionDate,
            period: 1,
            createdById: subject.teacherUserId,
            records: {
              create: subject.students.map((student) => ({
                studentId: student.id,
                status:
                  index % student.skips === student.skips - 1
                    ? "ABSENT"
                    : index % 11 === 7
                      ? "LATE"
                      : "PRESENT",
              })),
            },
          },
          select: { id: true },
        }),
      ),
    );
  }
}

async function seedTasks(prisma, students) {
  const tasks = [
    { title: "Revise last week's lecture notes", status: "TODO", due: 2 },
    { title: "Practise aptitude questions", status: "IN_PROGRESS", due: 5 },
    { title: "Update resume", status: "COMPLETED", due: -3 },
  ];

  for (const student of students) {
    for (const { title, status, due } of tasks) {
      const found = await prisma.task.findFirst({
        where: { studentId: student.id, title },
        select: { id: true },
      });
      if (found) continue;

      await prisma.task.create({
        data: { studentId: student.id, title, status, dueDate: day(due) },
      });
    }
  }
}

async function seedAssignments(prisma, subjects) {
  const assignments = [
    { title: "Unit 1 problem set", description: "Solve all the questions from unit 1.", due: -5 },
    { title: "Mini project proposal", description: "One page: problem, plan and team.", due: 6 },
    { title: "Unit 2 short notes", description: null, due: 14 },
  ];

  for (const subject of subjects) {
    for (const [index, { title, description, due }] of assignments.entries()) {
      const found = await prisma.assignment.findFirst({
        where: { subjectId: subject.id, title },
        select: { id: true },
      });
      if (found) continue;

      // Some progress on the first two; a student without a row is still TODO.
      const progress = subject.students.flatMap((student, position) => {
        if (index === 2 || position % 3 === 2) return [];

        const done = index === 0;
        return [
          {
            studentId: student.id,
            status: done ? "COMPLETED" : "IN_PROGRESS",
            completedAt: done ? day(-6) : null,
          },
        ];
      });

      await prisma.assignment.create({
        data: {
          subjectId: subject.id,
          title,
          description,
          dueDate: day(due),
          createdById: subject.teacherUserId,
          submissions: { create: progress },
        },
      });
    }
  }
}

async function seedNotices(prisma, admin, teachers) {
  const notices = [
    {
      title: "Semester examination schedule",
      body: "The tentative examination schedule will be shared by the examination cell. Keep your admit card ready.",
      departmentCode: null,
      authorId: admin.id,
    },
    {
      title: "Library timings extended",
      body: "The library stays open until 8 pm on working days this month.",
      departmentCode: null,
      authorId: admin.id,
    },
    {
      title: "CSE project group registration",
      body: "Submit your final-year project group of up to four members to your project guide.",
      departmentCode: "CSE",
      authorId: teachers[0].userId,
    },
    {
      title: "ECE lab rescheduled",
      body: "This week's signal processing lab moves to Friday afternoon.",
      departmentCode: "ECE",
      authorId: teachers[1].userId,
    },
  ];

  for (const notice of notices) {
    const found = await prisma.notice.findFirst({
      where: { title: notice.title, authorId: notice.authorId },
      select: { id: true },
    });
    if (!found) await prisma.notice.create({ data: notice });
  }
}

async function seedPlacements(prisma, admin) {
  // departmentCodes must always be written: [] means every department.
  const placements = [
    {
      company: "Example Systems",
      role: "Graduate Engineer Trainee",
      description: "Entry-level engineering role with six months of training.",
      eligibility: "No active backlogs.",
      minSemester: 7,
      departmentCodes: [],
      deadline: day(20),
      applyUrl: "https://example.com/careers/graduate-engineer",
    },
    {
      company: "Sample Cloud Labs",
      role: "Software Developer Intern",
      description: "Six-month internship building web services.",
      eligibility: "Comfortable with one programming language and SQL.",
      minSemester: 6,
      departmentCodes: ["CSE"],
      deadline: day(10),
      applyUrl: "https://example.com/careers/developer-intern",
    },
    {
      company: "Demo Electronics",
      role: "Embedded Systems Intern",
      description: "Firmware testing and board bring-up.",
      eligibility: null,
      minSemester: 6,
      departmentCodes: ["ECE"],
      deadline: day(-4),
      applyUrl: null,
    },
  ];

  for (const placement of placements) {
    const found = await prisma.placement.findFirst({
      where: {
        company: placement.company,
        role: placement.role,
        createdById: admin.id,
      },
      select: { id: true },
    });
    if (found) continue;

    await prisma.placement.create({
      data: { ...placement, createdById: admin.id },
    });
  }
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed: NODE_ENV is production.");
  }

  const connectionString = process.env.DATABASE_URL;
  assertLocalDatabase(connectionString);

  const plainPassword = process.env.SEED_PASSWORD;
  if (!plainPassword || plainPassword.length < 8 || truncates(plainPassword)) {
    throw new Error(
      "Set SEED_PASSWORD (for the demo accounts): at least 8 characters and at most 72 bytes.",
    );
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const password = await hash(plainPassword, 12);
    const { admin, teachers, students } = await seedPeople(prisma, password);
    const subjects = await seedSubjects(prisma, teachers, students);

    await seedAttendance(prisma, subjects);
    await seedTasks(prisma, students);
    await seedAssignments(prisma, subjects);
    await seedNotices(prisma, admin, teachers);
    await seedPlacements(prisma, admin);
  } finally {
    await prisma.$disconnect();
  }

  console.log("Demo data is ready. Sign in with:");
  for (const { email } of [ADMIN, ...TEACHERS, ...STUDENTS]) {
    console.log(`  ${email}`);
  }
  console.log("Password: your SEED_PASSWORD (accounts made earlier keep theirs).");
}

main().catch((error) => {
  console.error("Seeding failed:", error.message);
  process.exitCode = 1;
});
