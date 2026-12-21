"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Camera as CameraIcon, CheckCircle2, CloudOff, FileText, LogIn, LogOut, RefreshCw, TriangleAlert, Wifi } from "lucide-react";
import { Announcements } from "@/components/Announcements";
import { Camera } from "@/components/Camera";
import { useSlow, WAKING } from "@/components/Loader";
import { Logo } from "@/components/Logo";
import { SecretInput } from "@/components/SecretInput";
import {
  allRecords, clearRecords, fetchToday, FieldKind, FieldRecord, forgetProfile, hashPin, loadProfile, localDay, locate, MAX_WRONG_PINS, Profile, putRecord, savedToday, saveProfile, signIn, sync,
} from "@/lib/field";

const LABEL: Record<FieldKind, string> = { login: "Signed in", logout: "Signed out", check_in: "Checked in", check_out: "Checked out", report: "Site report" };
const when = (iso: string) => new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const messageOf = (e: unknown) =>
  e instanceof Error && e.name !== "TypeError" && e.name !== "TimeoutError" ? e.message : "No network. Try again when you have a signal.";

export default function FieldPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<{ id: number; email: string } | null>(null); // signed in, PIN not chosen yet
  const [usePassword, setUsePassword] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
    navigator.storage?.persist?.(); // ask the phone not to clear unsent records when space is low
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/field" });
      navigator.serviceWorker.ready.then((reg) => {
        if (!navigator.onLine) return;
        const loaded = performance.getEntriesByType("resource").map((r) => new URL(r.name)).filter((u) => u.origin === location.origin && u.pathname.startsWith("/_next/static/"));
        reg.active?.postMessage([...new Set(["/field", "/logo-light.png", "/logo-dark.png", ...loaded.map((u) => u.pathname + u.search)])]);
      });
    }
  }, []);

  const update = useCallback((p: Profile) => {
    saveProfile(p);
    setProfile(p);
  }, []);

  async function record(kind: FieldKind, userId: number, extra: Partial<FieldRecord> = {}) {
    const r: FieldRecord = { client_id: crypto.randomUUID(), user_id: userId, kind, captured_at: new Date().toISOString(), state: "waiting", ...extra };
    await putRecord(r);
    return r;
  }

  // Saved at once so it can't be lost, then the place is added if the phone finds it quickly.
  async function recordSession(kind: "login" | "logout", userId: number) {
    const r = await record(kind, userId);
    await locate(5000).then((place) => putRecord({ ...r, ...place }), () => {});
  }

  if (!ready) return null;

  let body;
  if (account) {
    body = (
      <ChoosePin
        onDone={async (pin) => {
          const salt = crypto.randomUUID();
          const p = { ...account, salt, pinHash: await hashPin(pin, salt), wrongPins: 0, signedIn: true };
          await recordSession("login", p.id);
          update(p);
          setAccount(null);
          setUsePassword(false);
        }}
      />
    );
  } else if (!profile || usePassword || (!profile.signedIn && profile.wrongPins >= MAX_WRONG_PINS)) {
    body = <PasswordForm email={profile?.email} onDone={setAccount} onCancel={usePassword ? () => setUsePassword(false) : undefined} />;
  } else if (!profile.signedIn) {
    body = (
      <PinForm
        profile={profile}
        onWrong={() => update({ ...profile, wrongPins: profile.wrongPins + 1 })}
        onUsePassword={() => setUsePassword(true)}
        onDone={async () => {
          await recordSession("login", profile.id);
          update({ ...profile, wrongPins: 0, signedIn: true });
        }}
      />
    );
  } else {
    body = (
      <Home
        profile={profile}
        record={(kind, extra) => record(kind, profile.id, extra)}
        onSignOut={async () => {
          await recordSession("logout", profile.id);
          await sync(profile.id);
          update({ ...profile, signedIn: false });
        }}
        onRemove={async () => {
          await clearRecords();
          forgetProfile();
          setProfile(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh" style={{ background: "var(--color-bg)" }}>
      <header className="flex items-center justify-between px-5 pb-4" style={{ background: "#000", color: "#fff", paddingTop: "calc(env(safe-area-inset-top) + 1rem)" }}>
        <Logo onDark />
        <NetworkBadge />
      </header>
      <main className="mx-auto max-w-lg p-4 pb-10 grid gap-4">{body}</main>
    </div>
  );
}

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const set = () => setOnline(navigator.onLine);
    set();
    window.addEventListener("online", set);
    window.addEventListener("offline", set);
    return () => {
      window.removeEventListener("online", set);
      window.removeEventListener("offline", set);
    };
  }, []);
  return online;
}

function NetworkBadge() {
  const online = useOnline();
  return (
    <span className="inline-flex items-center gap-1.5 text-sm" role="status">
      {online ? <Wifi size={17} /> : <CloudOff size={17} />} {online ? "Online" : "Offline"}
    </span>
  );
}

function ErrorText({ children }: { children: string }) {
  return children ? (
    <p role="alert" className="text-sm font-medium" style={{ color: "var(--color-bad)" }}>
      {children}
    </p>
  ) : null;
}

function PasswordForm({ email: fixedEmail, onDone, onCancel }: { email?: string; onDone: (a: { id: number; email: string }) => void; onCancel?: () => void }) {
  const [email, setEmail] = useState(fixedEmail ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const slow = useSlow(busy, 4000);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = await signIn(email.trim(), password, needCode ? code : undefined);
      if (me) onDone(me);
      else setNeedCode(true);
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="card grid gap-4">
      <h1 className="text-2xl">Sign in to this phone</h1>
      <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>
        Needs a network the first time.
      </p>
      {needCode ? (
        <div>
          <label className="label" htmlFor="code">Code sent to your email</label>
          <input id="code" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
        </div>
      ) : (
        <>
          <div>
            <label className="label" htmlFor="email">Work email</label>
            <input id="email" className="input" type="email" autoComplete="username" required readOnly={!!fixedEmail} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <SecretInput id="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </>
      )}
      <ErrorText>{error}</ErrorText>
      <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      {slow && <p role="status" className="text-sm fade-in" style={{ color: "var(--color-ink-soft)" }}>{WAKING}</p>}
      {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Back</button>}
    </form>
  );
}

function PinInput({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <SecretInput id={id} className="text-center tracking-[0.5em] pl-12" inputMode="numeric" autoComplete="off" minLength={4} maxLength={6} required value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />
    </div>
  );
}

function ChoosePin({ onDone }: { onDone: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pin !== again) return setError("The two PINs don't match.");
        setBusy(true);
        await onDone(pin);
      }}
    >
      <h1 className="text-2xl">Choose a PIN</h1>
      <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>4 to 6 digits, for signing in on this phone.</p>
      <PinInput id="pin" label="PIN" value={pin} onChange={setPin} />
      <PinInput id="pin-again" label="PIN again" value={again} onChange={setAgain} />
      <ErrorText>{error}</ErrorText>
      <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? "Saving" : "Save PIN"}</button>
    </form>
  );
}

function PinForm({ profile, onWrong, onDone, onUsePassword }: { profile: Profile; onWrong: () => void; onDone: () => Promise<void>; onUsePassword: () => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if ((await hashPin(pin, profile.salt)) === profile.pinHash) return onDone();
        setPin("");
        setBusy(false);
        onWrong();
      }}
    >
      <h1 className="text-2xl">Welcome back</h1>
      <p className="text-sm break-all" style={{ color: "var(--color-ink-soft)" }}>{profile.email}</p>
      <PinInput id="pin" label="PIN" value={pin} onChange={setPin} />
      <ErrorText>{profile.wrongPins ? `Wrong PIN. ${MAX_WRONG_PINS - profile.wrongPins} tries left.` : ""}</ErrorText>
      <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      <button type="button" className="btn btn-ghost" onClick={onUsePassword}>Use password instead</button>
    </form>
  );
}

function Home({ profile, record, onSignOut, onRemove }: {
  profile: Profile;
  record: (kind: FieldKind, extra?: Partial<FieldRecord>) => Promise<FieldRecord>;
  onSignOut: () => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const online = useOnline();
  const [records, setRecords] = useState<FieldRecord[]>([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needSignIn, setNeedSignIn] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [report, setReport] = useState<{ title: string; notes: string; photo?: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [server, setServer] = useState(() => savedToday(profile.id));
  const [camera, setCamera] = useState<"" | "selfie" | "report">("");

  const refresh = useCallback(async () => setRecords(await allRecords()), []);
  const send = useCallback(async () => {
    await refresh();
    const result = await sync(profile.id);
    setNeedSignIn(result === "sign-in");
    // Read the server's day before the list, so the screen never flips back to "Not checked in" in between.
    if (result === "done") await fetchToday(profile.id).then(setServer, (e) => e?.status === 401 && setNeedSignIn(true));
    await refresh();
  }, [profile.id, refresh]);

  useEffect(() => {
    send();
    // "online" fires only on a full change of state; the timer covers a weak signal that comes and goes.
    const timer = setInterval(send, 60_000);
    const onVisible = () => document.visibilityState === "visible" && send();
    window.addEventListener("online", send);
    document.addEventListener("visibilitychange", onVisible); // they may have used another device meanwhile
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [send]);

  async function run(label: string, work: () => Promise<unknown>) {
    setBusy(label);
    setError("");
    try {
      await work();
      send();
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy("");
  }

  // The day so far: what the server knows, plus anything still waiting on this phone.
  const pending = (kind: FieldKind) => records.find((r) => r.kind === kind && r.state === "waiting" && localDay(new Date(r.captured_at)) === localDay())?.captured_at;
  const known = server?.date === localDay() ? server : null;
  const inAt = known?.in ?? pending("check_in");
  const outAt = known?.out ?? pending("check_out");
  const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const waiting = records.filter((r) => r.state === "waiting");
  const unsent = records.filter((r) => r.state !== "sent").length;

  if (signingIn) {
    return (
      <PasswordForm
        email={profile.email}
        onCancel={() => setSigningIn(false)}
        onDone={() => {
          setSigningIn(false);
          send();
        }}
      />
    );
  }

  return (
    <>
      {camera && (
        <Camera
          front={camera === "selfie"} title={camera === "selfie" ? "Take a selfie to check in" : "Photo for your report"} onClose={() => setCamera("")}
          onPhoto={(photo) => {
            setCamera("");
            if (camera === "report") setReport((r) => r && { ...r, photo });
            else run("Finding your location", async () => record("check_in", { photo_base64: photo, ...(await locate(30_000)) }));
          }}
        />
      )}
      {online && <Announcements />}
      <section className="card grid gap-4">
        <div>
          <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="text-2xl">{outAt ? "Day finished" : inAt ? "You are checked in" : "Not checked in"}</h1>
          {inAt && <p style={{ color: "var(--color-ink-soft)" }}>In at {clock(inAt)}{outAt && `, out at ${clock(outAt)}`}</p>}
        </div>
        {!inAt && <button className="btn btn-primary btn-lg" disabled={!!busy} onClick={() => setCamera("selfie")}><CameraIcon size={20} /> {busy || "Take selfie and check in"}</button>}
        {inAt && !outAt && (
          <button className="btn btn-primary btn-lg" disabled={!!busy} onClick={() => run("Finding your location", async () => record("check_out", await locate(30_000)))}>
            <LogOut size={20} /> {busy || "Check out"}
          </button>
        )}
        <ErrorText>{error}</ErrorText>
      </section>

      {report ? (
        <form
          className="card grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            run("Saving", async () => {
              const place = await locate(10_000).catch(() => ({})); // a report is still useful without a place
              await record("report", { title: report.title, notes: report.notes, photo_base64: report.photo, ...place });
              setReport(null);
            });
          }}
        >
          <h2 className="text-xl">New site report</h2>
          <div>
            <label className="label" htmlFor="title">What is it about?</label>
            <input id="title" className="input" required maxLength={160} value={report.title} onChange={(e) => setReport({ ...report, title: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="notes">Details</label>
            <textarea id="notes" className="input" style={{ height: "8rem", paddingBlock: ".75rem" }} maxLength={4000} value={report.notes} onChange={(e) => setReport({ ...report, notes: e.target.value })} />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {report.photo && <img src={report.photo} alt="Photo for this report" className="rounded-lg max-h-56 object-contain" />}
          <button type="button" className="btn btn-ghost" onClick={() => setCamera("report")}><CameraIcon size={18} /> {report.photo ? "Retake photo" : "Add photo"}</button>
          <button className="btn btn-primary btn-lg" disabled={!!busy}>{busy || "Save report"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setReport(null)}>Discard</button>
        </form>
      ) : (
        <button className="btn btn-ghost btn-lg" onClick={() => setReport({ title: "", notes: "" })}><FileText size={20} /> New site report</button>
      )}

      <section className="card grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl">Records</h2>
          <span className={`chip ${waiting.length ? "chip-warn" : "chip-ok"}`}>{waiting.length ? `${waiting.length} waiting to send` : "All sent"}</span>
        </div>
        {needSignIn && (
          <div className="grid gap-2">
            <p className="text-sm">Sign in again to send your records.</p>
            <button className="btn btn-primary" onClick={() => setSigningIn(true)}><LogIn size={18} /> Sign in to send</button>
          </div>
        )}
        {waiting.length > 0 && online && !needSignIn && <button className="btn btn-ghost" onClick={send}><RefreshCw size={18} /> Send now</button>}
        <ul className="grid">
          {records.slice(-20).reverse().map((r) => (
            <li key={r.client_id} className="flex gap-3 py-3" style={{ borderTop: "1px solid var(--color-line)" }}>
              <span className="mt-0.5" style={{ color: r.state === "sent" ? "var(--color-ok)" : r.state === "refused" ? "var(--color-bad)" : "var(--color-warn)" }}>
                {r.state === "sent" ? <CheckCircle2 size={19} aria-label="Sent" /> : r.state === "refused" ? <TriangleAlert size={19} aria-label="Not accepted" /> : <CloudOff size={19} aria-label="Waiting to send" />}
              </span>
              <div className="min-w-0">
                <p className="font-medium break-words">{r.title || LABEL[r.kind]}</p>
                <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>{when(r.captured_at)}</p>
                {r.message && <p className="text-sm break-words" style={{ color: "var(--color-ink-soft)" }}>{r.message}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-3">
        <p className="text-sm text-center break-all" style={{ color: "var(--color-ink-soft)" }}>{profile.email}</p>
        {online && <a className="btn btn-ghost btn-lg" href="/profile">My leave, documents and payslips</a>}
        <button className="btn btn-ghost btn-lg" disabled={!!busy} onClick={() => run("Signing out", onSignOut)}><LogOut size={20} /> Sign out</button>
        {confirmRemove ? (
          <div className="card grid gap-3">
            <p className="text-sm">{unsent ? `${unsent} record${unsent > 1 ? "s have" : " has"} not reached the server and would be lost. Send them before removing this account.` : "Remove this account and its records from this phone?"}</p>
            {!unsent && <button className="btn btn-primary" onClick={onRemove}>Remove account</button>}
            <button className="btn btn-ghost" onClick={() => setConfirmRemove(false)}>Keep account</button>
          </div>
        ) : (
          <button className="text-sm underline py-2" style={{ color: "var(--color-ink-soft)" }} onClick={() => setConfirmRemove(true)}>Remove account from this phone</button>
        )}
      </section>
    </>
  );
}
