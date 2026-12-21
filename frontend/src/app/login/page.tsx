"use client";

import { SignIn } from "@/components/SignIn";
import { homeFor } from "@/lib/auth";

export default function Page() {
  return <SignIn app="HRMS" headline="Office and field teams in one place" home={homeFor} field />;
}
