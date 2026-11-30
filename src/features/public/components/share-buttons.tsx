"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { FacebookIcon, WhatsAppIcon } from "@/components/shared/brand-icons";

export function ShareButtons({
  url,
  text,
  labels,
}: {
  url: string;
  text: string;
  labels: { share: string; copy: string; copied: string };
}) {
  const [copied, setCopied] = useState(false);
  const button =
    "inline-flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50";

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-slate-600">{labels.share}</span>
      <a
        className={button}
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp"
      >
        <WhatsAppIcon className="size-5" />
      </a>
      <a
        className={button}
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Facebook"
      >
        <FacebookIcon className="size-5" />
      </a>
      <button
        type="button"
        className={button}
        aria-label={copied ? labels.copied : labels.copy}
        title={copied ? labels.copied : labels.copy}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            window.prompt(labels.copy, url);
          }
        }}
      >
        {copied ? <Check aria-hidden className="size-4 text-emerald-600" /> : <Link2 aria-hidden className="size-4" />}
      </button>
    </div>
  );
}
