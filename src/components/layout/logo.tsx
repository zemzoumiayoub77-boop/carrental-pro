import { site } from "@/config/site";
import { cn } from "@/lib/utils";

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-bold tracking-tight", className)}>
      <span
        aria-hidden
        className={cn(
          "grid size-8 place-items-center rounded-lg text-sm",
          inverted ? "bg-white text-brand-700" : "bg-brand-600 text-white",
        )}
      >
        AD
      </span>
      <span className={inverted ? "text-white" : "text-slate-900"}>{site.name}</span>
    </span>
  );
}
