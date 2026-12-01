import { CircleAlert, CircleCheck, CircleSlash } from "lucide-react";
import { cn } from "@/lib/utils";

const styles = {
  sent: { className: "bg-emerald-50 text-emerald-800 ring-emerald-200", Icon: CircleCheck },
  failed: { className: "bg-red-50 text-red-800 ring-red-200", Icon: CircleAlert },
  skipped: { className: "bg-slate-100 text-slate-700 ring-slate-200", Icon: CircleSlash },
} as const;

/** E-mail outcome: colour + icon + word. */
export function NotificationStatus({ status, label }: { status: keyof typeof styles; label: string }) {
  const { className, Icon } = styles[status];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", className)}>
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}
