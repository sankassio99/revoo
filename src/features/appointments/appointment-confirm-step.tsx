"use client";

import { IconPencil, IconScissors, IconUser } from "@tabler/icons-react";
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
  today,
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
  today: string;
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
    { label: "Client", value: client.name, step: "client" as const, icon: <IconUser aria-hidden="true" size={18} />, color: "bg-[#f0e5d8] text-ink" },
    { label: "Service", value: `${selectedServices.map((service) => service.name).join(", ")} · ${durationMinutes} ${t("min")}`, step: "service" as const, icon: <IconScissors aria-hidden="true" size={18} />, color: "bg-brand-soft text-brand" },
    { label: "Professional", value: professional.name, step: "time" as const, icon: <IconUser aria-hidden="true" size={18} />, color: "bg-[#e8f2b5] text-ink" },
  ];

  return (
    <section aria-labelledby="appointment-confirm-title" className="grid gap-4">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-confirm-title">{t("Is everything right?")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Take a moment to review the appointment.")}</p>
      </div>

      <div className="rounded-3xl bg-ink p-5 text-white sm:p-6">
        <div>
          <span className="rounded-full bg-[#e8f2b5] px-3 py-1 text-[11px] font-semibold capitalize text-ink">
            {date === today ? `${t("Today")} · ` : ""}{dateLabel}
          </span>
        </div>
        <p className="mt-4 text-3xl font-semibold tracking-[-0.04em]">{time} {t("to")} {endTime}</p>
        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/15 pt-4">
          <span className="text-sm text-white/70">{t("Total")}</span>
          <span className="text-xl font-semibold">{formatCurrency(priceMinorUnits / 100, currency, locale)}</span>
        </div>
      </div>

      <div className="grid gap-2">
        {rows.map((row) => (
          <div className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-white px-3 py-2" key={row.label}>
            <span className={`grid size-9 shrink-0 place-items-center rounded-full ${row.color}`}>{row.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{t(row.label)}</span>
              <span className="mt-0.5 block truncate text-sm font-medium text-ink">{row.value}</span>
            </span>
            <button
              aria-label={`${t("Edit")} ${t(row.label)}`}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f5f4f0] text-ink hover:bg-brand-soft hover:text-brand"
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
