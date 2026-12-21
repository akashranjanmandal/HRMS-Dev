/** How much is done, as a line and a number. */
export function Bar({ value, bad, label }: { value: number; bad?: boolean; label: string }) {
  return (
    <span className="flex items-center gap-3">
      <span role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="block h-2 flex-1 min-w-16 rounded-full overflow-hidden" style={{ background: "var(--color-surface-2)" }}>
        <span className="block h-full" style={{ width: `${Math.min(value, 100)}%`, background: bad ? "var(--color-bad)" : "var(--color-primary)" }} />
      </span>
      <span className="text-sm tabular-nums w-11 text-right">{value}%</span>
    </span>
  );
}
