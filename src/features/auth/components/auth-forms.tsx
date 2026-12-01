"use client";

import { useActionState } from "react";
import { Alert, Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Turnstile } from "@/components/shared/turnstile";
import type { Locale } from "@/i18n/config";
import {
  requestPasswordResetAction,
  signInAction,
  updatePasswordAction,
  verifyMfaAction,
  type FormState,
} from "../actions";

const initial: FormState = {};

export function LoginForm({
  locale,
  next,
  initialError,
  labels,
  turnstileSiteKey,
}: {
  locale: Locale;
  next?: string;
  initialError?: string;
  labels: { email: string; password: string; submit: string; pending: string; captchaUnavailable: string };
  turnstileSiteKey?: string;
}) {
  const [state, action] = useActionState(signInAction, initial);
  const error = state.error ?? (state === initial ? initialError : undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      {error && <Alert>{error}</Alert>}
      <Field id="email" label={labels.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          dir="ltr"
          required
          defaultValue={state.email}
          aria-invalid={!!state.error}
        />
      </Field>
      <Field id="password" label={labels.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" dir="ltr" required />
      </Field>
      <Turnstile siteKey={turnstileSiteKey} locale={locale} action="login" resetKey={state} unavailableText={labels.captchaUnavailable} />
      <SubmitButton pendingLabel={labels.pending} className="w-full">
        {labels.submit}
      </SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm({
  locale,
  labels,
  turnstileSiteKey,
}: {
  locale: Locale;
  labels: { email: string; submit: string; captchaUnavailable: string };
  turnstileSiteKey?: string;
}) {
  const [state, action] = useActionState(requestPasswordResetAction, initial);
  if (state.success) return <Alert tone="success">{state.success}</Alert>;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field id="email" label={labels.email}>
        <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" dir="ltr" required />
      </Field>
      <Turnstile siteKey={turnstileSiteKey} locale={locale} action="password_reset" resetKey={state} unavailableText={labels.captchaUnavailable} />
      <SubmitButton className="w-full">{labels.submit}</SubmitButton>
    </form>
  );
}

export function NewPasswordForm({
  locale,
  labels,
}: {
  locale: Locale;
  labels: { password: string; confirm: string; rules: string; submit: string };
}) {
  const [state, action] = useActionState(updatePasswordAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field id="password" label={labels.password} hint={labels.rules}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          dir="ltr"
          minLength={10}
          required
          aria-describedby="password-hint"
        />
      </Field>
      <Field id="confirm" label={labels.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" dir="ltr" required />
      </Field>
      <SubmitButton className="w-full">{labels.submit}</SubmitButton>
    </form>
  );
}

export function MfaChallengeForm({
  locale,
  next,
  labels,
}: {
  locale: Locale;
  next?: string;
  labels: { code: string; submit: string };
}) {
  const [state, action] = useActionState(verifyMfaAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && <Alert>{state.error}</Alert>}
      <Field id="code" label={labels.code}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          dir="ltr"
          autoFocus
          required
          className="text-center text-2xl tracking-[0.5em] tabular"
        />
      </Field>
      <SubmitButton className="w-full">{labels.submit}</SubmitButton>
    </form>
  );
}
