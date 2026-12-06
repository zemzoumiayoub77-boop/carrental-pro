"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellOff, BellRing, Loader2, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPushKeyAction, removePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction } from "../push-actions";

type Labels = {
  title: string;
  lead: string;
  enable: string;
  disable: string;
  test: string;
  testSent: string;
  testNone: string;
  on: string;
  denied: string;
  unsupported: string;
  iosInstall: string;
  failed: string;
};
type State = "loading" | "unsupported" | "ios" | "denied" | "off" | "on";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/**
 * Turns on notifications on this phone / computer (new booking requests).
 * `compact`: dashboard banner, hidden once notifications are on.
 */
export function PushSetup({ locale, labels, compact = false }: { locale: string; labels: Labels; compact?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  // A push arrived while the app is open: refresh the server data (new request, badges).
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "push") router.refresh();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(ios && !standalone ? "ios" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await registration();
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
      // Keep the server copy in sync (e.g. after the database was reset).
      if (sub) await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
    })().catch(() => setState("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return;
      }
      const key = await getPushKeyAction();
      if (!key) throw new Error("no key");
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
      const res = await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
      if (!res.ok) throw new Error("save");
      setState("on");
      const test = await sendTestPushAction(locale);
      setMessage(test.ok ? labels.testSent : labels.testNone);
    } catch {
      setMessage(labels.failed);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await removePushSubscriptionAction(sub.endpoint);
      await sub.unsubscribe();
    }
    setState("off");
    setBusy(false);
  }

  async function test() {
    setBusy(true);
    const res = await sendTestPushAction(locale);
    setMessage(res.ok ? labels.testSent : labels.testNone);
    setBusy(false);
  }

  if (state === "loading" || (compact && (state === "on" || state === "unsupported" || state === "denied"))) return null;

  const note =
    state === "ios" ? labels.iosInstall : state === "denied" ? labels.denied : state === "unsupported" ? labels.unsupported : null;

  return (
    <div
      className={
        compact
          ? "flex flex-col gap-3 rounded-[var(--radius-card)] border border-gold-300 bg-gold-50 p-4 sm:flex-row sm:items-center"
          : "flex flex-col gap-3"
      }
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-gold-700 ring-1 ring-gold-200">
          {state === "ios" ? <Smartphone aria-hidden className="size-4.5" /> : <BellRing aria-hidden className="size-4.5" />}
        </span>
        <div className="min-w-0">
          <p className="font-medium text-ink">{state === "on" ? labels.on : labels.title}</p>
          <p className="text-sm text-slate-600">{note ?? labels.lead}</p>
          {message && (
            <p role="status" className="mt-1 text-sm font-medium text-gold-800">
              {message}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {state === "off" && (
          <Button size="sm" onClick={enable} disabled={busy}>
            {busy ? <Loader2 aria-hidden className="animate-spin" /> : <BellRing aria-hidden />}
            {labels.enable}
          </Button>
        )}
        {state === "on" && (
          <>
            <Button size="sm" variant="secondary" onClick={test} disabled={busy}>
              {busy ? <Loader2 aria-hidden className="animate-spin" /> : <Send aria-hidden />}
              {labels.test}
            </Button>
            <Button size="sm" variant="ghost" onClick={disable} disabled={busy}>
              <BellOff aria-hidden />
              {labels.disable}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
