"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, Smartphone, X } from "lucide-react";
import { homeFor, useAuth } from "@/lib/auth";
import { can, NAV_ITEMS } from "@/components/nav";
import { ChangePassword } from "@/components/ChangePassword";
import { FullLoader } from "@/components/Loader";
import { Problem } from "@/components/ui";
import { GlobalSearch } from "@/components/GlobalSearch";
import { Logo } from "@/components/Logo";
import { Notifications } from "@/components/Notifications";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, unreachable, logout, refresh } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => setMoreOpen(false), [pathname]);

  useEffect(() => {
    if (!loading && !user && !unreachable) router.replace("/login");
  }, [loading, user, unreachable, router]);

  if (unreachable) {
    return (
      <div className="min-h-dvh grid place-items-center p-6">
        <div className="grid gap-6 justify-items-center"><Logo /><Problem message="The server is not answering right now." retry={refresh} /></div>
      </div>
    );
  }
  if (loading || !user) return <FullLoader />;
  if (user.must_change_password) {
    return (
      <div className="min-h-dvh grid place-items-center p-4">
        <div className="card w-full max-w-md grid gap-5">
          <Logo />
          <div><h1 className="text-2xl">Choose your own password</h1><p style={{ color: "var(--color-ink-soft)" }}>You signed in with a temporary one.</p></div>
          <ChangePassword onDone={refresh} />
        </div>
      </div>
    );
  }

  const visible = NAV_ITEMS.filter((item) => item.show(user));
  const page = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  const allowed = !page || page.show(user);
  const name = user.full_name ?? user.email;
  const tabs = visible.filter((i) => i.mobile).slice(0, 4);
  const rest = visible.filter((i) => !tabs.includes(i));
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const linkStyle = (active: boolean) => ({
    borderRadius: "var(--radius)",
    background: active ? "var(--color-primary-tint)" : "transparent",
    color: active ? "var(--color-primary)" : "var(--color-ink-soft)",
    fontWeight: active ? 600 : 500,
  });
  const fieldLink = can(user, "attendance:create") && (
    <Link href="/field" className="flex items-center gap-3 px-3 py-2.5 text-sm" style={linkStyle(false)}>
      <Smartphone size={19} /> Field app
    </Link>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[250px_minmax(0,1fr)]" style={{ background: "var(--color-bg)" }}>
      <aside
        className="hidden lg:flex flex-col gap-5 p-4 sticky top-0 h-dvh"
        style={{ background: "var(--color-surface)", borderRight: "1px solid var(--color-line)" }}
      >
        <div className="px-3 pt-1.5">
          <Logo />
        </div>
        <nav className="grid gap-1 content-start flex-1 overflow-y-auto">
          {visible.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className="flex items-center gap-3 px-3 py-2.5 text-sm" style={linkStyle(isActive(href))}>
              <Icon size={19} /> {label}
            </Link>
          ))}
          {fieldLink}
        </nav>
        <div className="flex items-center gap-2 px-2 pt-3 text-sm" style={{ borderTop: "1px solid var(--color-line)" }}>
          <div className="flex-1">
            <b className="block truncate">{name}</b>
            <span className="block text-xs truncate" style={{ color: "var(--color-ink-faint)" }} title={user.email}>
              {user.role_name}
            </span>
          </div>
          <button onClick={() => logout()} aria-label="Sign out" title="Sign out" className="w-11 h-11 rounded-full grid place-items-center flex-none" style={{ color: "var(--color-ink-soft)" }}>
            <LogOut size={19} />
          </button>
        </div>
      </aside>

      <div className="flex flex-col min-h-dvh">
        <header
          className="flex items-center gap-3 px-4 lg:px-8 h-[68px] flex-none sticky top-0 z-30"
          style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-line)" }}
        >
          <span className="lg:hidden flex flex-none">
            <Logo />
          </span>
          {user.scope !== "own" && <GlobalSearch />}
          <div className={user.scope === "own" ? "flex-1" : "hidden sm:block flex-1"} />
          <Notifications />
        </header>

        <main className="flex-1 w-full max-w-[1680px] mx-auto p-4 sm:p-6 lg:p-8 pb-28 lg:pb-10">
          {allowed ? children : (
            <div className="page-in grid gap-4 justify-items-start py-10">
              <h1 className="text-3xl">You don&rsquo;t have access to this page</h1>
              <p style={{ color: "var(--color-ink-soft)" }}>An administrator can turn it on for your role.</p>
              <Link className="btn btn-primary" href={homeFor(user)}>Go to my home page</Link>
            </div>
          )}
        </main>

        {moreOpen && (
          <div className="lg:hidden fixed inset-0 z-40" style={{ background: "rgb(0 0 0 / 0.45)" }} onClick={() => setMoreOpen(false)}>
            <div
              className="absolute inset-x-0 bottom-0 p-4 pb-28 grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-[85dvh] overflow-y-auto"
              style={{ background: "var(--color-surface)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="col-span-full px-3 pb-2 text-sm break-all" style={{ color: "var(--color-ink-soft)" }}>
                <b className="block" style={{ color: "var(--color-ink)" }}>{name}</b>
                {user.role_name}
              </p>
              {rest.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="flex items-center gap-3 px-3 py-3 text-sm" style={linkStyle(isActive(href))}>
                  <Icon size={20} /> {label}
                </Link>
              ))}
              {fieldLink}
              <button className="flex items-center gap-3 px-3 py-3 text-sm" style={linkStyle(false)} onClick={() => logout()}>
                <LogOut size={20} /> Sign out
              </button>
            </div>
          </div>
        )}

        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-50 grid"
          style={{
            gridTemplateColumns: `repeat(${tabs.length + 1}, 1fr)`,
            background: "var(--color-surface)",
            borderTop: "1px solid var(--color-line)",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          {tabs.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className="flex flex-col items-center gap-1 py-2.5 text-[clamp(11px,3.3vw,14px)] font-semibold" style={{ color: isActive(href) ? "var(--color-primary)" : "var(--color-ink-faint)" }}>
              <Icon size={23} /> {label}
            </Link>
          ))}
          <button className="flex flex-col items-center gap-1 py-2.5 text-[clamp(11px,3.3vw,14px)] font-semibold" style={{ color: moreOpen || rest.some((i) => isActive(i.href)) ? "var(--color-primary)" : "var(--color-ink-faint)" }} aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>
            {moreOpen ? <X size={23} /> : <Menu size={23} />} More
          </button>
        </nav>
      </div>
    </div>
  );
}
