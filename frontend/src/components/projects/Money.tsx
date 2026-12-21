"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { iso } from "@/lib/projects";
import { Confirm, day, Dialog, Figures, Load, RecordForm, rupees, Section, Table } from "@/components/ui";
import { Bar } from "./Bar";

interface Line { id: number; name: string; amount: number; spent: number }
interface Expense { id: number; line_id: number; line: string; day: string; amount: number; note: string }
interface MoneyData { lines: Line[]; expenses: Expense[]; staff_cost: { year: number; month: number; people: number; amount: number }[] | null }

export function Money({ id, edit }: { id: number; edit: boolean }) {
  const money = useData<MoneyData>(`/api/pma/projects/${id}/money`);
  const [line, setLine] = useState<Partial<Line> | null>(null);
  const [expense, setExpense] = useState<Partial<Expense> | null>(null);
  const [remove, setRemove] = useState<{ path: string; name: string } | null>(null);
  const DeleteButton = ({ path, name }: { path: string; name: string }) => <button type="button" className="btn btn-ghost" onClick={() => { setLine(null); setExpense(null); setRemove({ path, name }); }}>Delete</button>;
  return (
    <Load from={money}>
      {({ lines, expenses, staff_cost }) => {
        const budget = lines.reduce((s, x) => s + x.amount, 0), spent = lines.reduce((s, x) => s + x.spent, 0);
        return (
          <div className="grid gap-10">
            <Figures items={[["Budget", rupees(budget)], ["Spent", rupees(spent)], ["Left", rupees(budget - spent)], ...(staff_cost ? [["Salary cost", rupees(staff_cost.reduce((s, x) => s + x.amount, 0))] as [string, string]] : [])]} />
            <Section title="Budget" actions={edit && <button className="btn btn-ghost" onClick={() => setLine({})}>Add line</button>}>
              <Table rows={lines} empty="No budget yet." onOpen={edit ? setLine : undefined} columns={[
                { head: "Line", cell: (x) => x.name }, { head: "Budget", end: true, cell: (x) => rupees(x.amount) }, { head: "Spent", end: true, cell: (x) => rupees(x.spent) }, { head: "Left", end: true, cell: (x) => rupees(x.amount - x.spent) },
                { head: "Used", cell: (x) => <Bar label={x.name} value={x.amount ? Math.round((x.spent / x.amount) * 100) : 0} bad={x.spent > x.amount} /> },
              ]} />
            </Section>
            <Section title="Spending" actions={edit && lines.length > 0 && <button className="btn btn-ghost" onClick={() => setExpense({ day: iso(new Date()) })}>Add spending</button>}>
              <Table rows={expenses} empty="Nothing spent yet." onOpen={edit ? setExpense : undefined} columns={[
                { head: "Date", cell: (x) => day(x.day) }, { head: "Line", cell: (x) => x.line }, { head: "Details", cell: (x) => x.note }, { head: "Amount", end: true, cell: (x) => rupees(x.amount) },
              ]} />
            </Section>
            {staff_cost && staff_cost.length > 0 && (
              <Section title="Salary cost">
                <Table rows={[...staff_cost].reverse().map((x) => ({ ...x, id: x.year * 100 + x.month }))} empty="" columns={[
                  { head: "Month", cell: (x) => new Date(x.year, x.month - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) }, { head: "People", end: true, cell: (x) => x.people }, { head: "Amount", end: true, cell: (x) => rupees(x.amount) },
                ]} />
              </Section>
            )}
            {line && (
              <Dialog title={line.id ? "Change line" : "Add line"} onClose={() => setLine(null)}>
                <RecordForm submit="Save" initial={line} onDone={() => setLine(null)} fields={[{ name: "name", label: "Line", required: true }, { name: "amount", label: "Amount", type: "number", min: 0, required: true }]}
                  save={(v) => (line.id ? api.put(`/api/pma/lines/${line.id}`, v) : api.post(`/api/pma/projects/${id}/lines`, v))} />
                {line.id && <div className="pt-4"><DeleteButton path={`/api/pma/lines/${line.id}`} name={line.name!} /></div>}
              </Dialog>
            )}
            {expense && (
              <Dialog title={expense.id ? "Change spending" : "Add spending"} onClose={() => setExpense(null)}>
                <RecordForm submit="Save" initial={expense} onDone={() => setExpense(null)}
                  fields={[{ name: "line_id", label: "Line", type: "select", required: true, options: lines.map((x) => [String(x.id), x.name]) }, { name: "day", label: "Date", type: "date", required: true }, { name: "amount", label: "Amount", type: "number", min: 0.01, required: true }, { name: "note", label: "Details" }]}
                  save={(v) => { const body = { ...v, line_id: Number(v.line_id) }; return expense.id ? api.put(`/api/pma/expenses/${expense.id}`, body) : api.post(`/api/pma/projects/${id}/expenses`, body); }} />
                {expense.id && <div className="pt-4"><DeleteButton path={`/api/pma/expenses/${expense.id}`} name={`${rupees(expense.amount!)} on ${day(expense.day)}`} /></div>}
              </Dialog>
            )}
            {remove && <Confirm title="Delete this?" text={remove.name} yes="Delete" work={() => api.del(remove.path)} onClose={() => setRemove(null)} />}
          </div>
        );
      }}
    </Load>
  );
}
