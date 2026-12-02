import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only star rating (1–5). The label carries the value for screen readers. */
export function Stars({ rating, label, className }: { rating: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cn("inline-flex items-center gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn("size-4", n <= Math.round(rating) ? "fill-gold-500 text-gold-500" : "fill-transparent text-slate-300")}
          strokeWidth={1.5}
        />
      ))}
    </span>
  );
}
