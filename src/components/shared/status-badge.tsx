import { CircleCheck, CircleDashed, CircleX, Clock, KeyRound, Ban, UserX } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReservationStatus } from "@/types/database";

/** Status = colour + icon + word, never colour alone (accessibility). */
const styles: Record<ReservationStatus, { className: string; Icon: typeof Clock }> = {
  pending: { className: "bg-amber-50 text-amber-800 ring-amber-200", Icon: Clock },
  confirmed: { className: "bg-brand-50 text-brand-800 ring-brand-200", Icon: CircleCheck },
  active: { className: "bg-violet-50 text-violet-800 ring-violet-200", Icon: KeyRound },
  completed: { className: "bg-slate-100 text-slate-700 ring-slate-200", Icon: CircleDashed },
  rejected: { className: "bg-red-50 text-red-800 ring-red-200", Icon: CircleX },
  cancelled: { className: "bg-red-50 text-red-700 ring-red-200", Icon: Ban },
  no_show: { className: "bg-rose-50 text-rose-800 ring-rose-200", Icon: UserX },
};

export function StatusBadge({ status, label }: { status: ReservationStatus; label: string }) {
  const { className, Icon } = styles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}
