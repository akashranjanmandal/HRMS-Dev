"use client";

import { can } from "@/components/nav";
import { Page } from "@/components/ui";
import { useAuth, type CurrentUser } from "@/lib/auth";

const team = (u: CurrentUser) => u.scope !== "own";
const all = (u: CurrentUser) => u.scope === "organisation";
/** Each person sees only the guides for what they can do. */
const GUIDES: [title: string, show: (u: CurrentUser) => boolean, steps: string[]][] = [
  ["Check in and out", (u) => can(u, "attendance:create"), ["Open Attendance and press Check in.", "Allow the camera and your location, then take the selfie.", "If you are away from every site, type the reason. Your supervisor approves it.", "Press Check out when you finish."]],
  ["Work without a network", (u) => can(u, "attendance:create"), ["Open Field app once with a network, sign in and choose a PIN.", "Add it to your home screen from the browser menu.", "Check in, check out and write site reports as usual. They wait on the phone.", "They are sent when the network is back. All sent means nothing is waiting."]],
  ["Correct a day you missed", (u) => can(u, "attendance:create"), ["Open Attendance and press Correct a day.", "Choose the day and say what happened.", "The day is corrected once it is approved."]],
  ["Record travel", (u) => can(u, "attendance:create"), ["Open Attendance and press Add travel.", "Fill in the place, dates and purpose.", "When approved, those working days count as present."]],
  ["Apply for leave", (u) => can(u, "leave:create"), ["Open Leave and press Apply for leave.", "Choose the type and dates. Weekly days off and holidays are not counted.", "You can cancel while it is waiting."]],
  ["Documents and policies", () => true, ["Open Documents and press Add document.", "To replace a file, open the document and press Add new version. The old one is kept.", "Policies are listed at the top. Open one, then press Accept."]],
  ["Your payslips", (u) => !!u.employee_id, ["Open My profile, then Pay.", "Press PDF next to the month."]],
  ["Your review", (u) => can(u, "appraisal:view"), ["Open Reviews and choose the round.", "Rate each measure, write your notes and send it to your supervisor."]],
  ["Approve requests", (u) => team(u) && u.permissions.some((c) => c.endsWith(":approve")), ["Open Approvals and choose a request.", "Approve it, reject it, or send it back with a note.", "You can't decide your own request."]],
  ["Add and change employees", (u) => team(u) && can(u, "employee:edit"), ["Open Employees and press Add employee, or open a person and press Edit details.", "Changes to job, division, manager and contract are kept under Work history.", "To add someone to a project, use Work history.", "When someone leaves, press Change status. Their exit checklist appears under Joining and leaving."]],
  ["Hire someone", (u) => team(u) && can(u, "recruitment:edit"), ["Open Hiring, add a vacancy and send it for approval.", "Once approved it shows on the public job page.", "Open a candidate to read the resume and set an interview.", "After the interview, add the result and press Hire."]],
  ["Bring in a new joiner", (u) => team(u) && can(u, "onboarding:edit"), ["Open Joining and leaving and choose the person.", "Press Create joining form link and send it to them.", "Check their documents under Employees, then Documents.", "Tick each task as it is finished."]],
  ["Run payroll", (u) => all(u) && can(u, "payroll:create"), ["Open Payroll and press Run payroll for the month.", "Check the unpaid days. If attendance or a salary was wrong, correct it and press Recalculate.", "Press Make final. After that nothing can change.", "Download the bank file and the file for accounting."]],
  ["Give out equipment", (u) => team(u) && can(u, "asset:edit"), ["Open Assets and choose the item.", "Press Give to someone and set the return date if there is one.", "Return, repair, sale and past holders are on the same screen."]],
  ["Reports", (u) => team(u) && can(u, "report:view"), ["Open Reports and choose one.", "Set the month or dates, then download it as Excel, PDF or Word."]],
  ["Send a timesheet", () => true, ["Open Projects, then Time.", "Press Fill from attendance, then correct the projects and hours.", "Press Send for approval. If it comes back, read the remark, change it and send it again."]],
  ["Update a project task", () => true, ["Open Projects, then Tasks, and choose the task.", "Set how much is done and add the hours. The hours also go into your timesheet."]],
  ["Write the monthly project report", (u) => can(u, "project:edit"), ["Open the project, then Reports, and press New report. It is filled in from the month's work.", "Correct the text, save, and send it for approval. Format changes the headings."]],
  ["Set up roles and logins", (u) => can(u, "role:admin"), ["Open Settings, then People and logins, to create a login and choose its role.", "Under Roles and access, tick what each role may do and how far it reaches.", "Set who approves what under Approval steps."]],
  ["Move from Excel", (u) => can(u, "role:admin"), ["Open Settings, then Import data, and download the template.", "Import employees first, then salaries, leave balances and assets.", "Check file lists every problem by row. Nothing is saved until all rows are right."]],
];

export default function HelpPage() {
  const { user } = useAuth();
  return (
    <Page title="Help">
      <div style={{ borderTop: "1px solid var(--color-line)" }}>
        {GUIDES.filter(([, show]) => show(user!)).map(([title, , steps]) => (
          <details key={title} style={{ borderBottom: "1px solid var(--color-line)" }}>
            <summary className="py-4 cursor-pointer font-semibold text-lg">{title}</summary>
            <ol className="list-decimal pl-6 pb-5 grid gap-2">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </details>
        ))}
      </div>
    </Page>
  );
}
