import "server-only";
import { getMessages } from "@/i18n/messages";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/translator";

/** Dictionary subset needed by the operations screens' client components. */
export async function operationsMessages(locale: Locale): Promise<Partial<Messages>> {
  const m = await getMessages(locale);
  return {
    reservations: m.reservations,
    customers: m.customers,
    maintenance: m.maintenance,
    form: m.form,
    sources: m.sources,
    status: m.status,
    payments: m.payments,
    errors: m.errors,
    scan: m.scan,
  };
}
