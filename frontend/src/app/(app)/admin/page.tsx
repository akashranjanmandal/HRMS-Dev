"use client";

import { useState } from "react";
import { People } from "./People";
import { Roles } from "./Roles";
import { Company, Steps } from "./Company";
import { Calendar, CleanUp, Import, ReviewSetup } from "./More";
import { Page, Tabs } from "@/components/ui";

const TABS = [["people", "People and logins"], ["roles", "Roles and access"], ["steps", "Approval steps"], ["company", "Company setup"], ["calendar", "Working days"], ["reviews", "Reviews"], ["import", "Import data"], ["cleanup", "Data clean-up"]] as [Tab, string][];
type Tab = "people" | "roles" | "steps" | "company" | "calendar" | "reviews" | "import" | "cleanup";

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("people");
  return (
    <Page title="Settings">
      <Tabs label="Settings" value={tab} options={TABS} onChange={setTab} />
      <div key={tab} className="fade-in">{{ people: <People />, roles: <Roles />, steps: <Steps />, company: <Company />, calendar: <Calendar />, reviews: <ReviewSetup />, import: <Import />, cleanup: <CleanUp /> }[tab]}</div>
    </Page>
  );
}
