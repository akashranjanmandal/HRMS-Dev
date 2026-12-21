"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BadgeCheck, Clock, FileText, FolderKanban, LayoutDashboard, ListChecks, LogOut, Users } from "lucide-react";
import { Gate } from "@/components/Gate";
import { Logo } from "@/components/Logo";
import { Notifications } from "@/components/Notifications";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import type { Overview } from "@/lib/projects";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <Gate app="Projects"><Shell>{children}</Shell></Gate>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout, hasAnyPermission } = useAuth();
  const { data } = useData<Overview>("/api/pma/overview");
  const pathname = usePathname();
  const waiting = data ? data.timesheets_waiting + data.reports_waiting : 0;
  const links = [
    ...(hasAnyPermission("project:view") ? [{ href: "/projects/dashboard", label: "Dashboard", icon: LayoutDashboard }] : []),
    { href: "/projects", label: "Projects", icon: FolderKanban, on: pathname === "/projects" || pathname.startsWith("/projects/view") },
    { href: "/projects/tasks", label: "Tasks", icon: ListChecks },
    { href: "/projects/time", label: "Time", icon: Clock },
    ...(data?.reviews ? [{ href: "/projects/approvals", label: "Approvals", icon: BadgeCheck, count: waiting }] : []),
    ...(hasAnyPermission("project:view", "project_budget:view") ? [{ href: "/projects/reports", label: "Reports", icon: FileText }] : []),
  ].map((l) => ({ count: 0, on: pathname.startsWith(l.href), ...l }));

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-0 z-30" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-line)" }}>
        <div className="max-w-[1680px] mx-auto flex items-center gap-2 lg:gap-6 h-[68px] px-4 lg:px-8">
          <Link href="/projects" className="flex"><Logo app="Projects" /></Link>
          <nav className="hidden lg:flex gap-6 self-stretch flex-1 pl-4" aria-label="Main">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={l.on ? "page" : undefined} className="flex items-center gap-2 font-semibold text-sm" style={{ color: l.on ? "var(--color-ink)" : "var(--color-ink-soft)", boxShadow: l.on ? "inset 0 -3px var(--color-primary)" : undefined }}>
                {l.label}{l.count > 0 && <span className="chip chip-info">{l.count}</span>}
              </Link>
            ))}
          </nav>
          <span className="flex-1 lg:hidden" />
          <span className="hidden xl:block text-sm truncate max-w-48">{user?.full_name ?? user?.email}</span>
          <Notifications />
          <Link href="/" className="h-11 min-w-11 px-2 flex items-center justify-center gap-2 text-sm font-semibold" aria-label="Open HRMS" title="Open HRMS"><Users size={19} /><span className="hidden sm:inline">HRMS</span></Link>
          <button onClick={() => logout()} aria-label="Sign out" title="Sign out" className="w-11 h-11 grid place-items-center flex-none"><LogOut size={19} /></button>
        </div>
      </header>
      <main className="flex-1 w-full max-w-[1680px] mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10">{children}</main>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid" aria-label="Main" style={{ gridTemplateColumns: `repeat(${links.length}, 1fr)`, background: "var(--color-surface)", borderTop: "1px solid var(--color-line)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {links.map(({ href, label, icon: Icon, on, count }) => (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className="relative flex flex-col items-center gap-1 py-2.5 text-[clamp(10px,2.8vw,14px)] font-semibold" style={{ color: on ? "var(--color-primary)" : "var(--color-ink-faint)" }}>
            <Icon size={23} /> {label}
            {count > 0 && <i className="absolute top-2 ml-7 w-2.5 h-2.5 rounded-full" style={{ background: "var(--color-primary)" }} />}
          </Link>
        ))}
      </nav>
    </div>
  );
}
