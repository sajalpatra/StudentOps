# StudentOps

A college workspace for students, teachers and admins: attendance, assignments,
notices and placements in one web app.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, Prisma 7, PostgreSQL,
Zod and a signed login cookie.

## Features by role

| Role | What they can do |
|---|---|
| **Student** | Create an account; join a course with the code from its teacher; see attendance overall, by subject and class by class, with how many classes are needed to reach 75%; turn in assignments as text or a file, and see the grade and feedback; keep personal tasks; read notices; see placements for their department and track their own progress on each; register for placement drives and see the outcome; switch email alerts on or off; use light or dark mode; change their name and password |
| **Teacher** | See their own subjects and enrolled students; share a code that lets students join, and change it or turn it off; take and correct attendance, with a history of every change; set assignments, download submitted work, grade it or send it back; post notices to their department; change their password |
| **Admin** | See college statistics; edit, deactivate and reset the password of students; add and manage teachers; manage subjects and enrollments, departments and batches, notices and placements; preview and send email alerts; approve teacher and placement officer accounts; change their password |
| **Placement officer** | Post and edit placement drives; see the students who registered and mark them shortlisted, selected or not selected; change their password |

## Setup on Windows

You need [Node.js](https://nodejs.org) 22.12 or newer and
[PostgreSQL](https://www.postgresql.org/download/windows/). Create an empty database
called `studentops` (pgAdmin, which comes with PostgreSQL, can do this).

Run these in PowerShell, inside the project folder.

1. Install the packages.

   ```powershell
   npm install
   ```

2. Create your settings file. Skip the copy if you already have a `.env`, because it
   would be overwritten.

   ```powershell
   Copy-Item .env.example .env
   ```

   Fill in `.env`. Never commit it.

   | Variable | What it is |
   |---|---|
   | `DATABASE_URL` | `postgresql://USER:PASSWORD@localhost:5432/studentops` |
   | `AUTH_SECRET` | A random text of at least 32 characters that signs the login cookie |
   | `SEED_PASSWORD` | Demo data only: the password of every demo account (8 characters or more) |

   To make a secret:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

3. Create the tables and the Prisma client.

   ```powershell
   npx prisma migrate deploy
   npx prisma generate
   ```

   The migrations also add a starting list of departments and the `2023-2027` batch.

4. Create the first accounts: either [demo data](#demo-data), or one real admin. For a
   real admin, set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and optionally `ADMIN_NAME` in
   `.env`, run the command below, then empty those values again.

   ```powershell
   npm run create-admin
   ```

5. Start the app and open <http://localhost:3000>.

   ```powershell
   npm run dev
   ```

## Demo data

```powershell
npm run db:seed
```

It only runs against a database on `localhost`, and only adds what is missing. It
creates:

- `admin@example.test`
- `teacher.anita@example.test` and `teacher.rahul@example.test`
- six students, for example `student.aarav@example.test`
- four subjects with four weeks of attendance, plus tasks, assignments, notices and
  placements

Every demo account uses your `SEED_PASSWORD`. The script prints all the emails.

## First use

1. Sign in as the admin.
2. Under **Academics**, check the departments and batches.
3. Add **Teachers**, or let them register at `/register` and approve them under
   **Approvals**. Then add **Subjects** and give each one a teacher.
4. Students create their own accounts at `/register` and confirm their email.
5. The teacher creates a join code on their overview page and shares it with the class.
   Students choose **Join a course** and type it. The admin can also enroll students,
   or remove one, by opening a subject.
6. The teacher can now take attendance and set assignments.
7. A placement officer registers at `/register`; approve them under **Approvals**.
   Students then register for the drives the officer posts.

Admin accounts cannot be registered: create them with `npm run create-admin`.

Anyone can choose a new password with **Forgot password?** on the sign-in page, and an
admin can reset the password of a student or teacher from their list. Changing or
resetting a password signs that user out everywhere else.

## Emails

Confirming an address, resetting a password and the daily alerts all use
[Brevo](https://www.brevo.com): set `BREVO_API_KEY` and `EMAIL_FROM`, and on a real
server also `APP_URL`.

- On your own computer without a key, the link is printed in the terminal that runs
  `npm run dev`. The same goes for the `example.test` demo addresses.
- A real server without these settings cannot check addresses: students are signed in
  straight after registering, and a forgotten password goes through the college office.

## Email alerts

Students are warned about attendance below 75% and about assignments and placements
due within 3 days, at most once a day. Admins see a preview under **Email alerts**.

To send real email, create a free account at [brevo.com](https://www.brevo.com),
verify a sender address, make an API key, and set `BREVO_API_KEY` and `EMAIL_FROM`
in `.env`. Addresses ending in `.test`, such as the demo accounts, are never emailed.

To send every day without clicking, set `CRON_SECRET` and have a scheduler call
`POST /api/cron/alerts` with the header `Authorization: Bearer <CRON_SECRET>`.

## Sign in with Google

In [Google Cloud console](https://console.cloud.google.com) create a **Web application**
OAuth client with the redirect address `http://localhost:3000/api/auth/google/callback`
(use your own port or domain), and set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
in `.env`. On a real server also set `APP_URL`.

The first time, the person enters their StudentOps password once to connect Google.
The Google email must be the same as the StudentOps email. A matching email alone is
not trusted, because registration does not verify addresses.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Automated tests (no database needed) |
| `npm run test:db` | Tests on a real PostgreSQL; see below |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check |
| `npm run build` | Production build |
| `npm start` | Runs that build. Next.js warns that the build is "standalone"; that output is for Docker |
| `npm run db:seed` | Demo data |
| `npm run create-admin` | Creates one admin account |
| `node scripts/test-db.cjs` | Checks that the database can be reached |

The build copies your `.env` into `.next/standalone`, so do not copy that folder to
another computer.

GitHub runs all of these on every push (`.github/workflows/checks.yml`).

`npm run test:db` **empties its database**. It ignores `.env`, and refuses any database
whose name does not end in `_test`. To run it, with Docker Desktop open:

```powershell
docker run -d --rm --name studentops-db-test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=studentops_test -p 127.0.0.1:5433:5432 postgres:17-alpine
$env:DATABASE_URL = $env:TEST_DATABASE_URL = "postgresql://postgres:test@localhost:5433/studentops_test"
npx prisma migrate deploy
npm run test:db
docker stop studentops-db-test
```

Close that PowerShell window afterwards, so that nothing else uses the test database.

## Run with Docker

This starts PostgreSQL, applies the migrations and starts the app. In `.env`, set
`AUTH_SECRET` and `POSTGRES_PASSWORD` (letters and digits).

```powershell
docker compose up --build
```

To create the first admin, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then in a
second window:

```powershell
docker compose run --rm migrate npm run create-admin
```

- Open <http://localhost:3000> in Chrome, Edge or Firefox. The login cookie is marked
  `Secure` in production, so on any other address it needs HTTPS.
- The app listens on this computer only. To put it online, add an HTTPS reverse proxy
  that keeps the `Host` header and sets `x-forwarded-for`.
- `GET /api/health` answers 200 while the app can reach the database, and 503 if not.
  Docker checks it every 30 seconds; an uptime monitor can use it too.
- The data stays in the `db-data` volume. PostgreSQL reads `POSTGRES_PASSWORD` only
  when that volume is first created.
- The demo data script does not run here, by design.

## Backups

With Docker, the `backup` service saves the whole database, uploaded files included, into
`backups/` once a day and keeps 14 days (`KEEP_DAYS` in `.env`). Each file is read back
in full before it counts. `docker compose ps` shows the service as *unhealthy* if the
newest backup is more than 26 hours old.

**Copy `backups/` to another place every day.** On the same computer, a broken disk takes
the backups with it. The files hold students' personal data, so keep them private.

A backup right now:

```powershell
docker compose exec backup sh /scripts/backup.sh once
```

To put one back, stop the app first. This **replaces everything** in the database; the
current data is saved as a new backup before that, and if anything fails, nothing changes.
Leave out the file name to see the list.

```powershell
docker compose stop app
docker compose run --rm backup sh /scripts/restore.sh studentops-20270101-203000.dump --replace-everything
docker compose up -d
```

Practise this once before real students use the app. A hosted database such as Neon makes
its own backups; this service is for the database in Docker.

## Architecture

```mermaid
flowchart LR
  B[Browser] --> P[Page: requirePageRole]
  P --> C[Client component]
  C --> R[API route: origin check]
  R --> A[authorize]
  A --> V[Zod validation]
  V --> O[Ownership in the query]
  O --> D[(PostgreSQL via Prisma)]
```

| Folder | Contents |
|---|---|
| `src/app/student`, `teacher`, `admin` | Pages of each role |
| `src/app/api` | Route handlers, grouped by role |
| `src/components` | Screens and shared UI pieces |
| `src/lib` | Sign-in, guards, attendance maths, dates, rate limits, visibility rules |
| `prisma` | Database schema and migrations |
| `scripts` | Seed, first admin, connection check |
| `tests` | `node:test` tests with an in-memory stand-in for Prisma |

A few rules the code relies on:

- Only `PRESENT` counts towards attendance. `LATE` does not.
- A class is unique by subject, date and period. Each save raises its version, and a
  save made from an older version is rejected instead of overwriting newer marks.
- Calendar days are stored as midnight UTC. "Today" means today in India.

[docs/CONVENTIONS.md](docs/CONVENTIONS.md) explains how to add a page or an API, and
[docs/FLOW.md](docs/FLOW.md) records the development steps.

## Security decisions

- Every private page and API route checks the signed-in user on the server.
- To decide who owns what, the role and the student or teacher id come from the
  database, never from the browser. Another person's record is simply "not found".
- The session is a 7-day signed token in an `HttpOnly`, `SameSite=Lax` cookie. It
  stops working when the password changes or the account is deactivated.
- Passwords are hashed with bcrypt and never returned. Longer than 72 bytes is refused,
  because bcrypt would silently cut them.
- Writes from another website are refused by checking the `Origin` header.
- Sign-in allows 5 tries per email and 30 per IP address in 15 minutes.
- A join code is random, works for one subject and can be replaced or turned off. A
  student gets 10 wrong tries in 15 minutes.
- Students can use their account at once. Teachers and placement officers who register
  wait for an admin, and nobody can register as an admin.
- Users are deactivated, not deleted. A subject with attendance or assignments, or a
  placement drive with registered students, cannot be deleted.
- Links sent by email work once, for 24 hours (confirming) or 1 hour (new password). The
  database keeps only a hash of them, and asking for one never shows who has an account.
- Pages send a strict Content Security Policy (`src/lib/security-headers.ts`): only the
  app's own scripts run, and nothing loads from other sites. A new outside service, such
  as analytics, has to be allowed there.
- Request bodies are limited while they are read (256 KB, or 5 MB for a file), so a
  huge request cannot fill the server's memory.
- Unexpected errors are logged on the server; the browser gets a general message.

## Known limitations

**Accounts**

- Anyone can register as a student, or ask for a teacher or placement account. The
  email address is confirmed, but roll numbers and employee IDs are not: approve a
  request only when you know who sent it, and check the names in a class.
- A temporary password does not have to be changed at the next sign-in.
- An admin's password can only be reset by email. Create a second admin as a backup.
- Signing out removes the cookie from that browser, but a token copied earlier stays
  valid until it expires or the password changes.

**Rate limits**

- They are kept in memory: they reset on restart and are not shared between servers.
- IP limits trust `x-forwarded-for`, which a visitor can fake without a proxy.
- Someone who knows an email address can block its sign-in for 15 minutes.

**Email alerts**

- Nothing is sent on a schedule until a scheduler is set up.
- Sending is one email after another, which suits a small college only.

**Live updates**

- Open screens refresh by themselves when something they show is saved (the list is in
  `src/lib/live-topics.ts`). This works with a
  single server; running several copies would need a shared channel.
- Changes made straight in the database appear after a page refresh.

**Submitted files**

- Files (up to 5 MB each) are stored in the database, which grows with every upload.
- They are not scanned for viruses. They are only ever downloaded, never opened by the site.

**Testing**

- `npm test` uses a stand-in for the database. SQL, row locks and simultaneous requests
  are checked by `npm run test:db`.
- Nothing clicks through the screens automatically.
- There are no browser tests.
- The Docker files have not been run yet.

**Other**

- A teacher's history lists the last 30 classes (older ones can still be opened by date
  and period), and notice lists show the newest 100.
- There is no Content-Security-Policy header and no health-check endpoint.
