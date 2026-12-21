/** Shapes sent by backend/app/pma. */
export interface ProjectRow { id: number; name: string; code: string; client: string | null; division: string | null; status: string; end_date: string | null; people: number; mine: boolean; progress: number; tasks: number; done: number; late: number; hours: number; budget?: number; spent?: number }
export interface Task { id: number; project_id: number; project: string; milestone_id: number | null; title: string; notes: string; assignee_id: number | null; assignee: string; start_date: string | null; due_date: string | null; status: string; percent: number; late: boolean; mine: boolean; parent_id: number | null; kind: string; priority: string; location: string; output: string; remarks: string; delay_reason: string; done_on: string | null }
export interface Risk { id: number; kind: string; title: string; level: string; action: string; closed_on: string | null }
export interface Milestone { id: number; kind: string; name: string; due_date: string; done_on: string | null; late: boolean }
export interface Project extends Omit<ProjectRow, "people" | "mine" | "budget" | "spent"> {
  summary: string; objectives: string; reporting: string; lead: string | null; head: string | null; start_date: string | null;
  team: { id: number; name: string; job: string | null; role: string; share: number }[];
  milestones: Milestone[]; risks: Risk[]; task_list: Task[];
  can: { add_task: boolean; plan: boolean; oversee: boolean; money: boolean; money_edit: boolean; history: boolean };
}
export interface Overview { tasks: Task[]; milestones: (Milestone & { project_id: number; project: string })[]; timesheets_waiting: number; reports_waiting: number; reviews: boolean }
export interface Entry { id: number; day: string; project_id: number; project: string; task_id: number | null; task: string | null; hours: number; note: string }
export interface WorkDay { day: string; state: string; hours: number | null }
export interface Report {
  id: number; project: string; kind: "progress" | "financial"; title: string; status: string; author: string; decided_by: string; remark: string; sections: { title: string; text: string }[];
  figures: { progress?: number; hours?: number; people?: number; finished?: number; late?: number; budget?: number; month?: number; spent?: number; left?: number; lines?: { name: string; budget: number; month: number; spent: number; left: number }[] };
  can: { edit: boolean; decide: boolean };
}

/** A date as the server writes it, in this device's time zone. */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (day: string, n: number) => { const d = new Date(day + "T00:00"); d.setDate(d.getDate() + n); return iso(d); };
export const mondayOf = (day: string) => addDays(day, -((new Date(day + "T00:00").getDay() + 6) % 7));
export const weekday = (day: string) => new Date(day + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const hours = (n: number) => `${Math.round(n * 100) / 100} h`;
export const KINDS: [string, string][] = [["general", "General"], ["field", "Field activity"], ["meeting", "Meeting or event"], ["training", "Training or workshop"], ["community", "Community engagement"], ["research", "Research and conservation"]];
export const STATUSES = ["todo", "doing", "blocked", "done"];
