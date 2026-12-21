"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { OrgChart } from "@/components/OrgChart";
import { can } from "@/components/nav";
import { Employee, employeeFields, numbers, Person } from "@/components/Person";
import { Dialog, Load, Page, Pick, plural, RecordForm, SearchBox, Status, Table, Tabs, words } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";

export default function EmployeesPage() {
  return <Suspense><Employees /></Suspense>;
}

function Employees() {
  const { user } = useAuth();
  const router = useRouter();
  const id = Number(useSearchParams().get("id"));
  const list = useData<Employee[]>("/api/employees");
  const mayAdd = can(user!, "employee:create");
  const divisions = useData<{ id: number; name: string }[]>(can(user!, "organisation:view") ? "/api/divisions" : null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [division, setDivision] = useState("");
  const [view, setView] = useState<"list" | "chart">("list");
  const [adding, setAdding] = useState(false);

  if (id) return <div key={id} className="page-in grid gap-6"><button className="inline-flex items-center gap-2 font-semibold justify-self-start" onClick={() => router.push("/employees")}><ArrowLeft size={18} /> All employees</button><Person id={id} /></div>;

  const names = [...new Set(list.data?.map((e) => e.division_name))].sort();
  const rows = list.data?.filter((e) => (!status || e.status === status) && (!division || e.division_name === division) && `${e.full_name} ${e.employee_code} ${e.designation}`.toLowerCase().includes(q.toLowerCase())) ?? [];
  return (
    <Page title="Employees" note={list.data && plural(list.data.length, "person", "people")} actions={mayAdd && divisions.data && <button className="btn btn-primary" onClick={() => setAdding(true)}>Add employee</button>}>
      <Tabs label="View" value={view} onChange={setView} options={[["list", "List"], ["chart", "Organisation chart"]]} />
      {view === "chart" ? <OrgChart /> : <div className="grid gap-2">
        <div className="flex flex-wrap gap-3">
          <SearchBox label="Name, code or job" value={q} onChange={setQ} />
          {names.length > 1 && <Pick label="Division" value={division} onChange={setDivision} options={[["", "All divisions"], ...names.map((n) => [n, n] as [string, string])]} />}
          <Pick label="Status" value={status} onChange={setStatus} options={[["", "Any status"], ...["active", "on_notice", "separated"].map((s) => [s, words(s)] as [string, string])]} />
        </div>
        <Load from={list} rows={8}>
          {() => <Table rows={rows} empty="No one matches. Try a different name or filter." onOpen={(e) => router.push(`/employees?id=${e.id}`)} columns={[
            { head: "Name", cell: (e) => e.full_name }, { head: "Job", cell: (e) => e.designation || "Not added" }, { head: "Division", cell: (e) => e.division_name },
            { head: "Employment", cell: (e) => words(e.employment_category) }, { head: "Code", cell: (e) => e.employee_code }, { head: "Status", cell: (e) => <Status value={e.status} /> },
          ]} />}
        </Load>
      </div>}
      {adding && <Dialog wide title="Add employee" onClose={() => setAdding(false)}><RecordForm submit="Add employee" onDone={() => setAdding(false)} initial={{ employment_category: "regular" }} fields={employeeFields(divisions.data!, list.data ?? [], true)} save={(v) => api.post("/api/employees", numbers(v, "division_id", "reporting_officer_id"))} /></Dialog>}
    </Page>
  );
}
