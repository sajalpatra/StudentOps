/* eslint-disable @typescript-eslint/no-require-imports -- plain CommonJS test code */

// The data each test starts with: two of everything, so "mine" and "not mine"
// can be told apart.
//   Teacher one teaches subject "s1", taken by student "asha" (CSE).
//   Teacher two teaches subject "s2", taken by student "bina" (ECE).

const { hashSync } = require("bcryptjs");
const { insert, reset } = require("./fake-prisma.cjs");
const { signOut } = require("./setup.cjs");

const PASSWORD = "test-password-1";
// Low cost only to keep tests fast.
const HASH = hashSync(PASSWORD, 4);

const day = (text) => new Date(`${text}T00:00:00.000Z`);

function addUser(id, role) {
  insert("user", {
    id,
    email: `${id}@example.test`,
    name: id,
    role,
    password: HASH,
    emailVerifiedAt: new Date(),
  });
}

function createWorld() {
  reset();
  signOut();

  insert("department", { id: "d-cse", code: "CSE", name: "Computer Science" });
  insert("department", { id: "d-ece", code: "ECE", name: "Electronics" });
  insert("batch", { id: "b-1", name: "2023-2027" });

  addUser("admin", "ADMIN");

  for (const [id, teacherId, department] of [
    ["teacher1", "t1", "CSE"],
    ["teacher2", "t2", "ECE"],
  ]) {
    addUser(id, "TEACHER");
    insert("teacher", { id: teacherId, userId: id, employeeId: teacherId, department });
  }

  for (const [id, studentId, department] of [
    ["asha", "st-asha", "CSE"],
    ["bina", "st-bina", "ECE"],
  ]) {
    addUser(id, "STUDENT");
    insert("student", {
      id: studentId,
      userId: id,
      rollNumber: studentId.toUpperCase(),
      department,
      batch: "2023-2027",
      semester: 7,
    });
  }

  for (const [id, teacherId, studentId] of [
    ["s1", "t1", "st-asha"],
    ["s2", "t2", "st-bina"],
  ]) {
    insert("subject", { id, code: id, name: id, credits: 3, teacherId });
    insert("enrollment", { studentId, subjectId: id });
    insert("assignment", {
      id: `${id}-work`,
      subjectId: id,
      title: `${id} work`,
      description: null,
      dueDate: day("2099-01-01"),
    });
  }

  insert("task", {
    id: "asha-task",
    studentId: "st-asha",
    title: "Asha's task",
    description: "Private notes",
  });
}

module.exports = { createWorld, day, PASSWORD };
