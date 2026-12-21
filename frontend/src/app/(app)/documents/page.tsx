"use client";

import { Documents, Policies } from "@/components/Documents";
import { Page } from "@/components/ui";

export default function DocumentsPage() {
  return <Page title="Documents"><Policies /><Documents title="All documents" /></Page>;
}
