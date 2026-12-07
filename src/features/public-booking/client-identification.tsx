"use client";

import { FormEvent, useState } from "react";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

type ClientProjection = { id: string; name: string; email: string };

export function ClientIdentification({
  tenantId,
  onReady,
}: {
  tenantId: string;
  onReady: (client: ClientProjection | null) => void;
}) {
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);
  const [email, setEmail] = useState("");
  const [registrationRequired, setRegistrationRequired] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("Enter your email so we can find your client profile.");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function checkEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    onReady(null);
    try {
      const response = await fetch(`/api/public/workspaces/${encodeURIComponent(tenantId)}/client`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (response.status === 404 && result.registrationRequired === true) {
        setRegistrationRequired(true);
        setMessage("We couldn’t find a client profile for this email. Add your name to continue.");
      } else if (response.ok && result.client?.id && result.client?.name) {
        setMessage(`Welcome back, ${result.client.name}.`);
        onReady({ ...result.client, email });
      } else {
        throw new Error(result.error ?? "We could not check this email.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not check this email. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/public/workspaces/${encodeURIComponent(tenantId)}/client`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });
      const result = await response.json();
      if (!response.ok || !result.client?.id) throw new Error(result.error ?? "We could not save your client details.");
      setMessage("Your client profile is ready.");
      onReady({ ...result.client, email });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not save your client details.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-4" aria-labelledby="client-profile-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">{t("Client details")}</p>
        <h2 id="client-profile-title" className="mt-2 text-2xl font-medium tracking-tight text-ink">{t("Find your profile")}</h2>
        {message && <p aria-live="polite" className="mt-2 text-sm leading-6 text-muted">{t(message)}</p>}
      </div>
      {!registrationRequired && (
        <form className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]" onSubmit={checkEmail}>
          <label className="grid gap-1.5 text-xs font-medium text-ink" htmlFor="booking-email">{t("Email address")}
            <input autoComplete="email" className="min-h-12 rounded-xl border border-line bg-[#fbfcf9] px-4 text-sm" id="booking-email" onChange={(event) => { setEmail(event.target.value); setError(""); onReady(null); }} required type="email" value={email} />
          </label>
          <button className="mt-auto min-h-12 rounded-full bg-brand px-5 text-sm font-medium text-white disabled:opacity-60" disabled={busy} type="submit">{t(busy ? "Checking…" : "Continue with email")}</button>
        </form>
      )}
      {registrationRequired && (
        <form className="mt-5 grid gap-4" onSubmit={register}>
          <p className="text-sm text-muted">{t("Email address")}: <span className="font-medium text-ink">{email}</span></p>
          <label className="grid gap-1.5 text-xs font-medium text-ink" htmlFor="client-name">{t("Name")}
            <input autoComplete="name" className="min-h-12 rounded-xl border border-line bg-[#fbfcf9] px-4 text-sm" id="client-name" maxLength={120} minLength={2} onChange={(event) => setName(event.target.value)} required value={name} />
          </label>
          <button className="min-h-12 rounded-full bg-brand px-5 text-sm font-medium text-white disabled:opacity-60" disabled={busy} type="submit">{t(busy ? "Saving…" : "Save and continue")}</button>
        </form>
      )}
      {error && <p aria-live="polite" className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger" role="alert">{t(error)}</p>}
    </section>
  );
}
