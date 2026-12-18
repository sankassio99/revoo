"use client";

import { useState, type FormEvent } from "react";
import { IconBrandWhatsapp, IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCalendarDate } from "@/features/appointments/appointment-flow.utils";
import type { AppointmentFlowClient } from "@/features/appointments/appointment-flow.types";

function wallTimeAfter(time: string, durationMinutes: number) {
  const [hours, minutes] = time.split(":").map(Number);
  const result = new Date(Date.UTC(2026, 0, 1, hours, minutes + durationMinutes));
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(result);
}

export function AppointmentCompleteStep({
  tenantId,
  client,
  date,
  today,
  time,
  durationMinutes,
  professionalName,
  serviceName,
  onFinish,
}: {
  tenantId: string;
  client: AppointmentFlowClient;
  date: string;
  today: string;
  time: string;
  durationMinutes: number;
  professionalName: string;
  serviceName: string;
  onFinish: () => void;
}) {
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const appointmentDate = date === today
    ? t("Today")
    : formatCalendarDate(date, locale, { day: "numeric", month: "short" });
  const appointmentTime = `${time} ${t("to")} ${wallTimeAfter(time, durationMinutes)}`;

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
    <section aria-labelledby="appointment-complete-title" className="grid gap-6 bg-white pb-8 text-left">
      <div className="relative isolate overflow-hidden rounded-[28px] bg-brand px-5 pb-5 pt-[22px] text-white sm:px-6">
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-20 -right-[60px] -z-10 size-[220px] rounded-full border border-white/15" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-11 -right-6 -z-10 size-[140px] rounded-full border border-white/15" />
        <span className="grid size-14 place-items-center rounded-full bg-leaf text-leaf-deep">
          <IconCheck aria-hidden="true" size={28} />
        </span>
        <h2 className="mt-[18px] text-[32px] leading-[1.08] tracking-[-0.03em]" id="appointment-complete-title">{t("Appointment confirmed")}</h2>
        <div className="mt-[18px] border-t border-white/20 pt-3.5">
          <p className="text-xl tracking-[-0.02em]">{client.name} · {serviceName}</p>
          <p className="mt-1 text-sm text-brand-tint">{appointmentDate} · {appointmentTime} · {professionalName}</p>
        </div>
      </div>

      {!client.phone && !saved ? (
        <form className="grid gap-4 px-1" onSubmit={(event) => void savePhone(event)}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[22px] leading-tight tracking-[-0.02em] text-ink">{t("Add a phone number for reminders")}</h3>
            <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs text-muted">{t("Optional")}</span>
          </div>
          <label className="grid gap-1 rounded-[20px] border-2 border-brand bg-white px-4 py-2.5 focus-within:ring-2 focus-within:ring-brand/20" htmlFor="appointment-customer-phone">
            <span className="text-xs text-muted">{t("Phone number")}</span>
            <Input
              autoComplete="tel"
              id="appointment-customer-phone"
              className="h-7 border-0 bg-white p-0 text-base shadow-none placeholder:text-muted/60 focus-visible:ring-0"
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+351 912 345 678"
              required
              type="tel"
              value={phone}
            />
          </label>
          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <Button className="h-[52px] w-full rounded-full bg-brand text-base text-white hover:bg-brand-hover" disabled={busy} type="submit">
            {!busy && <IconBrandWhatsapp aria-hidden="true" data-icon="inline-start" size={20} />}
            {t(busy ? "Saving…" : "Save phone number")}
          </Button>
          <button className="min-h-10 text-sm text-brand-deep" onClick={onFinish} type="button">
            {t("Skip for now")}
          </button>
        </form>
      ) : (
        <div className="grid gap-3">
          {saved && <p className="text-center text-sm text-muted">{t("Phone number saved.")}</p>}
          <Button className="h-[52px] w-full rounded-full bg-brand text-base text-white hover:bg-brand-hover" onClick={onFinish} type="button">
            {t("Back to calendar")}
          </Button>
        </div>
      )}
    </section>
  );
}
