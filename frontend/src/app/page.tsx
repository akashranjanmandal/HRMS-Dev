"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FullLoader } from "@/components/Loader";
import { homeFor, useAuth } from "@/lib/auth";

export default function RootPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading) router.replace(user ? homeFor(user) : "/login");
  }, [loading, user, router]);
  return <FullLoader />;
}
