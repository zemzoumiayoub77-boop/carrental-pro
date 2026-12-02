import { cn } from "@/lib/utils";

/**
 * Small server-rendered charts (no chart library).
 * Palette (validated for colour-blind separation and 3:1 contrast on white):
 *   series 1 "booked"    gold-600 #A9843F
 *   series 2 "collected" charcoal #3A3A3A
 * Identity is never colour-only: legend + per-bar tooltip + a table view.
 */

const SERIES = [
  { key: "a", className: "bg-[#A9843F]" },
  { key: "b", className: "bg-[#3A3A3A]" },
] as const;

export function Legend({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-slate-700">
      {items.map((label, i) => (
        <li key={label} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2.5 rounded-sm", SERIES[i]?.className)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Grouped vertical bars: two series per category, one shared axis. */
export function GroupedBars({
  data,
  seriesLabels,
  format,
  ariaLabel,
}: {
  data: { label: string; values: [number, number] }[];
  seriesLabels: [string, string];
  format: (n: number) => string;
  ariaLabel: string;
}) {
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  return (
    <div className="flex flex-col gap-3">
      <Legend items={seriesLabels} />
      <div className="relative" role="img" aria-label={ariaLabel}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-200" />
        <span aria-hidden className="absolute -top-2.5 end-0 bg-white ps-1 text-[10px] text-muted tabular">
          {format(max)}
        </span>
        <div className="flex h-48 items-end gap-2 border-b border-slate-300 pt-3 sm:gap-4">
          {data.map((d, di) => (
            <div
              key={d.label}
              tabIndex={0}
              className="group relative flex h-full flex-1 items-end justify-center gap-0.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
            >
              {d.values.map((v, i) => (
                <div
                  key={i}
                  className={cn("animate-grow-y w-full max-w-7 rounded-t-[4px] transition-opacity group-hover:opacity-90", SERIES[i].className)}
                  style={{ height: v > 0 ? `max(${(v / max) * 100}%, 2px)` : "0", "--i": di } as React.CSSProperties}
                />
              ))}
              <div
                role="tooltip"
                className="pointer-events-none absolute bottom-full z-10 mb-2 hidden min-w-36 rounded-md bg-ink px-3 py-2 text-xs text-white shadow-lg group-hover:block group-focus-visible:block"
              >
                <p className="mb-1 font-semibold">{d.label}</p>
                {d.values.map((v, i) => (
                  <p key={i} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden className={cn("size-2 rounded-sm", i === 0 ? "bg-[#C6A15B]" : "bg-white")} />
                      {seriesLabels[i]}
                    </span>
                    <span className="tabular">{format(v)}</span>
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2 sm:gap-4">
          {data.map((d) => (
            <span key={d.label} className="flex-1 truncate text-center text-[11px] text-muted">
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Ranked horizontal bars, single hue, value labels always visible. */
export function RankedBars({
  data,
  format,
}: {
  data: { key: string; label: React.ReactNode; value: number; detail?: string }[];
  format: (n: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="flex flex-col gap-3">
      {data.map((d, i) => (
        <li key={d.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-slate-800">{d.label}</span>
            <span className="shrink-0 font-semibold text-ink tabular">
              {format(d.value)}
              {d.detail && <span className="ms-1.5 text-xs font-normal text-muted">{d.detail}</span>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="animate-grow-x h-full rounded-full bg-[#A9843F]"
              style={{ width: `${(d.value / max) * 100}%`, "--i": i } as React.CSSProperties}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
