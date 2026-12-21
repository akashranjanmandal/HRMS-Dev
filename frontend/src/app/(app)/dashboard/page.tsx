"use client";

import Link from "next/link";
import { Figures, Load, Page, plural, readable, rupees, Section } from "@/components/ui";
import { Announcements } from "@/components/Announcements";
import { can } from "@/components/nav";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";

interface Summary {
  active_employees: number;
  pending_leave_applications: number;
  assets_issued: number;
  contracts_expiring_30_days: number;
  checked_in_today: number;
  open_vacancies?: number;
  open_reviews?: number;
  payroll?: { month: number; year: number; status: string; net: number };
  attendance_by_division: { division: string; present: number; field_duty: number; on_leave: number; total_active: number }[];
}
interface Request { id: number; requested_by_name: string | null; summary: string }
interface Contract { employee_code: string; employee_name: string; division: string; contract_end_date: string }

const PARTS = [["present", "At work", "var(--color-primary)"], ["field_duty", "Waiting for approval", "var(--color-accent)"], ["on_leave", "On leave", "var(--color-ink-faint)"]] as const;

export default function TodayPage() {
  const { user } = useAuth();
  const approver = user!.permissions.some((c) => c.endsWith(":approve"));
  const summary = useData<Summary>("/api/reports/dashboard");
  const waiting = useData<Request[]>(approver ? "/api/approvals" : null);
  const contracts = useData<Contract[]>("/api/reports/contracts-expiring/preview?days=30");

  return (
    <Page title={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} note={user!.scope === "division" ? "Your division" : undefined}>
      <Announcements post />
      <Load from={summary} rows={6}>
        {(d) => (
          <div className="grid gap-10">
            <Figures items={[["Checked in", `${d.checked_in_today} of ${d.active_employees}`], ["Leave requests waiting", d.pending_leave_applications], ["Assets with staff", d.assets_issued], ["Contracts ending within 30 days", d.contracts_expiring_30_days],
              ...(d.open_vacancies !== undefined ? [["Open vacancies", d.open_vacancies] as [string, number]] : []), ...(d.open_reviews !== undefined ? [["Reviews to finish", d.open_reviews] as [string, number]] : []),
              ...(d.payroll ? [[`Payroll, ${new Date(d.payroll.year, d.payroll.month - 1).toLocaleDateString("en-IN", { month: "long" })}`, rupees(d.payroll.net)] as [string, string]] : [])]} />
            <Section title="Who is in" actions={<Legend />}>
              <ul>
                {d.attendance_by_division.filter((r) => r.total_active).map((r) => (
                  <li key={r.division} className="grid grid-cols-[1fr_auto] sm:grid-cols-[14rem_1fr_7rem] items-center gap-x-6 gap-y-2 py-4" style={{ borderBottom: "1px solid var(--color-line)" }}>
                    <span className="font-medium">{r.division}</span>
                    <span className="flex h-3 max-sm:order-3 max-sm:col-span-2" style={{ background: "var(--color-surface-2)" }}>
                      {PARTS.map(([key, label, colour]) => <i key={key} title={`${label}: ${r[key]}`} className="h-full" style={{ width: `${(r[key] / r.total_active) * 100}%`, background: colour, transition: "width .5s" }} />)}
                    </span>
                    <span className="text-right tabular-nums">{r.present + r.field_duty} of {r.total_active}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        )}
      </Load>
      <div className="grid xl:grid-cols-2 gap-10">
        {approver && (
          <Section title="Waiting for your decision" actions={can(user!, "leave:approve") && <Link href="/approvals" className="font-semibold underline" style={{ color: "var(--color-primary)" }}>Open all</Link>}>
            <Load from={waiting} rows={4}>
              {(rows) => rows.length ? rows.slice(0, 6).map((r) => (
                <Link key={r.id} href="/approvals" className="block py-3.5 hover:underline" style={{ borderBottom: "1px solid var(--color-line)" }}>
                  <b className="font-semibold">{r.requested_by_name ?? "HR"}</b><span className="block text-sm" style={{ color: "var(--color-ink-soft)" }}>{readable(r.summary)}</span>
                </Link>
              )) : <p className="py-6">Nothing is waiting for you.</p>}
            </Load>
          </Section>
        )}
        <Section title="Contracts ending soon">
          <Load from={contracts} rows={4}>
            {(rows) => rows.length ? rows.slice(0, 6).map((c) => {
              const left = Math.round((Date.parse(c.contract_end_date) - Date.now()) / 864e5) + 1;
              return (
                <div key={c.employee_code} className="flex justify-between gap-4 py-3.5" style={{ borderBottom: "1px solid var(--color-line)" }}>
                  <span><b className="font-semibold">{c.employee_name}</b><span className="block text-sm" style={{ color: "var(--color-ink-soft)" }}>{c.division}</span></span>
                  <span className="whitespace-nowrap">{left <= 0 ? "Ended" : plural(left, "day") + " left"}</span>
                </div>
              );
            }) : <p className="py-6">No contracts end in the next 30 days.</p>}
          </Load>
        </Section>
      </div>
    </Page>
  );
}

function Legend() {
  return <>{PARTS.map(([key, label, colour]) => <span key={key} className="inline-flex items-center gap-2 text-sm"><i className="w-3 h-3" style={{ background: colour }} />{label}</span>)}</>;
}
