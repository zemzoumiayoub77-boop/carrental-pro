"use client";

import { useEffect, useRef } from "react";
import type { Locale } from "@/i18n/config";
import { intlLocale } from "@/i18n/config";
import { formatMoney } from "@/lib/format";

/**
 * Dashboard figure that counts up to its value once, on first display.
 * The server renders the final value (readable without JavaScript, by
 * screen readers and when printing); the animation only rewrites the text
 * node, and is skipped for visitors who prefer reduced motion.
 */
export function CountUp({
  value,
  locale,
  kind = "number",
  durationMs = 900,
}: {
  value: number;
  locale: Locale;
  kind?: "number" | "money";
  durationMs?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  // Exact final value; only the in-between frames are rounded.
  const format = (n: number) =>
    kind === "money" ? formatMoney(n, locale) : new Intl.NumberFormat(intlLocale[locale]).format(n);

  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const final = el.textContent;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3); // ease-out
      el.textContent = p < 1 ? format(Math.round(value * eased)) : final;
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Safety net: animation frames stop in background tabs or when a phone
    // sleeps, which froze a wrong in-between figure (106 shown as 28). Timers
    // keep running, so the exact value is always restored on time.
    const done = window.setTimeout(() => {
      cancelAnimationFrame(frame);
      el.textContent = final;
    }, durationMs + 100);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(done);
      el.textContent = final;
    };
    // Runs once per value: the formatter only depends on props already listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <span ref={ref}>{format(value)}</span>;
}
