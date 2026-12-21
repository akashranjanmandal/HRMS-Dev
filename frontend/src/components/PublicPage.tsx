import type { ReactNode } from "react";
import { Logo } from "./Logo";

/** Frame for pages that need no login. */
export function PublicPage({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh"><main className="mx-auto w-full max-w-3xl grid gap-8 p-5 sm:p-8"><Logo />{children}</main></div>;
}
