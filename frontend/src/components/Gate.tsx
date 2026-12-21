"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { loginPage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ChangePassword } from "./ChangePassword";
import { FullLoader } from "./Loader";
import { Logo } from "./Logo";
import { Problem } from "./ui";

/** Shows an app only to someone who is signed in and has their own password. */
export function Gate({ app, children }: { app: string; children: React.ReactNode }) {
  const { user, loading, unreachable, refresh } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user && !unreachable) router.replace(loginPage());
  }, [loading, user, unreachable, router]);

  if (unreachable) {
    return (
      <div className="min-h-dvh grid place-items-center p-6">
        <div className="grid gap-6 justify-items-center"><Logo app={app} /><Problem message="The server is not answering right now." retry={refresh} /></div>
      </div>
    );
  }
  if (loading || !user) return <FullLoader />;
  if (user.must_change_password) {
    return (
      <div className="min-h-dvh grid place-items-center p-4">
        <div className="card w-full max-w-md grid gap-5">
          <Logo app={app} />
          <div><h1 className="text-2xl">Choose your own password</h1><p style={{ color: "var(--color-ink-soft)" }}>You signed in with a temporary one.</p></div>
          <ChangePassword onDone={refresh} />
        </div>
      </div>
    );
  }
  return children;
}
