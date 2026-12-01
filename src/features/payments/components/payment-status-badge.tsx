import { CircleCheck, CircleDashed, CircleDot, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PaymentStatus } from "@/types/database";

/** Colour + icon + word, never colour alone. */
const styles: Record<PaymentStatus, { className: string; Icon: typeof CircleCheck }> = {
  unpaid: { className: "bg-red-50 text-red-800 ring-red-200", Icon: CircleDashed },
  partially_paid: { className: "bg-amber-50 text-amber-800 ring-amber-200", Icon: CircleDot },
  paid: { className: "bg-emerald-50 text-emerald-800 ring-emerald-200", Icon: CircleCheck },
  refunded: { className: "bg-slate-100 text-slate-700 ring-slate-200", Icon: Undo2 },
};

export function PaymentStatusBadge({ status, label, className }: { status: PaymentStatus; label: string; className?: string }) {
  const { className: tone, Icon } = styles[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 rtl:-scale-x-100" />
      {label}
    </span>
  );
}
