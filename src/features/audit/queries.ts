import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { companyInstant } from "@/lib/datetime";
import type { AuditLogEntry } from "@/types/database";

/** Tables written to the audit log by the database triggers. */
export const AUDITED_ENTITIES = [
  "reservations",
  "payments",
  "customers",
  "vehicles",
  "availability_blocks",
  "staff_profiles",
  "company_settings",
  "vehicle_categories",
  "locations",
  "extras",
  "seasonal_rates",
  "duration_discounts",
  "vehicle_images",
  "customer_documents",
] as const;
export type AuditedEntity = (typeof AUDITED_ENTITIES)[number];

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const auditFiltersSchema = z.object({
  entity: z.enum(AUDITED_ENTITIES).optional().catch(undefined),
  action: z.enum(["INSERT", "UPDATE", "DELETE"]).optional().catch(undefined),
  actor: z.union([z.uuid(), z.literal("system")]).optional().catch(undefined),
  from: day.optional().catch(undefined),
  to: day.optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type AuditFilters = z.infer<typeof auditFiltersSchema>;

const PAGE_SIZE = 25;

/** Read-only, managers and owner (RLS "managers read audit log"). */
export async function listAudit(filters: AuditFilters) {
  const supabase = await createClient();
  let query = supabase
    .from("audit_log")
    .select("id, actor_id, action, entity, entity_id, before, after, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE - 1);
  if (filters.entity) query = query.eq("entity", filters.entity);
  if (filters.action) query = query.eq("action", filters.action);
  if (filters.actor === "system") query = query.is("actor_id", null);
  else if (filters.actor) query = query.eq("actor_id", filters.actor);
  if (filters.from) query = query.gte("created_at", companyInstant(filters.from, "00:00")!);
  if (filters.to) {
    const next = new Date(`${filters.to}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    query = query.lt("created_at", companyInstant(next.toISOString().slice(0, 10), "00:00")!);
  }

  const [list, staff] = await Promise.all([query, supabase.from("staff_profiles").select("id, full_name").order("full_name")]);
  if (list.error) throw new Error(`listAudit: ${list.error.message}`);
  return {
    rows: (list.data ?? []) as AuditLogEntry[],
    total: list.count ?? 0,
    pages: Math.max(1, Math.ceil((list.count ?? 0) / PAGE_SIZE)),
    staff: staff.data ?? [],
  };
}
