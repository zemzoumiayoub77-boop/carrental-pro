import "server-only";
import webpush from "web-push";
import { createAdminClient } from "./supabase/admin";

/**
 * Web Push to staff phones. The VAPID key pair lives in public.push_config,
 * readable only with the service role (no grants to the API roles), so no
 * hosting setting is needed. Never throws: a push problem must not break the
 * action that triggered it.
 */

export type PushPayload = { title: string; body: string; url: string; tag?: string };

async function config() {
  const { data } = await createAdminClient().from("push_config").select("public_key, private_key, subject").maybeSingle();
  return data;
}

export async function getVapidPublicKey(): Promise<string | null> {
  return (await config())?.public_key ?? null;
}

/**
 * Device registration. One endpoint = one device: if the phone was registered
 * by another team member before, it now belongs to the person signed in.
 */
export async function registerPushDevice(staffId: string, sub: { endpoint: string; p256dh: string; auth: string; userAgent?: string }) {
  const db = createAdminClient();
  await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await db.from("push_subscriptions").insert({
    staff_id: staffId,
    endpoint: sub.endpoint,
    p256dh: sub.p256dh,
    auth: sub.auth,
    user_agent: sub.userAgent?.slice(0, 300) ?? null,
  });
  return !error;
}

/** Sends to every device of active staff (or only `staffId`'s). Returns how many were delivered. */
export async function sendPush(payload: PushPayload, options: { staffId?: string } = {}): Promise<number> {
  try {
    const cfg = await config();
    if (!cfg) return 0;
    const db = createAdminClient();
    let query = db.from("push_subscriptions").select("id, endpoint, p256dh, auth, staff_profiles!inner(is_active)").eq("staff_profiles.is_active", true);
    if (options.staffId) query = query.eq("staff_id", options.staffId);
    const { data: subs } = await query;
    if (!subs?.length) return 0;

    const body = JSON.stringify(payload);
    const gone: string[] = [];
    let delivered = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
            vapidDetails: { subject: cfg.subject, publicKey: cfg.public_key, privateKey: cfg.private_key },
            TTL: 60 * 60 * 12,
            urgency: "high",
          });
          delivered++;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          // 404 / 410: the browser dropped this subscription (app removed, permission revoked).
          if (status === 404 || status === 410) gone.push(s.id);
          else console.error("[push] send failed", status ?? (e instanceof Error ? e.message : "error"));
        }
      }),
    );
    if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
    return delivered;
  } catch (e) {
    console.error("[push] failed", e instanceof Error ? e.message : "error");
    return 0;
  }
}
