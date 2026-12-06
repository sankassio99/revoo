"use client";

import { IconPencil } from "@tabler/icons-react";
import { Switch } from "@/components/ui/switch";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCurrency } from "@/lib/i18n/format";
import { formatCalendarDate } from "@/features/appointments/appointment-flow.utils";
import type {
  AppointmentFlowClient,
  AppointmentProfessionalOption,
  AppointmentServiceOption,
  AppointmentFlowStep,
} from "@/features/appointments/appointment-flow.types";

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

export function AppointmentConfirmStep({
  date,
  time,
  durationMinutes,
  priceMinorUnits,
  currency,
  client,
  selectedServices,
  professional,
  sendReminder,
  onSendReminderChange,
  onEdit,
}: {
  date: string;
  time: string;
  durationMinutes: number;
  priceMinorUnits: number;
  currency: string;
  client: AppointmentFlowClient;
  selectedServices: AppointmentServiceOption[];
  professional: AppointmentProfessionalOption;
  sendReminder: boolean;
  onSendReminderChange: (enabled: boolean) => void;
  onEdit: (step: AppointmentFlowStep) => void;
}) {
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);
  const dateLabel = formatCalendarDate(date, locale, { weekday: "long", day: "numeric", month: "long" });
  const endTime = wallTimeAfter(time, durationMinutes);
  const rows = [
    { label: "Client", value: client.name, step: "client" as const },
    { label: "Service", value: selectedServices.map((service) => service.name).join(", "), step: "service" as const },
    { label: "Professional", value: professional.name, step: "time" as const },
  ];

  return (
    <section aria-labelledby="appointment-confirm-title" className="grid gap-5">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-confirm-title">{t("Is everything right?")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Take a moment to review the appointment.")}</p>
      </div>

      <div className="rounded-3xl bg-forest p-5 text-white sm:p-6">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-white/60">{t("Appointment")}</p>
        <p className="mt-3 text-lg font-medium capitalize">{dateLabel}</p>
        <p className="mt-1 text-sm text-white/75">{time}–{endTime}</p>
        <div className="mt-5 flex items-end justify-between gap-4 border-t border-white/15 pt-4">
          <span className="text-sm text-white/70">{durationMinutes} {t("min")}</span>
          <span className="text-xl font-medium">{formatCurrency(priceMinorUnits / 100, currency, locale)}</span>
        </div>
      </div>

      <div className="divide-y divide-line rounded-2xl bg-white px-4">
        {rows.map((row) => (
          <div className="flex min-h-[68px] items-center gap-3 py-3" key={row.label}>
            <span className="w-24 shrink-0 text-xs text-muted">{t(row.label)}</span>
            <span className="min-w-0 flex-1 text-sm font-medium text-ink">{row.value}</span>
            <button
              aria-label={`${t("Edit")} ${t(row.label)}`}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
              onClick={() => onEdit(row.step)}
              type="button"
            >
              <IconPencil aria-hidden="true" size={17} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-ink">{t("Send reminder to client")}</span>
          <span className="mt-0.5 block text-xs text-muted">{t("WhatsApp reminder preference")}</span>
        </span>
        <Switch
          checked={sendReminder}
          label={t("Send reminder to client")}
          onCheckedChange={onSendReminderChange}
        />
      </div>
    </section>
  );
}
