"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Notice } from "@/components/assistant-admin/ui";
import { Logo } from "@/components/brand/Logo";
import { SessionProvider, useSession } from "./session";

const NAV = [
  { href: "/staff/assistant", label: "Assistant", hint: "What visitors can ask", icon: SparkIcon },
] as const;

/**
 * Chrome for every signed-in area: sidebar on desktop, a top bar with a menu on
 * phones. Pages render inside it and never see the marketing header or footer.
 * Anonymous visitors are sent to /login and returned here afterwards.
 */
export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <Gate>{children}</Gate>
    </SessionProvider>
  );
}

function Gate({ children }: { children: ReactNode }) {
  const { state } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status === "anonymous") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [state.status, router, pathname]);

  if (state.status === "unavailable") {
    return (
      <div className="mx-auto max-w-xl px-6 py-24">
        <Notice tone="error">
          {state.message} Check the server log, and that the database and embedding provider are running (see docs/CHATBOT.md).
        </Notice>
      </div>
    );
  }
  if (state.status !== "authenticated") {
    return (
      <div className="grid min-h-dvh place-items-center text-muted" role="status">
        <span className="type-mono text-sm">{state.status === "anonymous" ? "Redirecting to sign in…" : "Loading…"}</span>
      </div>
    );
  }
  return <Frame>{children}</Frame>;
}

function Frame({ children }: { children: ReactNode }) {
  const { state, signOut } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  if (state.status !== "authenticated") return null;
  const { tenant } = state.session;

  const leave = async () => {
    await signOut();
    router.replace("/login");
  };

  const nav = (
    <nav aria-label="Staff" className="flex flex-col gap-1">
      {NAV.map(({ href, label, hint, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            onClick={() => setOpen(false)}
            className={`group flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors ${
              active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className={`h-[1.125rem] w-[1.125rem] flex-none ${active ? "text-brass" : "text-white/50 group-hover:text-white/80"}`} />
            <span className="flex flex-col leading-tight">
              <span className="font-heading text-[0.9375rem] font-semibold">{label}</span>
              <span className="text-xs text-white/50">{hint}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );

  const account = (
    <div className="border-t border-white/10 pt-4">
      <p className="truncate font-heading text-sm font-semibold text-white">{tenant.name}</p>
      <p className="type-mono mt-0.5 text-[0.6875rem] uppercase tracking-wider text-white/50">
        {tenant.plan === "paid" ? "Paid plan" : "Free plan"}
      </p>
      <div className="mt-4 flex items-center gap-2">
        <Link
          href="/"
          className="rounded-md border border-white/20 px-3 py-2 text-xs font-semibold text-white/80 transition-colors hover:border-white/40 hover:text-white"
        >
          View website
        </Link>
        <button
          type="button"
          onClick={leave}
          className="rounded-md px-3 py-2 text-xs font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="on-dark-scope flex min-h-dvh flex-1 flex-col lg:flex-row">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>

      {/* Mobile top bar */}
      <header className="on-dark sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 text-white lg:hidden">
        <Logo tone="light" showTagline={false} href="/staff/assistant" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="staff-menu"
          onClick={() => setOpen((o) => !o)}
          className="rounded-md px-3 py-2 text-sm font-semibold text-white/90 hover:bg-white/10"
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>
      {open && (
        <div id="staff-menu" className="on-dark z-20 flex flex-col gap-6 bg-navy px-4 pb-6 pt-2 text-white lg:hidden">
          {nav}
          {account}
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="on-dark hidden w-64 flex-none flex-col justify-between bg-navy px-4 py-6 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <div className="flex flex-col gap-8">
          <div className="px-3">
            <Logo tone="light" showTagline={false} href="/staff/assistant" />
          </div>
          {nav}
        </div>
        {account}
      </aside>

      <main id="main" className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}

function SparkIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6L10 2.5zM15.5 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" strokeLinejoin="round" />
    </svg>
  );
}
