// The two-panel frame shared by the sign-in and registration pages.

import Link from "next/link";
import type { ReactNode } from "react";

const FEATURES = [
  "Attendance for every subject at a glance",
  "Assignments and personal tasks with due dates",
  "College notices and placement openings",
];

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-3">
      <span
        aria-hidden="true"
        className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl font-black ${
          light ? "bg-white text-indigo-700" : "bg-indigo-600 text-white"
        }`}
      >
        S
      </span>
      <span
        className={`text-xl font-extrabold ${light ? "text-white" : "text-slate-900"}`}
      >
        StudentOps
      </span>
    </Link>
  );
}

export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8 sm:py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 lg:grid-cols-[2fr_3fr]">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-800 to-slate-950 p-10 text-white lg:flex">
          <div>
            <Brand light />
          </div>

          <div className="py-12">
            <p className="text-3xl font-extrabold leading-tight">
              Make every semester count.
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6 text-indigo-100">
              {FEATURES.map((feature) => (
                <li key={feature} className="flex gap-3">
                  <span aria-hidden="true">✓</span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-indigo-200/70">
            Learn smarter. Stay organised. Grow faster.
          </p>
        </div>

        <section className="min-w-0 p-6 sm:p-10">
          <div className="lg:hidden">
            <Brand />
          </div>

          <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 lg:mt-0">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-2 text-sm text-slate-500">{description}</p>

          <div className="mt-8">{children}</div>

          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </section>
      </div>
    </main>
  );
}
