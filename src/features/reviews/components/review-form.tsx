"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CircleCheck, Star } from "lucide-react";
import { Alert, CheckboxField, Field, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Turnstile } from "@/components/shared/turnstile";
import { buttonVariants } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { submitReviewAction, type SubmitReviewState } from "../actions";

type Labels = {
  rating: string;
  ratingN: string[];
  displayName: string;
  displayNameHint: string;
  city: string;
  comment: string;
  commentHint: string;
  showVehicle: string;
  submit: string;
  sending: string;
  thanksTitle: string;
  thanksText: string;
  backHome: string;
  captchaUnavailable: string;
};

/** Public review form, opened from the customer's personal link. */
export function ReviewForm({
  locale,
  token,
  defaults,
  turnstileSiteKey,
  labels,
}: {
  locale: Locale;
  token: string;
  defaults: { name: string; city: string | null };
  turnstileSiteKey?: string;
  labels: Labels;
}) {
  const [state, action] = useActionState(submitReviewAction, {} as SubmitReviewState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const [rating, setRating] = useState(Number(v.rating) || 0);
  const [hover, setHover] = useState(0);

  if (state.done) {
    return (
      <div className="animate-pop flex flex-col items-center gap-4 rounded-[var(--radius-card)] border border-gold-300 bg-gold-50 p-8 text-center" role="status">
        <CircleCheck aria-hidden className="size-12 text-gold-600" strokeWidth={1.5} />
        <h2 className="text-2xl font-semibold text-ink">{labels.thanksTitle}</h2>
        <p className="text-slate-700">{labels.thanksText}</p>
        <Link href={`/${locale}`} className={buttonVariants({ variant: "dark" })}>
          {labels.backHome}
        </Link>
      </div>
    );
  }

  const shown = hover || rating;
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="token" value={token} />
      {state.error && <Alert>{state.error}</Alert>}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-slate-800">{labels.rating}</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="cursor-pointer rounded-md p-1 transition-transform duration-200 hover:scale-110 has-focus-visible:outline-2 has-focus-visible:outline-gold-500"
              onMouseEnter={() => setHover(n)}
            >
              <input
                type="radio"
                name="rating"
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                className="sr-only"
                aria-label={labels.ratingN[n - 1]}
              />
              <Star
                aria-hidden
                className={cn(
                  "size-9 transition-colors duration-200",
                  n <= shown ? "fill-gold-500 text-gold-500" : "fill-transparent text-slate-300",
                )}
                strokeWidth={1.5}
              />
            </label>
          ))}
          {shown > 0 && <span className="ms-2 text-sm text-slate-600">{labels.ratingN[shown - 1]}</span>}
        </div>
        {err.rating && <p className="animate-feedback text-sm text-red-700">{err.rating}</p>}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="display_name" label={labels.displayName} hint={labels.displayNameHint} error={err.display_name}>
          <Input id="display_name" name="display_name" maxLength={60} defaultValue={v.display_name ?? defaults.name} aria-invalid={!!err.display_name} />
        </Field>
        <Field id="city" label={labels.city} error={err.city}>
          <Input id="city" name="city" maxLength={60} defaultValue={v.city ?? defaults.city ?? ""} aria-invalid={!!err.city} />
        </Field>
      </div>

      <Field id="comment" label={labels.comment} hint={labels.commentHint} error={err.comment}>
        <Textarea id="comment" name="comment" rows={5} maxLength={1000} defaultValue={v.comment} aria-invalid={!!err.comment} />
      </Field>

      <CheckboxField name="show_vehicle" label={labels.showVehicle} defaultChecked={v.show_vehicle ? v.show_vehicle === "on" : true} />

      <Turnstile siteKey={turnstileSiteKey} locale={locale} action="review" resetKey={state} unavailableText={labels.captchaUnavailable} />

      <SubmitButton size="lg" pendingLabel={labels.sending} className="sheen self-start">
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
