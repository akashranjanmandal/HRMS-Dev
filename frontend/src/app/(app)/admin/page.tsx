"use client";

import { useState } from "react";
import { People } from "./People";
import { Roles } from "./Roles";
import { Company, Steps } from "./Company";
import { Page, Tabs } from "@/components/ui";

const TABS = [["people", "People and logins"], ["roles", "Roles and access"], ["steps", "Approval steps"], ["company", "Company setup"]] as [Tab, string][];
type Tab = "people" | "roles" | "steps" | "company";

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("people");
  return (
    <Page title="Settings">
      <Tabs label="Settings" value={tab} options={TABS} onChange={setTab} />
      <div key={tab} className="fade-in">{tab === "people" ? <People /> : tab === "roles" ? <Roles /> : tab === "steps" ? <Steps /> : <Company />}</div>
    </Page>
  );
}
