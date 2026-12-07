"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { IconCheck, IconSparkles } from "@tabler/icons-react";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCurrency } from "@/lib/i18n/format";
import type {
  AppointmentAvailability,
  AppointmentAvailabilityLoader,
  AppointmentProfessionalOption,
  AppointmentServiceOption,
} from "@/features/appointments/appointment-flow.types";

function timeDistance(first: string, second: string) {
  const [firstHour, firstMinute] = first.split(":").map(Number);
  const [secondHour, secondMinute] = second.split(":").map(Number);
  return Math.abs(firstHour * 60 + firstMinute - secondHour * 60 - secondMinute);
}

export function AppointmentServiceStep({
  tenantId,
  date,
  time,
  professional,
  services,
  selectedServiceIds,
  availabilityEpoch,
  loadAvailability,
  currency,
  onToggleService,
  onTimeChange,
  onTimeUnavailable,
  onCanContinue,
}: {
  tenantId: string;
  date: string;
  time: string;
  professional: AppointmentProfessionalOption | null;
  services: AppointmentServiceOption[];
  selectedServiceIds: string[];
  availabilityEpoch: number;
  loadAvailability: AppointmentAvailabilityLoader;
  currency: string;
  onToggleService: (serviceId: string) => void;
  onTimeChange: (time: string) => void;
  onTimeUnavailable?: () => void;
  onCanContinue: (canContinue: boolean) => void;
}) {
  const { locale } = useLanguage();
  const t = useCallback((text: string) => translate(locale, text), [locale]);
  const [availabilityState, setAvailabilityState] = useState<{
    key: string;
    value: AppointmentAvailability | null;
    error: string;
  } | null>(null);
  const selectedServices = useMemo(
    () => services.filter((service) => selectedServiceIds.includes(service.id)),
    [services, selectedServiceIds],
  );
  const compatibleServices = professional
    ? services.filter((service) => professional.serviceIds.includes(service.id))
    : [];
  const durationMinutes = selectedServices.reduce((total, service) => total + service.durationMinutes, 0);
  const priceMinorUnits = selectedServices.reduce((total, service) => total + service.priceMinorUnits, 0);
  const professionalId = professional?.id ?? "";
  const requestKey = selectedServiceIds.length && professionalId
    ? `${tenantId}:${date}:${professionalId}:${selectedServiceIds.join(",")}:${availabilityEpoch}`
    : "";
  const loading = Boolean(requestKey) && availabilityState?.key !== requestKey;
  const availability = availabilityState?.key === requestKey ? availabilityState.value : null;
  const error = availabilityState?.key === requestKey ? availabilityState.error : "";

  useEffect(() => {
    if (!requestKey || !professionalId) return;
    const controller = new AbortController();
    void loadAvailability(
      tenantId,
      {
        startDate: date,
        endDate: date,
        professionalId,
        serviceIds: selectedServiceIds,
      },
      controller.signal,
    )
      .then((result) => setAvailabilityState({ key: requestKey, value: result, error: "" }))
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
  }, [tenantId, date, professionalId, selectedServiceIds, availabilityEpoch, requestKey, loadAvailability, t]);

  const availableTimes = availability?.days.find((day) => day.date === date)?.availableTimes ?? [];
  const fits = availableTimes.includes(time);
  const suggestions = fits || !time
    ? []
    : [...availableTimes]
        .sort((left, right) => timeDistance(left, time) - timeDistance(right, time))
        .slice(0, 3);
  const canContinue =
    selectedServiceIds.length > 0 &&
    selectedServices.length === selectedServiceIds.length &&
    !loading &&
    !error &&
    fits;

  useEffect(() => onCanContinue(canContinue), [canContinue, onCanContinue]);

  useEffect(() => {
    if (selectedServiceIds.length && !loading && !error && !fits) onTimeUnavailable?.();
  }, [selectedServiceIds.length, loading, error, fits, onTimeUnavailable]);

  return (
    <section aria-labelledby="appointment-service-title" className="grid gap-4">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-service-title">{t("What will you do?")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Choose more than one if needed.")}</p>
      </div>
      <div className="grid gap-2">
        {compatibleServices.map((service) => {
          const selected = selectedServiceIds.includes(service.id);
          return (
            <button
              aria-pressed={selected}
              className={`flex min-h-[62px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                selected ? "border-brand bg-white" : "border-transparent bg-white hover:border-line"
              }`}
              key={service.id}
              onClick={() => onToggleService(service.id)}
              type="button"
            >
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${selected ? "bg-[#e8f2b5] text-ink" : "bg-brand-soft text-brand"}`}>
                <IconSparkles aria-hidden="true" size={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{service.name}</span>
                <span className="mt-1 block text-xs text-muted">{service.durationMinutes} {t("min")}</span>
              </span>
              <span className="text-sm font-medium text-ink">{formatCurrency(service.priceMinorUnits / 100, currency, locale)}</span>
              <span className={`grid size-7 shrink-0 place-items-center rounded-full border ${
                selected ? "border-brand bg-brand text-white" : "border-line text-transparent"
              }`}>
                {selected && <IconCheck aria-hidden="true" size={15} />}
              </span>
            </button>
          );
        })}
        {!compatibleServices.length && (
          <p className="rounded-xl bg-white p-4 text-sm text-muted">{t("This professional has no active services available for booking.")}</p>
        )}
      </div>

      {selectedServiceIds.length > 0 && !loading && !error && !fits && (
        <div className="grid gap-3 rounded-2xl bg-warning-soft p-4">
          <p className="text-sm font-medium text-ink">{t("These services do not fit at the selected time.")}</p>
          {suggestions.length > 0 ? (
            <>
              <p className="text-xs text-muted">{t("Try one of these nearby times.")}</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <button
                    className="min-h-10 rounded-full bg-white px-4 text-sm font-medium text-ink"
                    key={suggestion}
                    onClick={() => onTimeChange(suggestion)}
                    type="button"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted">{t("No nearby times can fit this service duration. Choose another time.")}</p>
          )}
        </div>
      )}
      {loading && <p aria-live="polite" className="text-sm text-muted">{t("Checking service duration…")}</p>}
      {error && <p aria-live="polite" className="rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}

      <p className="sr-only" aria-live="polite">
        {durationMinutes} {t("min")} · {formatCurrency(priceMinorUnits / 100, currency, locale)}
      </p>
    </section>
  );
}
