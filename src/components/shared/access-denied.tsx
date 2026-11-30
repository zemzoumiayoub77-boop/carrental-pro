import { Lock } from "lucide-react";
import { getT } from "@/i18n/server";
import { EmptyState } from "./page-header";

export async function AccessDenied() {
  const t = await getT();
  return (
    <EmptyState
      icon={<Lock aria-hidden className="size-5" />}
      title={t("admin.accessDenied")}
      text={t("admin.accessDeniedText")}
    />
  );
}

/** Loading placeholder for admin pages (request-time content streams in). */
export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
      <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-slate-200/60" />
    </div>
  );
}
