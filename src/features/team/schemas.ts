import { z } from "zod";

export const STAFF_ROLES = ["owner", "manager", "agent"] as const;

export const inviteSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  role: z.enum(STAFF_ROLES),
});

export const memberSchema = z.object({
  id: z.uuid(),
});

export const roleSchema = memberSchema.extend({ role: z.enum(STAFF_ROLES) });

export const activeSchema = memberSchema.extend({
  role: z.enum(STAFF_ROLES),
  active: z.enum(["true", "false"]).transform((v) => v === "true"),
});
