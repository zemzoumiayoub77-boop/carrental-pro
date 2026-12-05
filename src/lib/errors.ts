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
  "vehicle_has_bookings",
  "image_not_found",
  "invalid_images",
  "price_override_forbidden",
  "invalid_price",
  "invalid_payment",
  "invalid_amount",
  "payment_in_future",
  "payment_not_allowed",
  "payment_exceeds_total",
  "refund_exceeds_paid",
  "refund_exceeds_deposit",
  "payment_not_found",
  "payment_already_voided",
  "void_breaks_balance",
  "cannot_change_self",
  "expense_date_invalid",
  "expense_not_found",
  "expense_already_voided",
  "role_retired",
  "reservation_not_completed",
  "review_invite_invalid",
  "review_invite_expired",
  "review_already_submitted",
  "review_not_found",
  "contract_signed",
  "contract_not_found",
  "reservation_not_confirmed",
] as const;

type DbCode = (typeof DB_CODES)[number];

export type UserFacingError = { key: MessageKey; values?: TranslationValues };

type PgLikeError = { code?: string; message?: string; details?: string | null } | null | undefined;

/**
 * Turn a Postgres/PostgREST error into a translated, user-safe message.
 * Never leaks SQL details: unknown errors become a generic message
 * (and are logged server-side by the caller).
 */
export function toUserFacingError(
  error: PgLikeError,
  /** Context-specific messages per SQLSTATE, e.g. { "23503": "fleet.categories.inUse" }. */
  overrides: Partial<Record<"23P01" | "23503" | "23505", MessageKey>> = {},
): UserFacingError {
  if (!error) return { key: "errors.generic" };
  const override = error.code ? overrides[error.code as keyof typeof overrides] : undefined;
  if (override) return { key: override };
  if (error.code === "23505") return { key: "errors.duplicate" };
  if (error.code === "23P01") return { key: "errors.exclusion" };
  if (error.code === "42501") return { key: "errors.forbidden" };
  if (error.code === "P0001" && error.message && (DB_CODES as readonly string[]).includes(error.message)) {
    const code = error.message as DbCode;
    return { key: `errors.${code}`, values: error.details ? { value: error.details } : undefined };
  }
  return { key: "errors.generic" };
}
