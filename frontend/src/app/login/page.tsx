"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ApiError } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";

type Step = "credentials" | "otp";

export default function LoginPage() {
  const router = useRouter();
  const { login, verifyOtp } = useAuth();

  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleCredentials(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await login(email, password);
      if (result.mfaRequired) {
        setStep("otp");
      } else {
        router.replace(homeFor(result.user));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  }

  async function handleOtp(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      router.replace(homeFor(await verifyOtp(email, code)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not verify the code");
    } finally {
      setBusy(false);
    }
  }

  const maskedEmail = email.includes("@")
    ? email[0] + "•••••" + email.slice(email.indexOf("@"))
    : email;

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "var(--color-bg)" }}
    >
      <div
        className="w-full max-w-4xl grid md:grid-cols-2 overflow-hidden"
        style={{
          border: "1px solid var(--color-line)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        {/* Brand panel */}
        <div className="hidden md:flex flex-col justify-between gap-16 p-10 relative overflow-hidden" style={{ background: "#000", color: "#fff" }}>
          <Logo onDark />
          <div className="relative">
            <h2 className="text-4xl leading-tight max-w-[14ch]">Office and field teams in one place</h2>
            <p className="mt-4 max-w-[36ch] text-base opacity-80">Attendance, leave, payroll and approvals, with a field app that keeps working when the network does not.</p>
          </div>
          <svg className="absolute -right-24 -top-10 w-80 opacity-15" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="5.9" aria-hidden>
            <path d="M6 9a6.45 6.45 0 0 1 0 12.9M26 9a6.45 6.45 0 0 0 0 12.9" />
          </svg>
        </div>

        {/* Form panel */}
        <div className="flex flex-col justify-center p-6 sm:p-10 gap-6" style={{ background: "var(--color-surface)" }}>
          <div className="md:hidden"><Logo /></div>
          {step === "credentials" ? (
            <form onSubmit={handleCredentials} className="grid gap-4">
              <h4 className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
                Sign in
              </h4>

              <div>
                <label className="label" htmlFor="email">
                  Work email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@xetalabs.com"
                />
              </div>

              <div>
                <label className="label" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error && (
                <p className="text-sm" style={{ color: "var(--color-bad)" }}>
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                {busy ? "Signing in…" : "Continue"}
              </button>
              <span className="text-sm" style={{ color: "var(--color-ink-soft)" }}>
                Forgot your password? Ask HR for a temporary one.
              </span>
              <Link href="/field" className="text-sm font-semibold underline" style={{ color: "var(--color-primary)" }}>
                Working on site? Open the field app
              </Link>
            </form>
          ) : (
            <form onSubmit={handleOtp} className="grid gap-4">
              <h4 className="text-2xl" style={{ fontFamily: "var(--font-display)" }}>
                Enter the code
              </h4>
              <p className="text-sm" style={{ color: "var(--color-ink-soft)" }}>
                We sent a 6-digit code to {maskedEmail}. It expires in 10 minutes.
              </p>

              <div>
                <label className="label" htmlFor="otp">
                  One-time code
                </label>
                <input
                  id="otp"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  required
                  className="input text-center tracking-[0.5em]"
                  style={{ fontFamily: "var(--font-mono)", fontSize: "22px" }}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  autoFocus
                />
              </div>

              {error && (
                <p className="text-sm" style={{ color: "var(--color-bad)" }}>
                  {error}
                </p>
              )}

              <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
                {busy ? "Verifying…" : "Verify and sign in"}
              </button>
              <button
                type="button"
                className="text-sm text-left"
                style={{ color: "var(--color-ink-soft)" }}
                onClick={() => {
                  setStep("credentials");
                  setCode("");
                  setError(null);
                }}
              >
                Use a different account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
