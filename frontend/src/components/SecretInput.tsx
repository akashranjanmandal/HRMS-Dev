"use client";

import { InputHTMLAttributes, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** A password or PIN box with a button to show what was typed. */
export function SecretInput({ className = "", ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  const what = props.inputMode === "numeric" ? "PIN" : "password";
  return (
    <div className="relative">
      <input {...props} type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`input pr-12 ${className}`} />
      <button type="button" className="absolute right-0 top-0 w-12 h-12 grid place-items-center" style={{ color: "var(--color-ink-soft)" }} aria-label={`${shown ? "Hide" : "Show"} ${what}`} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
}
