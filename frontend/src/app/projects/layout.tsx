import type { Metadata } from "next";

export const metadata: Metadata = { title: "Xetalabs Projects", description: "Project plans, time, budgets and reports." };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
