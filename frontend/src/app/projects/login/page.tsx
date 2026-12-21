"use client";

import { SignIn } from "@/components/SignIn";

export default function Page() {
  return <SignIn app="Projects" headline="Plans, time and budgets" home={() => "/projects"} />;
}
