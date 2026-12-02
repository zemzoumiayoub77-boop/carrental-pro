"use client";

import { useActionState, useMemo, useState } from "react";
import { Check, Copy, Link2, Trash2, X } from "lucide-react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { initialActionState, type ActionState } from "@/lib/form";
import { whatsappShareLink } from "@/lib/whatsapp-share";
import { Alert, Input } from "@/components/ui/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import type { ReviewStatus } from "@/types/database";
import {
  createReviewLinkAction,
  deleteReviewAction,
  moderateReviewAction,
  type ReviewLinkState,
} from "../actions";

type Common = { locale: string; messages: Partial<Messages> };
const useT = (messages: Partial<Messages>) => useMemo(() => createTranslator(messages as Messages), [messages]);

/** Approve / reject / delete one review (owner and managers). */
export function ReviewModeration({ locale, messages, id, status }: Common & { id: string; status: ReviewStatus }) {
  const t = useT(messages);
  const [modState, modAction] = useActionState<ActionState, FormData>(moderateReviewAction, initialActionState);
  const [delState, delAction] = useActionState<ActionState, FormData>(deleteReviewAction, initialActionState);
  const [rejecting, setRejecting] = useState(false);
  const error = modState.error ?? delState.error;
  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={id} />
    </>
  );

  return (
    <div className="flex flex-col gap-2">
      {error && <Alert>{error}</Alert>}
      {modState.success && <Alert tone="success">{modState.success}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        {status !== "approved" && (
          <form action={modAction}>
            {hidden}
            <input type="hidden" name="status" value="approved" />
            <SubmitButton size="sm">
              <Check aria-hidden />
              {t("reviews.admin.approve")}
            </SubmitButton>
          </form>
        )}
        {status !== "rejected" && !rejecting && (
          <Button variant="secondary" size="sm" onClick={() => setRejecting(true)}>
            <X aria-hidden />
            {t(status === "approved" ? "reviews.admin.unpublish" : "reviews.admin.reject")}
          </Button>
        )}
        <form action={delAction} className="ms-auto">
          {hidden}
          <ConfirmSubmit
            confirm={t("reviews.admin.deleteConfirm")}
            variant="ghost"
            className="text-red-700 hover:bg-red-50"
            ariaLabel={t("reviews.admin.delete")}
          >
            <Trash2 aria-hidden />
            <span className="max-sm:sr-only">{t("reviews.admin.delete")}</span>
          </ConfirmSubmit>
        </form>
      </div>
      {rejecting && (
        <form action={modAction} className="animate-feedback flex flex-wrap items-end gap-2">
          {hidden}
          <input type="hidden" name="status" value="rejected" />
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-slate-700">
            {t("reviews.admin.rejectReason")}
            <Input name="reason" maxLength={300} className="h-9 py-1 text-sm" />
          </label>
          <SubmitButton size="sm" variant="danger">
            {t("reviews.admin.confirmReject")}
          </SubmitButton>
          <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
            {t("form.cancel")}
          </Button>
        </form>
      )}
    </div>
  );
}

/**
 * Reservation page: personal review link for a completed rental (copy or
 * WhatsApp). The link is shown once; creating a new one cancels the old.
 */
export function ReviewLinkCard({
  locale,
  messages,
  reservationId,
  customerLocale,
  customerName,
  company,
  hasLink,
}: Common & {
  reservationId: string;
  customerLocale: string;
  customerName: string;
  company: string;
  hasLink: boolean;
}) {
  const t = useT(messages);
  const [state, action] = useActionState<ReviewLinkState, FormData>(createReviewLinkAction, initialActionState);
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">{t("reviews.link.lead")}</p>
      {state.error && <Alert>{state.error}</Alert>}
      {state.link ? (
        <div className="animate-feedback flex flex-col gap-3 rounded-[var(--radius-card)] border border-gold-300 bg-gold-50 p-3" role="status">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Link2 aria-hidden className="size-4 text-gold-700" />
            {t("reviews.link.ready")}
          </p>
          <Input
            readOnly
            value={state.link}
            dir="ltr"
            className="font-mono text-xs"
            onFocus={(e) => e.currentTarget.select()}
            aria-label={t("reviews.link.ready")}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(state.link ?? "");
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? t("reviews.link.copied") : t("reviews.link.copy")}
            </Button>
            <a
              href={whatsappShareLink(t("reviews.link.waMessage", { name: customerName, company, link: state.link }))}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "whatsapp", size: "sm" })}
            >
              <WhatsAppIcon />
              {t("reviews.link.whatsapp")}
            </a>
          </div>
        </div>
      ) : (
        <form action={action} className="flex flex-col gap-2">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="reservation_id" value={reservationId} />
          <input type="hidden" name="customer_locale" value={customerLocale} />
          <SubmitButton variant={hasLink ? "secondary" : "primary"} size="sm" className="self-start">
            <Link2 aria-hidden />
            {t(hasLink ? "reviews.link.regenerate" : "reviews.link.generate")}
          </SubmitButton>
          {hasLink && <p className="text-xs text-muted">{t("reviews.link.regenerateHint")}</p>}
        </form>
      )}
    </div>
  );
}
