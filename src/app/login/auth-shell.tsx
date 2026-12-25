// The two-panel frame shared by the sign-in and registration pages.

import Link from "next/link";
import type { ReactNode } from "react";
import ThemeToggle from "@/components/theme-toggle";
import { Rise } from "@/components/ui/motion";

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
        className={`flex h-11 w-11 items-center justify-center rounded-xl text-xl font-semibold ${
          light ? "bg-white text-brand-700" : "bg-brand-600 text-white"
        }`}
      >
        S
      </span>
      <span
        className={`text-xl font-semibold ${light ? "text-white" : "text-slate-900"}`}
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
      <Rise className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[2fr_3fr]">
        <div className="hidden flex-col justify-between bg-brand-900 p-10 text-white lg:flex">
          <div>
            <Brand light />
          </div>

          <div className="py-12">
            <p className="text-3xl font-semibold leading-tight">
              College academics in one place.
            </p>
            <ul className="mt-6 space-y-3 text-sm leading-6 text-white/80">
              {FEATURES.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-white/60">
            For students, teachers, the placement cell and admins.
          </p>
        </div>

        <section className="min-w-0 p-6 sm:p-10">
          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <div className="lg:hidden">
              <Brand />
            </div>
            <ThemeToggle />
          </div>

          <p className="mt-8 text-sm font-semibold text-brand-600 lg:mt-0">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-2 text-sm text-slate-500">{description}</p>

          <div className="mt-8">{children}</div>

          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </section>
      </Rise>
    </main>
  );
}
