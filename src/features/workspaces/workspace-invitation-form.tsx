"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export type CreatedInvitation = {
  id: string;
  email: string;
  status: "pending";
  expiresAt: string | null;
  professionalId: string | null;
  invitationUrl: string;
};

export function WorkspaceInvitationForm({
  tenantId,
  professionals,
  onCreated,
  onInvitationCreated,
  onBusyChange,
  onCancel,
  onboarding = false,
}: {
  tenantId: string;
  professionals: Array<{ id: string; name: string }>;
  onCreated?: (email: string) => void;
  onInvitationCreated?: (invitation: CreatedInvitation) => void;
  onBusyChange?: (busy: boolean) => void;
  onCancel?: () => void;
  onboarding?: boolean;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [email, setEmail] = useState("");
  const [professionalId, setProfessionalId] = useState(professionals[0]?.id ?? "");
  const [inviteUrl, setInviteUrl] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setInviteUrl("");
    setBusy(true);
    onBusyChange?.(true);
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, professionalId }),
      });
      const result = (await response.json()) as {
        invitationId?: string;
        token?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!response.ok || !result.token || !result.invitationId) {
        throw new Error(translate(locale, result.error ?? "Invitation could not be created."));
      }
      const invitationUrl = `${window.location.origin}/accept-invitation?tenantId=${encodeURIComponent(tenantId)}&token=${encodeURIComponent(result.token)}`;
      setInviteUrl(invitationUrl);
      setEmail("");
      setMessage(translate(locale, "Invitation created. Share this one-time link with the invited person."));
      onCreated?.(email);
      onInvitationCreated?.({
        id: result.invitationId,
        email: email.trim(),
        status: "pending",
        expiresAt: result.expiresAt ?? null,
        professionalId: professionalId || null,
        invitationUrl,
      });
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? translate(locale, createError.message) : translate(locale, "Invitation could not be created."));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setMessage(translate(locale, "Invitation link copied."));
    } catch {
      setMessage(translate(locale, "Copy the invitation link from the field below."));
    }
  }

  return (
    <section aria-labelledby="invite-heading" className="rounded-sm py-4">
      <form className="mt-5" onSubmit={create}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="invited-team-email">{translate(locale, "Team member's email")}</FieldLabel>
            <Input autoComplete="email" id="invited-team-email" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} variant="outlined" />
          </Field>
          <Field>
            <FieldLabel htmlFor="invited-professional">{translate(locale, "Assign to professional")}</FieldLabel>
            <select
              className="min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm outline-none focus:border-forest disabled:bg-[#f0eee7]"
              disabled={busy || professionals.length === 0}
              id="invited-professional"
              onChange={(event) => setProfessionalId(event.target.value)}
              required
              value={professionalId}
            >
              <option value="">{translate(locale, "Select a professional")}</option>
              {professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>{professional.name}</option>
              ))}
            </select>
          </Field>
        {professionals.length === 0 && (
          <p className="text-xs text-muted">{translate(locale, "Create a professional before inviting team members.")}</p>
        )}
        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <Button disabled={busy} onClick={onCancel} type="button" variant="ghost">
              {translate(locale, "Cancel")}
            </Button>
          )}
          <Button className={onCancel ? undefined : "w-full"} disabled={busy || professionals.length === 0} type="submit" variant={onboarding ? "accent" : "default"}>
            {translate(locale, busy ? "Working…" : "Create invitation")}
          </Button>
        </div>
        </FieldGroup>
      </form>
      {!onboarding && inviteUrl && (
        <div className="mt-4 grid gap-2 rounded-xl bg-[#f0eee7] p-3">
          <Field>
            <FieldLabel htmlFor="new-invitation-link">{translate(locale, "One-time invitation link")}</FieldLabel>
            <Input id="new-invitation-link" onFocus={(event) => event.currentTarget.select()} readOnly value={inviteUrl} />
          </Field>
          <Button className="w-fit" onClick={() => void copyLink()} size="sm" type="button" variant="outline">{translate(locale, "Copy link")}</Button>
        </div>
      )}
      {message && !onboarding && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
      {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
    </section>
  );
}
