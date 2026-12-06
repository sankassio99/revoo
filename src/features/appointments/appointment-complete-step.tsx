"use client";

import { useState, type FormEvent } from "react";
import { IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import type { AppointmentFlowClient } from "@/features/appointments/appointment-flow.types";

export function AppointmentCompleteStep({
  tenantId,
  client,
  onFinish,
}: {
  tenantId: string;
  client: AppointmentFlowClient;
  onFinish: () => void;
}) {
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function savePhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/workspaces/${encodeURIComponent(tenantId)}/customers/${encodeURIComponent(client.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone }),
        },
      );
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Customer could not be saved.");
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Customer could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="appointment-complete-title" className="grid gap-6 py-5 text-center">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-soft text-brand">
        <IconCheck aria-hidden="true" size={30} />
      </span>
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-complete-title">{t("Appointment confirmed")}</h2>
        <p className="mt-2 text-sm text-muted">{t("The appointment has been added to the calendar.")}</p>
      </div>

      {!client.phone && !saved ? (
        <form className="grid gap-3 rounded-2xl bg-white p-4 text-left" onSubmit={(event) => void savePhone(event)}>
          <div>
            <h3 className="text-sm font-medium text-ink">{t("Add a phone number for reminders")}</h3>
            <p className="mt-1 text-xs text-muted">{t("This is optional and can be added later.")}</p>
          </div>
          <label className="grid gap-1.5 text-xs font-medium text-ink" htmlFor="appointment-customer-phone">
            {t("Phone number")}
            <Input
              autoComplete="tel"
              id="appointment-customer-phone"
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+351 912 345 678"
              required
              type="tel"
              value={phone}
            />
          </label>
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <Button className="w-full rounded-full bg-forest text-white" disabled={busy} type="submit">
            {t(busy ? "Saving…" : "Save phone number")}
          </Button>
          <button className="min-h-10 text-sm text-muted underline underline-offset-4" onClick={onFinish} type="button">
            {t("Skip for now")}
          </button>
        </form>
      ) : (
        <div className="grid gap-3">
          {saved && <p className="text-sm text-muted">{t("Phone number saved.")}</p>}
          <Button className="w-full rounded-full bg-forest text-white" onClick={onFinish} type="button">
            {t("Back to calendar")}
          </Button>
        </div>
      )}
    </section>
  );
}
