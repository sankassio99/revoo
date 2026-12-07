"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export function WorkspaceInvitationForm({
  tenantId,
  professionals,
  onCreated,
}: {
  tenantId: string;
  professionals: Array<{ id: string; name: string }>;
  onCreated?: (email: string) => void;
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
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, professionalId }),
      });
      const result = (await response.json()) as { token?: string; error?: string };
      if (!response.ok || !result.token) {
        throw new Error(translate(locale, result.error ?? "Invitation could not be created."));
      }
      setInviteUrl(`${window.location.origin}/accept-invitation?tenantId=${encodeURIComponent(tenantId)}&token=${encodeURIComponent(result.token)}`);
      setEmail("");
      setMessage(translate(locale, "Invitation created. Share this one-time link with the invited person."));
      onCreated?.(email);
      router.refresh();
    } catch (createError) {
      setError(createError instanceof Error ? translate(locale, createError.message) : translate(locale, "Invitation could not be created."));
    } finally {
      setBusy(false);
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
    <section aria-labelledby="invite-heading">
      <h2 className="text-sm font-medium text-ink" id="invite-heading">{translate(locale, "Invite a staff member")}</h2>
      <p className="mt-1 text-xs leading-5 text-muted">{translate(locale, "The invitation expires after seven days and can only be accepted by the matching verified email account.")}</p>
      <form className="mt-5 grid gap-3" onSubmit={create}>
        <label className="grid gap-2 text-xs font-medium text-ink">
          {translate(locale, "Team member's email")}
          <input autoComplete="email" className="min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm outline-none focus:border-forest" onChange={(event) => setEmail(event.target.value)} required type="email" value={email} />
        </label>
        <label className="grid gap-2 text-xs font-medium text-ink">
          {translate(locale, "Assign to professional")}
          <select
            className="min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm outline-none focus:border-forest disabled:bg-[#f0eee7]"
            disabled={busy || professionals.length === 0}
            onChange={(event) => setProfessionalId(event.target.value)}
            required
            value={professionalId}
          >
            <option value="">{translate(locale, "Select a professional")}</option>
            {professionals.map((professional) => (
              <option key={professional.id} value={professional.id}>{professional.name}</option>
            ))}
          </select>
        </label>
        {professionals.length === 0 && (
          <p className="text-xs text-muted">{translate(locale, "Create a professional before inviting team members.")}</p>
        )}
        <button className="min-h-11 w-fit rounded-full bg-forest px-5 text-xs font-medium text-white disabled:opacity-60" disabled={busy || professionals.length === 0} type="submit">{translate(locale, busy ? "Working…" : "Create invitation")}</button>
      </form>
      {inviteUrl && (
        <div className="mt-4 grid gap-2 rounded-xl bg-[#f0eee7] p-3">
          <label className="grid gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">
            {translate(locale, "One-time invitation link")}
            <input className="min-h-10 w-full rounded-lg border border-line bg-white px-3 text-xs text-ink" onFocus={(event) => event.currentTarget.select()} readOnly value={inviteUrl} />
          </label>
          <button className="w-fit text-xs font-medium text-forest hover:underline" onClick={() => void copyLink()} type="button">{translate(locale, "Copy link")}</button>
        </div>
      )}
      {message && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
      {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
    </section>
  );
}
