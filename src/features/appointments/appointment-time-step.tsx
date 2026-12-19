"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { IconBolt, IconChevronDown, IconChevronRight, IconUser } from "@tabler/icons-react";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { addCalendarDays, formatCalendarDate } from "@/features/appointments/appointment-flow.utils";
import { AppointmentAvailabilityLoader } from "@/features/appointments/appointment-availability-loader";
import type {
  AppointmentAvailability,
  AppointmentAvailabilityLoader as AvailabilityLoader,
  AppointmentProfessionalOption,
} from "@/features/appointments/appointment-flow.types";

function minutes(value: string) {
  const [hours, mins] = value.split(":").map(Number);
  return hours * 60 + mins;
}

export function AppointmentTimeStep({
  tenantId,
  date,
  professionalId,
  professionals,
  serviceIds,
  selectedTime,
  availabilityEpoch,
  provisional = false,
  showNextFreeSlot = true,
  loadAvailability,
  canChangeProfessional,
  onProfessionalChange,
  onTimeChange,
  onCanContinue,
}: {
  tenantId: string;
  date: string;
  professionalId: string;
  professionals: AppointmentProfessionalOption[];
  serviceIds: string[];
  selectedTime: string;
  availabilityEpoch: number;
  provisional?: boolean;
  showNextFreeSlot?: boolean;
  loadAvailability: AvailabilityLoader;
  canChangeProfessional: boolean;
  onProfessionalChange: (professionalId: string) => void;
  onTimeChange: (date: string, time: string) => void;
  onCanContinue: (canContinue: boolean) => void;
}) {
  const { locale } = useLanguage();
  const t = useCallback((text: string) => translate(locale, text), [locale]);
  const [availabilityState, setAvailabilityState] = useState<{
    key: string;
    value: AppointmentAvailability | null;
    error: string;
  } | null>(null);
  const compatibleProfessionals = useMemo(
    () => professionals.filter((professional) =>
      serviceIds.every((serviceId) => professional.serviceIds.includes(serviceId)),
    ),
    [professionals, serviceIds],
  );
  const endDate = showNextFreeSlot ? addCalendarDays(date, 30) : date;
  const requestKey = `${tenantId}:${date}:${endDate}:${professionalId}:${serviceIds.join(",")}:${availabilityEpoch}`;
  const loading = availabilityState?.key !== requestKey;
  const availability = availabilityState?.key === requestKey ? availabilityState.value : null;
  const error = availabilityState?.key === requestKey ? availabilityState.error : "";

  useEffect(() => {
    const controller = new AbortController();
    void loadAvailability(
      tenantId,
      {
        startDate: date,
        endDate,
        ...(professionalId ? { professionalId } : {}),
        ...(professionalId && serviceIds.length ? { serviceIds } : {}),
      },
      controller.signal,
    )
      .then((result) => {
        setAvailabilityState({ key: requestKey, value: result, error: "" });
        if (!professionalId && result.defaultProfessionalId) {
          onProfessionalChange(result.defaultProfessionalId);
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setAvailabilityState({
            key: requestKey,
            value: null,
            error: cause instanceof Error ? t(cause.message) : t("Availability could not be loaded."),
          });
        }
      })
    return () => controller.abort();
  }, [tenantId, date, endDate, professionalId, serviceIds, availabilityEpoch, onProfessionalChange, requestKey, loadAvailability, t]);

  const day = availability?.days.find((item) => item.date === date);
  const morning = day?.availableTimes.filter((time) => minutes(time) < 12 * 60) ?? [];
  const afternoon = day?.availableTimes.filter((time) => minutes(time) >= 12 * 60) ?? [];
  const nextSlot = showNextFreeSlot
    ? availability?.days
        .flatMap((availableDay) => availableDay.availableTimes.map((time) => ({ date: availableDay.date, time })))
        .find((slot) => slot.date > date || slot.time > (selectedTime || "00:00"))
    : undefined;
  const canContinue =
    !loading &&
    !error &&
    Boolean(professionalId) &&
    Boolean(selectedTime) &&
    Boolean(day?.availableTimes.includes(selectedTime));

  useEffect(() => onCanContinue(canContinue), [canContinue, onCanContinue]);

  function renderSlots(times: string[]) {
    if (loading || !professionalId) return null;
    if (!times.length) return <p className="text-sm text-muted">{t("No free times in this period.")}</p>;
    return (
      <div className="grid grid-cols-3 gap-2">
        {times.map((time) => (
          <button
            aria-pressed={selectedTime === time && date === day?.date}
            className={`min-h-10 rounded-full border px-3 text-sm font-medium transition ${
              selectedTime === time && date === day?.date
                ? "border-brand bg-brand text-white"
                : "border-line/70 bg-white text-ink hover:border-brand/40"
            }`}
            key={time}
            onClick={() => onTimeChange(date, time)}
            type="button"
          >
            {time}
          </button>
        ))}
      </div>
    );
  }

  return (
    <section aria-busy={loading} aria-labelledby="appointment-time-title" className="grid gap-4">
      {loading && <AppointmentAvailabilityLoader />}
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-time-title">{t("What time?")}</h2>
        <p className="mt-1 text-sm text-muted">{formatCalendarDate(date, locale, { dateStyle: "full" })}</p>
      </div>
      {provisional && <p className="rounded-xl bg-brand-soft p-3 text-sm text-ink">{t("Your selected time will be checked against the service duration.")}</p>}

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{t("Only free times are shown.")}</p>
        {canChangeProfessional ? (
          <label className="relative block shrink-0" htmlFor="appointment-professional">
            <span className="sr-only">{t("Professional")}</span>
            <IconUser aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand" size={16} />
            <select
              className="h-9 max-w-[190px] appearance-none rounded-full border border-line/70 bg-white py-1 pl-8 pr-8 text-xs font-medium text-ink outline-none focus:border-brand"
              id="appointment-professional"
              onChange={(event) => onProfessionalChange(event.target.value)}
              value={professionalId}
            >
              <option value="">{t("Choose a professional")}</option>
              {compatibleProfessionals.map((professional: AppointmentProfessionalOption) => (
                <option key={professional.id} value={professional.id}>{professional.name}</option>
              ))}
            </select>
            <IconChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" size={14} />
          </label>
        ) : (
          <div
            aria-label={t("Assigned professional")}
            className="flex min-h-9 shrink-0 items-center gap-2 rounded-full border border-line/70 bg-white px-3 text-xs font-medium text-ink"
            role="group"
          >
            <IconUser aria-hidden="true" className="text-brand" size={16} />
            {professionals.find((professional) => professional.id === professionalId)?.name}
          </div>
        )}
      </div>

      {nextSlot && professionalId && (
        <button
          className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-[#e8f2b5] px-4 text-left text-sm text-ink"
          onClick={() => onTimeChange(nextSlot.date, nextSlot.time)}
          type="button"
        >
          <span className="flex min-w-0 items-center gap-3">
            <IconBolt aria-hidden="true" className="shrink-0 text-brand" size={20} />
            <span className="min-w-0">
              <span className="block font-semibold">{t("Next free slot")}</span>
            <span className="mt-0.5 block text-muted">
              {nextSlot.date === date ? "" : `${formatCalendarDate(nextSlot.date, locale, { day: "numeric", month: "short" })} · `}
              {nextSlot.time}
            </span>
            </span>
          </span>
          <IconChevronRight aria-hidden="true" className="shrink-0 text-ink" size={18} />
        </button>
      )}

      {!professionalId && (
        <p className="rounded-xl bg-white p-3 text-sm text-muted">{t("Choose a professional to see available times.")}</p>
      )}

      <div className="grid gap-4" aria-busy={loading}>
        <div className="grid gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">{t("Morning")}</h3>
          {renderSlots(morning)}
        </div>
        <div className="grid gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">{t("Afternoon")}</h3>
          {renderSlots(afternoon)}
        </div>
      </div>

      {error && <p aria-live="polite" className="rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}
      {!loading && !error && professionalId && day?.availableTimes.length === 0 && (
        <p className="text-sm text-muted">{t("There are no free times on this day. Choose another date.")}</p>
      )}
      {!loading && !error && professionalId && day && day.availableTimes.length > 0 && selectedTime && !day.availableTimes.includes(selectedTime) && (
        <p className="rounded-xl bg-warning-soft p-3 text-sm text-ink" role="status">
          {t("This time is no longer available. Choose another free time.")}
        </p>
      )}
    </section>
  );
}
