import { z } from "zod";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

/** Server Actions receive the locale as a form field; never trust it blindly. */
export function parseLocale(value: FormDataEntryValue | null): Locale {
  return isLocale(value) ? value : defaultLocale;
}

export const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
});

export const emailSchema = z.object({ email: z.email().max(254) });

/** Mirrors the Supabase Auth policy (config: 10 chars, lower+upper+digit). */
export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(10)
      .max(128)
      .regex(/[a-z]/)
      .regex(/[A-Z]/)
      .regex(/[0-9]/),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });

export const totpCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

export const factorIdSchema = z.uuid();
