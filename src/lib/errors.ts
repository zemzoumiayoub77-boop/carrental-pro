import type { MessageKey, TranslationValues } from "@/i18n/translator";

/** Business error codes raised by the database (see migrations, private.fail). */
const DB_CODES = [
  "vehicle_unavailable",
  "vehicle_not_found",
  "location_not_found",
  "invalid_period",
  "min_days",
  "max_days",
  "min_days_season",
  "invalid_extras",
  "consent_required",
  "too_short_notice",
  "too_far_in_future",
  "date_of_birth_required",
  "driver_too_young",
  "license_too_recent",
  "too_many_pending",
  "reservation_not_found",
  "invalid_transition",
  "reason_required",
  "reservation_in_past",
  "last_owner",
  "staff_not_found",
  "customer_not_found",
  "invalid_source",
] as const;

type DbCode = (typeof DB_CODES)[number];

export type UserFacingError = { key: MessageKey; values?: TranslationValues };

type PgLikeError = { code?: string; message?: string; details?: string | null } | null | undefined;

/**
 * Turn a Postgres/PostgREST error into a translated, user-safe message.
 * Never leaks SQL details: unknown errors become a generic message
 * (and are logged server-side by the caller).
 */
export function toUserFacingError(error: PgLikeError): UserFacingError {
  if (!error) return { key: "errors.generic" };
  if (error.code === "23P01") return { key: "errors.exclusion" };
  if (error.code === "42501") return { key: "errors.forbidden" };
  if (error.code === "P0001" && error.message && (DB_CODES as readonly string[]).includes(error.message)) {
    const code = error.message as DbCode;
    return { key: `errors.${code}`, values: error.details ? { value: error.details } : undefined };
  }
  return { key: "errors.generic" };
}
