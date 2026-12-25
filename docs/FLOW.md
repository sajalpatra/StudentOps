# StudentOps development flow

We do one step at a time. A step is finished only when its "Done when" check passes.
Then we stop, review, commit, and start the next one.

## The loop for every step

```mermaid
flowchart LR
  A[Understand the problem] --> B[Read existing code]
  B --> C[Design: database, API, UI, security]
  C --> D{Database change?}
  D -- yes --> E[Explain migration and get approval]
  D -- no --> F[Write code]
  E --> F
  F --> G[Test]
  G -- fails --> F
  G -- passes --> H[Review and commit]
```

## The order

```mermaid
flowchart TD
  P1[Phase 1: Auth and roles] --> P2[Phase 2: Student dashboard]
  P2 --> P3[Phase 3: Teacher basics]
  P3 --> P4[Phase 4: Admin basics]
  P4 --> P5[Phase 5: Attendance]
  P5 --> P6[Phase 6: Assignments]
  P6 --> P7[Phase 7: Notices and placements]
  P7 --> P8[Phase 8: Production]
```

Teacher and admin start with basic screens. Their attendance, assignment and notice
features are added in phases 5 to 7, when those features are built.

## Steps

| # | Phase | Step | Done when | Database change | Status |
|---|---|---|---|---|---|
| 1 | 1 | Prisma config and clean lint | `prisma migrate status` and `npm run lint` pass | No | Done |
| 2 | 1 | Server-side role guard for pages and APIs | A wrong role gets 403, a signed-out user gets 401 | No | Done |
| 3 | 1 | Script to create admin and teacher accounts | Both can log in | No | Done |
| 4 | 1 | Limit login attempts; decide who may register | Repeated wrong passwords are blocked | Maybe | Done |
| 5 | 2 | Sample subjects, enrollments and attendance | The dashboard shows real numbers | No | Done |
| 6 | 2 | Students add and complete personal tasks | A student can change only their own tasks | No | Done |
| 7 | 2 | Student profile view and update | Only permitted fields can change | No | Done |
| 8 | 3 | Teacher dashboard: profile, subjects, students | A teacher sees only their own subjects | No | Done |
| 9 | 4 | Admin: manage students and teachers | Removing a user keeps academic records | Yes | Done |
| 10 | 4 | Admin: departments and batches | Students pick from a managed list | Yes | Done |
| 11 | 5 | Teachers mark attendance | No duplicates, and every change records who and when | Yes | Done |
| 12 | 6 | Assignments and completion tracking | Teacher creates, enrolled students see it | Yes | Done |
| 13 | 7 | Notices and placement announcements | Students see notices for their department | Yes | Done |
| 14 | 8 | Automated tests and logging | Tests run with one command | No | Done |
| 15 | 8 | Docker, README and deployment | The public site works | No | Docker tested on a laptop; not deployed |
| 16 | 6 | Students turn work in; teachers grade it or send it back | Only the student and the subject's teacher can open a submitted file | Yes | Done |
| 17 | 8 | Choose the kind of account at sign-in; teachers and placement officers register and wait for approval | A waiting account cannot sign in; no admin sign-up | Yes | Done |
| 18 | 7 | Placement workspace and drive registration | The officer sees only students who registered | Yes | Done |
| 19 | 6 | Teachers share a code; students join the course with it | A wrong, old or switched-off code does nothing | Yes | Done |
| 20 | 8 | Confirm the email at sign-up; reset a forgotten password by email | A link works once and expires | Yes | Done; real sending needs a Brevo key |
| 21 | 8 | GitHub runs every check on each push, with a real database | A broken change shows a red cross on GitHub | No | Done |
| 22 | 8 | Daily backups with a tested restore; strict security headers | A restore brings everything back; the browser reports no blocked script | No | Done |

Steps 3 to 13 were checked on 24 December 2026 in the local app, with the demo data
from `npm run db:seed`. What is left is step 15: deploy.
