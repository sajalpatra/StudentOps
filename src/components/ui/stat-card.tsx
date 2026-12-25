"use client";

import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { riseItem } from "./motion";

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <m.div
      variants={riseItem}
      className="rounded-2xl border border-slate-200 bg-white p-5"
    >
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </m.div>
  );
}
