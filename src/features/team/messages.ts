import "server-only";
import { getMessages } from "@/i18n/messages";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/translator";

/** Dictionary subset for the management screens' client components. */
export async function managementMessages(locale: Locale): Promise<Partial<Messages>> {
  const m = await getMessages(locale);
  return { team: m.team, settings: m.settings, roles: m.roles, form: m.form, errors: m.errors };
}
