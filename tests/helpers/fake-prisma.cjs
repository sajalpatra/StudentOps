/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// A small in-memory stand-in for the Prisma client, so tests never touch a database.
// It understands only what the app uses, and throws on anything else so that a
// test cannot pass by accident. It is NOT PostgreSQL: locks and real concurrency
// are not reproduced.

const { Prisma } = require("@prisma/client");

// [other model, my column, its column, is it a list?]
const RELATIONS = {
  user: {
    student: ["student", "id", "userId", false],
    teacher: ["teacher", "id", "userId", false],
  },
  student: {
    user: ["user", "userId", "id", false],
    enrollments: ["enrollment", "id", "studentId", true],
    attendance: ["attendanceRecord", "id", "studentId", true],
    submissions: ["assignmentSubmission", "id", "studentId", true],
    applications: ["placementApplication", "id", "studentId", true],
    tasks: ["task", "id", "studentId", true],
  },
  accountToken: { user: ["user", "userId", "id", false] },
  teacher: {
    user: ["user", "userId", "id", false],
    subjects: ["subject", "id", "teacherId", true],
  },
  subject: {
    teacher: ["teacher", "teacherId", "id", false],
    enrollments: ["enrollment", "id", "subjectId", true],
    sessions: ["attendanceSession", "id", "subjectId", true],
    assignments: ["assignment", "id", "subjectId", true],
  },
  enrollment: {
    student: ["student", "studentId", "id", false],
    subject: ["subject", "subjectId", "id", false],
  },
  attendanceSession: {
    subject: ["subject", "subjectId", "id", false],
    records: ["attendanceRecord", "id", "sessionId", true],
  },
  attendanceRecord: {
    session: ["attendanceSession", "sessionId", "id", false],
    student: ["student", "studentId", "id", false],
  },
  attendanceAudit: {
    record: ["attendanceRecord", "recordId", "id", false],
    changedBy: ["user", "changedById", "id", false],
  },
  assignment: {
    subject: ["subject", "subjectId", "id", false],
    submissions: ["assignmentSubmission", "id", "assignmentId", true],
  },
  notice: { author: ["user", "authorId", "id", false] },
  task: {},
  assignmentSubmission: {
    assignment: ["assignment", "assignmentId", "id", false],
    student: ["student", "studentId", "id", false],
  },
  placement: {
    applications: ["placementApplication", "id", "placementId", true],
  },
  placementApplication: {
    student: ["student", "studentId", "id", false],
  },
  emailLog: {},
  department: {},
  batch: {},
};

const UNIQUE = {
  user: [["email"], ["googleId"]],
  accountToken: [["tokenHash"], ["userId", "purpose"]],
  student: [["userId"], ["rollNumber"]],
  teacher: [["userId"], ["employeeId"]],
  subject: [["code"], ["joinCode"]],
  enrollment: [["studentId", "subjectId"]],
  attendanceSession: [["subjectId", "sessionDate", "period"]],
  attendanceRecord: [["sessionId", "studentId"]],
  assignmentSubmission: [["assignmentId", "studentId"]],
  department: [["code"]],
  batch: [["name"]],
  placementApplication: [["studentId", "placementId"]],
  emailLog: [["userId", "sentOn"]],
};

const DEFAULTS = {
  user: {
    role: "STUDENT",
    isActive: true,
    pendingApproval: false,
    emailAlerts: true,
    googleId: null,
    emailVerifiedAt: null,
  },
  placementApplication: { registeredAt: null, result: null },
  attendanceSession: { period: 1, version: 0, createdById: null },
  task: { status: "TODO", description: null, dueDate: null },
};

const tables = {};
let nextId = 0;

function reset() {
  for (const model of Object.keys(RELATIONS)) tables[model] = [];
}
reset();

function prismaError(code) {
  return new Prisma.PrismaClientKnownRequestError(`Fake ${code}`, {
    code,
    clientVersion: "test",
  });
}

const comparable = (value) => (value instanceof Date ? value.getTime() : value);
const same = (a, b) => comparable(a) === comparable(b);
const isOperators = (value) =>
  value !== null && typeof value === "object" && !(value instanceof Date);

function related(model, row, key) {
  const [other, from, to, many] = RELATIONS[model][key];
  const rows = tables[other].filter((item) => item[to] === row[from]);

  return { other, many, rows };
}

function matchesValue(value, condition) {
  if (!isOperators(condition)) return same(value, condition);

  return Object.entries(condition).every(([operator, expected]) => {
    if (expected === undefined || operator === "mode") return true;

    if (operator === "equals") {
      return condition.mode === "insensitive"
        ? String(value).toLowerCase() === String(expected).toLowerCase()
        : same(value, expected);
    }
    if (operator === "not") return !matchesValue(value, expected);
    if (operator === "in") return expected.some((item) => same(value, item));
    if (operator === "gte") return comparable(value) >= comparable(expected);
    if (operator === "lt") return comparable(value) < comparable(expected);
    if (operator === "isEmpty") return (value.length === 0) === expected;
    if (operator === "has") return value.includes(expected);

    throw new Error(`Fake Prisma: unsupported filter "${operator}".`);
  });
}

function matches(model, row, where = {}) {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === "AND") return [condition].flat().every((w) => matches(model, row, w));
    if (key === "OR") return condition.some((w) => matches(model, row, w));

    if (RELATIONS[model][key]) {
      const { other, many, rows } = related(model, row, key);

      if (!many) return rows.length > 0 && matches(other, rows[0], condition);
      if ("some" in condition) {
        return rows.some((item) => matches(other, item, condition.some));
      }
      if ("none" in condition) {
        return !rows.some((item) => matches(other, item, condition.none));
      }
      throw new Error(`Fake Prisma: unsupported list filter on "${key}".`);
    }

    // A compound unique key, e.g. subjectId_sessionDate_period.
    if (key.includes("_")) return matches(model, row, condition);

    return matchesValue(row[key] ?? null, condition);
  });
}

function valueAt(model, row, order) {
  const [key, next] = Object.entries(order)[0];

  if (typeof next === "string") return [comparable(row[key]), next];

  const { other, rows } = related(model, row, key);
  return valueAt(other, rows[0], next);
}

function sorted(model, rows, orderBy = []) {
  return [...rows].sort((a, b) => {
    for (const order of [orderBy].flat()) {
      const [left, direction] = valueAt(model, a, order);
      const [right] = valueAt(model, b, order);
      if (left === right) continue;

      return (left < right ? -1 : 1) * (direction === "desc" ? -1 : 1);
    }
    return 0;
  });
}

function find(model, { where, orderBy, take } = {}) {
  const found = tables[model].filter((row) => matches(model, row, where));

  return sorted(model, found, orderBy).slice(0, take);
}

function shape(model, row, select) {
  if (!select) return structuredClone(row);

  const result = {};
  for (const [key, spec] of Object.entries(select)) {
    if (!spec) continue;

    if (!RELATIONS[model][key]) {
      result[key] = structuredClone(row[key] ?? null);
      continue;
    }

    const { other, many, rows } = related(model, row, key);
    if (many) {
      const kept = rows.filter((item) => matches(other, item, spec.where));
      result[key] = sorted(other, kept, spec.orderBy)
        .slice(0, spec.take)
        .map((item) => shape(other, item, spec.select));
    } else {
      result[key] = rows[0] ? shape(other, rows[0], spec.select) : null;
    }
  }
  return result;
}

function assertUnique(model, row) {
  for (const columns of UNIQUE[model] ?? []) {
    const clash = tables[model].some(
      (other) =>
        other.id !== row.id &&
        // As in SQL, empty values never clash.
        columns.every((c) => row[c] != null && same(other[c], row[c])),
    );
    if (clash) throw prismaError("P2002");
  }
}

function insert(model, data) {
  const row = {
    id: data.id ?? `${model}-${++nextId}`,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...DEFAULTS[model],
  };
  const nested = [];

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (RELATIONS[model][key]) nested.push([key, value.create]);
    else row[key] = structuredClone(value);
  }

  assertUnique(model, row);
  tables[model].push(row);

  for (const [key, children] of nested) {
    const [other, from, to] = RELATIONS[model][key];
    for (const child of [children].flat()) {
      insert(other, { ...child, [to]: row[from] });
    }
  }
  return row;
}

function change(model, row, data) {
  const next = { ...row, updatedAt: new Date() };

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;

    if (RELATIONS[model][key]) {
      const { other, rows } = related(model, row, key);
      change(other, rows[0], value.update);
    } else if (isOperators(value) && "increment" in value) {
      next[key] = row[key] + value.increment;
    } else {
      next[key] = structuredClone(value);
    }
  }

  assertUnique(model, next);
  Object.assign(row, next);
}

// Only the cascades that the tests rely on.
const CASCADES = {
  user: ["student", "teacher", "accountToken"],
};

function remove(model, rows) {
  const ids = rows.map((row) => row.id);
  for (const child of CASCADES[model] ?? []) {
    tables[child] = tables[child].filter((row) => !ids.includes(row.userId));
  }
  tables[model] = tables[model].filter((row) => !rows.includes(row));
}

function delegate(model) {
  const first = (args) => find(model, args)[0];
  const output = (row, args) => (row ? shape(model, row, args.select) : null);
  const required = (row) => {
    if (!row) throw prismaError("P2025");
    return row;
  };

  return {
    findUnique: async (args) => output(first(args), args),
    findFirst: async (args) => output(first(args), args),
    findUniqueOrThrow: async (args) => output(required(first(args)), args),
    findMany: async (args = {}) => find(model, args).map((r) => output(r, args)),
    count: async (args) => find(model, args).length,
    create: async (args) => output(insert(model, args.data), args),
    createMany: async ({ data }) => ({
      count: [data].flat().map((item) => insert(model, item)).length,
    }),
    createManyAndReturn: async (args) =>
      args.data.map((item) => output(insert(model, item), args)),
    update: async (args) => {
      const row = required(first(args));
      change(model, row, args.data);
      return output(row, args);
    },
    updateMany: async (args) => {
      const rows = find(model, args);
      for (const row of rows) change(model, row, args.data);
      return { count: rows.length };
    },
    upsert: async (args) => {
      const row = first(args);
      if (!row) return output(insert(model, args.create), args);
      change(model, row, args.update);
      return output(row, args);
    },
    deleteMany: async (args) => {
      const rows = find(model, args);
      remove(model, rows);
      return { count: rows.length };
    },
  };
}

// Transactions run one after another, a crude version of the row lock that
// makes the second of two saves wait for the first.
let queue = Promise.resolve();

const prisma = {
  ...Object.fromEntries(
    Object.keys(RELATIONS).map((model) => [model, delegate(model)]),
  ),
  $transaction(work) {
    const result = queue.then(async () => {
      const snapshot = structuredClone(tables);
      try {
        return await work(prisma);
      } catch (error) {
        Object.assign(tables, snapshot); // roll back
        throw error;
      }
    });
    queue = result.catch(() => {});
    return result;
  },
  // Only the "lock this row" queries in lib/academics and lib/placements.
  async $queryRaw(strings, value) {
    const sql = strings.join("?");
    const table = /FROM "(\w+)"/.exec(sql)[1].toLowerCase();
    const column = /WHERE "(\w+)"/.exec(sql)[1];

    return structuredClone(tables[table].filter((row) => row[column] === value));
  },
};

module.exports = { prisma, tables, insert, reset };
