"use client";

import { useActionState, useMemo, useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { formKey, initialActionState, type ActionState } from "@/lib/form";
import { whatsappShareLink } from "@/lib/whatsapp-share";
import { Alert, Field, Input, Select } from "@/components/ui/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { SubmitButton } from "@/components/ui/submit-button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import type { StaffRole } from "@/types/database";
import {
  inviteAction,
  renewInviteAction,
  revokeInviteAction,
  setActiveAction,
  setRoleAction,
  type InviteState,
} from "../actions";
import { ASSIGNABLE_ROLES } from "../schemas";

type Common = { locale: string; messages: Partial<Messages> };
const useT = (messages: Partial<Messages>) => useMemo(() => createTranslator(messages as Messages), [messages]);

/** The one-time link, shown once to the owner, with copy and WhatsApp share. */
function InvitationLink({
  link,
  name,
  company,
  t,
  emailStatus,
  email,
}: {
  link: string;
  name: string;
  company: string;
  t: ReturnType<typeof createTranslator>;
  emailStatus?: "sent" | "failed" | "skipped";
  email?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-gold-300 bg-gold-50 p-4" role="status">
      <p className="flex items-center gap-2 font-semibold text-ink">
        <Link2 aria-hidden className="size-4 text-gold-700" />
        {t("team.link.title", { name })}
      </p>
      <p className="text-sm text-slate-700">{t("team.link.help")}</p>
      <Input readOnly value={link} dir="ltr" className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label={t("team.link.title", { name })} />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? t("team.link.copied") : t("team.link.copy")}
        </Button>
        <a
          href={whatsappShareLink(t("team.link.whatsappMessage", { name, company, link }))}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "whatsapp", size: "sm" })}
        >
          <WhatsAppIcon />
          {t("team.link.whatsapp")}
        </a>
      </div>
      <p className={emailStatus === "sent" ? "text-xs font-medium text-emerald-800" : "text-xs text-muted"}>
        {emailStatus === "sent"
          ? t("team.link.emailSent", { email: email ?? "" })
          : emailStatus === "failed"
            ? t("team.link.emailFailed")
            : t("team.link.emailNotice")}
      </p>
    </div>
  );
}

export function InviteForm({ locale, messages, company }: Common & { company: string }) {
  const t = useT(messages);
  const [state, action] = useActionState<InviteState, FormData>(inviteAction, initialActionState);
  const v = state.values ?? {};
  const err = state.fieldErrors ?? {};
  const [role, setRole] = useState<StaffRole>((v.role as StaffRole) ?? "manager");

  return (
    <div className="flex flex-col gap-4">
      {state.link && state.name && (
        <InvitationLink link={state.link} name={state.name} company={company} t={t} emailStatus={state.emailStatus} email={state.email} />
      )}
      <form key={state.link ?? formKey(state)} action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
        <input type="hidden" name="locale" value={locale} />
        {state.error && (
          <div className="sm:col-span-2">
            <Alert>{state.error}</Alert>
          </div>
        )}
        <Field id="invite-name" label={t("team.invite.name")} error={err.full_name}>
          <Input id="invite-name" name="full_name" autoComplete="off" defaultValue={state.link ? "" : v.full_name} aria-invalid={!!err.full_name} />
        </Field>
        <Field id="invite-email" label={t("team.invite.email")} error={err.email}>
          <Input id="invite-email" name="email" type="email" dir="ltr" autoComplete="off" defaultValue={state.link ? "" : v.email} aria-invalid={!!err.email} />
        </Field>
        <Field id="invite-role" label={t("team.invite.role")} hint={t(`team.roleHints.${role}`)}>
          <Select id="invite-role" name="role" defaultValue={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}`)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end justify-end">
          <SubmitButton pendingLabel={t("form.saving")}>{t("team.invite.submit")}</SubmitButton>
        </div>
      </form>
    </div>
  );
}

/** Actions on one member (never on yourself). */
export function MemberActions({
  locale,
  messages,
  company,
  member,
}: Common & {
  company: string;
  member: { id: string; role: StaffRole; isActive: boolean; invited: boolean; fullName: string };
}) {
  const t = useT(messages);
  const [roleState, roleAction] = useActionState<ActionState, FormData>(setRoleAction, initialActionState);
  const [activeState, activeAction] = useActionState<ActionState, FormData>(setActiveAction, initialActionState);
  const [renewState, renewAction] = useActionState<InviteState, FormData>(renewInviteAction, initialActionState);
  const [revokeState, revokeAction] = useActionState<ActionState, FormData>(revokeInviteAction, initialActionState);
  const error = roleState.error ?? activeState.error ?? renewState.error ?? revokeState.error;
  const retired = member.role === "agent";
  const hidden = (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="id" value={member.id} />
    </>
  );

  return (
    <div className="flex flex-col gap-2">
      {error && <Alert>{error}</Alert>}
      {renewState.link && (
        <InvitationLink
          link={renewState.link}
          name={renewState.name ?? member.fullName}
          company={company}
          t={t}
          emailStatus={renewState.emailStatus}
          email={renewState.email}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <form action={roleAction} className="flex items-center gap-2">
          {hidden}
          <label className="sr-only" htmlFor={`role-${member.id}`}>
            {t("team.columns.role")}
          </label>
          {/* A retired agent can only be given a current role (manager by default) */}
          <Select
            id={`role-${member.id}`}
            name="role"
            defaultValue={retired ? "manager" : member.role}
            className="h-9 w-auto py-1 text-sm"
          >
            {ASSIGNABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}`)}
              </option>
            ))}
          </Select>
          <SubmitButton variant="secondary" size="sm">
            {t("team.actions.saveRole")}
          </SubmitButton>
        </form>

        {member.invited && member.isActive && (
          <form action={renewAction}>
            {hidden}
            <SubmitButton variant="secondary" size="sm">
              {t("team.actions.resend")}
            </SubmitButton>
          </form>
        )}

        {member.invited ? (
          <form action={revokeAction}>
            {hidden}
            <ConfirmSubmit confirm={t("team.actions.revokeConfirm")} variant="ghost" className="text-red-700 hover:bg-red-50">
              {t("team.actions.revoke")}
            </ConfirmSubmit>
          </form>
        ) : retired ? (
          <p className="text-xs text-slate-500">{t("team.retiredHint")}</p>
        ) : (
          <form action={activeAction}>
            {hidden}
            <input type="hidden" name="role" value={member.role} />
            <input type="hidden" name="active" value={member.isActive ? "false" : "true"} />
            {member.isActive ? (
              <ConfirmSubmit confirm={t("team.actions.deactivateConfirm")} variant="ghost" className="text-red-700 hover:bg-red-50">
                {t("team.actions.deactivate")}
              </ConfirmSubmit>
            ) : (
              <SubmitButton variant="secondary" size="sm">
                {t("team.actions.reactivate")}
              </SubmitButton>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
