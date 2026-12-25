"use client";

// All animation goes through here, so it stays subtle and consistent. Motion
// switches movement off for people who ask their system to reduce it.

import { domMax, LazyMotion, MotionConfig, stagger } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    // "strict" keeps the small bundle: only the m.* components may be used.
    <LazyMotion features={domMax} strict>
      <MotionConfig
        reducedMotion="user"
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

const group = { show: { transition: { delayChildren: stagger(0.06) } } };

/** For a child of <Stagger>. It does nothing anywhere else. */
export const riseItem = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

/** A container whose items appear one after another. */
export function Stagger({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <m.div
      className={className}
      variants={group}
      initial="hidden"
      animate="show"
    >
      {children}
    </m.div>
  );
}

/**
 * Slides up into place. It never hides the content, so a server-rendered form
 * is readable before JavaScript has loaded.
 */
export function Rise({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <m.div className={className} initial={{ y: 12 }} animate={{ y: 0 }}>
      {children}
    </m.div>
  );
}

/** The filled part of a progress bar, growing from the left. */
export function ProgressFill({
  className,
  percent,
}: {
  className: string;
  percent: number;
}) {
  return (
    <m.div
      className={className}
      style={{ width: `${percent}%`, originX: 0 }}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    />
  );
}
