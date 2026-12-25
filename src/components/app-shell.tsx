"use client";

// Sidebar on desktop, drawer on phones. This is only the frame: every page
// still checks the role itself on the server.

import * as m from "motion/react-m";
import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import LiveUpdates from "@/components/live-updates";
import LogoutButton from "@/components/logout-button";
import ThemeToggle from "@/components/theme-toggle";
import { NAVIGATION } from "@/components/nav-config";
import { useDialog } from "@/components/ui/modal";
import type { Role } from "@/lib/guards";

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700"
    >
      {initials(name)}
    </span>
  );
}

function SidebarContent({
  role,
  userName,
  onNavigate,
}: {
  role: Role;
  userName: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { title, items } = NAVIGATION[role];
  const home = items[0].href;
  // The sidebar and the phone menu each need their own sliding highlight.
  const highlightId = useId();

  return (
    <div className="flex min-h-full flex-col px-5 py-7">
      <Link
        href={home}
        onClick={onNavigate}
        className="flex items-center gap-3 px-2"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-xl font-semibold text-white">
          S
        </span>
        <span>
          <span className="block text-lg font-semibold tracking-tight text-slate-900">
            StudentOps
          </span>
          <span className="block text-xs text-slate-500">
            {title}
          </span>
        </span>
      </Link>

      <nav aria-label="Main" className="mt-8 space-y-1">
        {items.map((item) => {
          // The home page is a prefix of every page, so it must match exactly.
          const active =
            pathname === item.href ||
            (item.href !== home && pathname.startsWith(`${item.href}/`));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                active
                  ? "text-brand-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {active && (
                <m.span
                  layoutId={highlightId}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl bg-brand-50"
                />
              )}
              <span className="relative">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-slate-200 pt-4">
        <div className="flex items-center gap-3 px-2">
          <Avatar name={userName} />
          <p className="min-w-0 truncate text-sm font-semibold text-slate-800">
            {userName}
          </p>
        </div>
        <div className="mt-2">
          <ThemeToggle className="w-full text-left" />
          <LogoutButton />
        </div>
      </div>
    </div>
  );
}

export default function AppShell({
  role,
  userName,
  children,
}: {
  role: Role;
  userName: string;
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const dialogProps = useDialog(menuOpen, closeMenu);

  // Pages fade in when you move between them, not on the first load.
  const pathname = usePathname();
  const [firstPath] = useState(pathname);
  const [hasMoved, setHasMoved] = useState(false);
  if (!hasMoved && pathname !== firstPath) setHasMoved(true);

  // An open drawer would keep blocking the page after rotating to a wide screen.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const onChange = () => {
      if (desktop.matches) setMenuOpen(false);
    };

    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 md:flex">
      <a
        href="#main-content"
        className="sr-only z-30 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-brand-700 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      <LiveUpdates />

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white md:block">
        <SidebarContent role={role} userName={userName} />
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-lg text-slate-700"
          >
            ☰
          </button>
          <p className="text-base font-semibold text-slate-900">StudentOps</p>
        </div>
        <Avatar name={userName} />
      </header>

      {menuOpen && (
        <m.dialog
          {...dialogProps}
          initial={{ x: "-100%" }}
          animate={{ x: 0 }}
          aria-label="Menu"
          className="m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto bg-white p-0 text-slate-800 shadow-xl backdrop:bg-slate-950/60"
        >
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close menu"
            className="absolute right-2 top-2 rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100"
          >
            ×
          </button>
          <SidebarContent
            role={role}
            userName={userName}
            onNavigate={closeMenu}
          />
        </m.dialog>
      )}

      <main id="main-content" className="min-w-0 flex-1">
        <m.div
          key={pathname}
          initial={hasMoved ? { opacity: 0, y: 8 } : false}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-8 lg:px-10 lg:py-9"
        >
          {children}
        </m.div>
      </main>
    </div>
  );
}
