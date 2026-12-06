"use server";

import { z } from "zod";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { getVapidPublicKey, registerPushDevice, sendPush } from "@/lib/push.server";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(40).max(200), auth: z.string().min(10).max(100) }),
});

/** Public VAPID key for the browser (staff only, not secret anyway). */
export async function getPushKeyAction(): Promise<string | null> {
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return null;
  return getVapidPublicKey();
}

export async function savePushSubscriptionAction(subscription: unknown, userAgent: string): Promise<{ ok: boolean }> {
  const auth = await authorizeAction(ROLES.staff);
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!auth || !parsed.success) return { ok: false };
  const ok = await registerPushDevice(auth.staffId, {
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    userAgent,
  });
  return { ok };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<{ ok: boolean }> {
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false };
  const { error } = await auth.supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: !error };
}

/** "Envoyer un test": only to the devices of the person who clicked. */
export async function sendTestPushAction(locale: string): Promise<{ ok: boolean; count: number }> {
  const auth = await authorizeAction(ROLES.staff);
  if (!auth) return { ok: false, count: 0 };
  const l = parseLocale(locale);
  const t = await getTranslator(l);
  const count = await sendPush(
    { title: t("push.testTitle"), body: t("push.testBody"), url: `/${l}/admin`, tag: "test" },
    { staffId: auth.staffId },
  );
  return { ok: count > 0, count };
}
