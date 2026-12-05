"use client";

import { useEffect, useRef, useState } from "react";
import type { TurnstileAction } from "@/lib/turnstile";

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    const timer = window.setTimeout(() => reject(new Error("timeout")), 15_000);
    script.addEventListener("load", () => {
      window.clearTimeout(timer);
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("no api"));
    });
    script.addEventListener("error", () => {
      window.clearTimeout(timer);
      reject(new Error("load error"));
    });
  });
}

/**
 * Cloudflare Turnstile widget (privacy-friendly anti-bot). It adds a hidden
 * `cf-turnstile-response` field to the surrounding form; the SERVER verifies
 * it (lib/turnstile.server.ts) — the widget alone is never trusted.
 *  - `action` ties the token to one form (checked by the server).
 *  - expired tokens are refreshed automatically; `resetKey` changes after a
 *    refused submission so a fresh, unused token is issued.
 *  - if the script cannot load (network, blocker) a message is shown.
 */
export function Turnstile({
  siteKey,
  locale,
  action,
  resetKey,
  unavailableText,
}: {
  siteKey?: string;
  locale: string;
  action: TurnstileAction;
  resetKey: unknown;
  unavailableText: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!siteKey || !container.current) return;
    let cancelled = false;
    loadScript()
      .then((api) => {
        if (cancelled || !container.current || widgetId.current) return;
        widgetId.current = api.render(container.current, {
          sitekey: siteKey,
          action,
          language: locale,
          // "flexible" needs at least 300px: on narrow phones (320px screens, the
          // widget gets ~250px) it overflowed the page sideways. Use "compact" there.
          size: container.current.offsetWidth < 300 ? "compact" : "flexible",
          // Invisible unless Cloudflare needs the visitor to click: no box (and
          // no "testing only" banner with the demo keys) for normal visitors.
          appearance: "interaction-only",
          "refresh-expired": "auto",
          retry: "auto",
          "error-callback": () => {
            setFailed(true);
            return true; // handled: no console noise from Cloudflare
          },
          callback: () => setFailed(false),
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (widgetId.current) window.turnstile?.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey, locale, action]);

  useEffect(() => {
    if (widgetId.current) window.turnstile?.reset(widgetId.current);
  }, [resetKey]);

  if (!siteKey) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <div ref={container} className="empty:hidden" />
      {failed && (
        <p role="status" className="text-xs text-red-700">
          {unavailableText}
        </p>
      )}
    </div>
  );
}
