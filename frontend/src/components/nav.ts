import { Activity, BadgeCheck, CalendarDays, Clock, DoorOpen, FileText, Files, CircleHelp, LayoutDashboard, type LucideIcon, Package, Settings, Star, UserPlus, UserRound, Users, Wallet } from "lucide-react";
import type { CurrentUser } from "@/lib/auth";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who sees the link and may open the page. The server checks every request as well. */
  show: (u: CurrentUser) => boolean;
  /** Gets its own tab on phones; everything else is under More. */
  mobile?: boolean;
}

export const can = (u: CurrentUser, code: string) => u.permissions.includes(code);
const beyondOwn = (code: string) => (u: CurrentUser) => u.scope !== "own" && can(u, code);

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: LayoutDashboard, show: beyondOwn("report:view"), mobile: true },
  { href: "/profile", label: "My profile", icon: UserRound, show: () => true, mobile: true },
  { href: "/attendance", label: "Attendance", icon: Clock, show: (u) => can(u, "attendance:view"), mobile: true },
  { href: "/leave", label: "Leave", icon: CalendarDays, show: (u) => can(u, "leave:view"), mobile: true },
  { href: "/appraisal", label: "Reviews", icon: Star, show: (u) => can(u, "appraisal:view") },
  { href: "/documents", label: "Documents", icon: Files, show: () => true },
  { href: "/approvals", label: "Approvals", icon: BadgeCheck, show: (u) => u.scope !== "own" && u.permissions.some((c) => c.endsWith(":approve") && c !== "payroll:approve" && c !== "appraisal:approve") },
  { href: "/employees", label: "Employees", icon: Users, show: beyondOwn("employee:view") },
  { href: "/recruitment", label: "Hiring", icon: UserPlus, show: beyondOwn("recruitment:view") },
  { href: "/joining", label: "Joining and leaving", icon: DoorOpen, show: beyondOwn("onboarding:view") },
  { href: "/assets", label: "Assets", icon: Package, show: beyondOwn("asset:view") },
  { href: "/payroll", label: "Payroll", icon: Wallet, show: (u) => u.scope === "organisation" && can(u, "payroll:view") },
  { href: "/reports", label: "Reports", icon: FileText, show: beyondOwn("report:view") },
  { href: "/activity", label: "Activity log", icon: Activity, show: (u) => u.scope === "organisation" && can(u, "audit:view") },
  { href: "/admin", label: "Settings", icon: Settings, show: (u) => can(u, "role:admin") },
  { href: "/help", label: "Help", icon: CircleHelp, show: () => true },
];
