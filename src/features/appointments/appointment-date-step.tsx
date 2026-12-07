"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCalendarDate, getCalendarGridStart, addCalendarDays } from "@/features/appointments/appointment-flow.utils";
import type {
  AppointmentAvailabilityDay,
  AppointmentAvailabilityLoader as AvailabilityLoader,
} from "@/features/appointments/appointment-flow.types";
import { AppointmentAvailabilityLoader } from "@/features/appointments/appointment-availability-loader";

function monthOf(value: string) {
  return value.slice(0, 7);
}

function nextSaturday(today: string) {
  const day = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  return addCalendarDays(today, (6 - day + 7) % 7);
}

export function AppointmentDateStep({
  tenantId,
  today,
  selectedDate,
  availabilityEpoch,
  professionalId,
  loadAvailability,
  onSelectDate,
  onCanContinue,
}: {
  tenantId: string;
  today: string;
  selectedDate: string;
  availabilityEpoch: number;
  professionalId?: string;
  loadAvailability: AvailabilityLoader;
  onSelectDate: (date: string) => void;
  onCanContinue: (canContinue: boolean) => void;
}) {
  const { locale } = useLanguage();
  const t = useCallback((text: string) => translate(locale, text), [locale]);
  const [month, setMonth] = useState(monthOf(selectedDate));
  const [availabilityState, setAvailabilityState] = useState<{
    key: string;
    days: Map<string, AppointmentAvailabilityDay>;
    error: string;
  } | null>(null);
  const gridStart = useMemo(() => getCalendarGridStart(month), [month]);
  const requestKey = `${tenantId}:${gridStart}:${professionalId ?? "all"}:${availabilityEpoch}`;
  const loading = availabilityState?.key !== requestKey;
  const availability = availabilityState?.key === requestKey
    ? availabilityState.days
    : new Map<string, AppointmentAvailabilityDay>();
  const error = availabilityState?.key === requestKey ? availabilityState.error : "";
  const dates = useMemo(
    () => Array.from({ length: 42 }, (_, index) => addCalendarDays(gridStart, index)),
    [gridStart],
  );
  const weekdayLabels = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
    return Array.from({ length: 7 }, (_, index) =>
      formatter.format(new Date(Date.UTC(2026, 0, 4 + index))).slice(0, 1),
    );
  }, [locale]);

  useEffect(() => {
    const controller = new AbortController();
    const endDate = addCalendarDays(gridStart, 41);
    void loadAvailability(
      tenantId,
      { startDate: gridStart, endDate, ...(professionalId ? { professionalId } : {}) },
      controller.signal,
    )
      .then((result) => {
        setAvailabilityState({
          key: requestKey,
          days: new Map(result.days.map((day) => [day.date, day])),
          error: "",
        });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setAvailabilityState({
            key: requestKey,
            days: new Map(),
            error: cause instanceof Error ? t(cause.message) : t("Availability could not be loaded."),
          });
        }
      })
    return () => controller.abort();
  }, [tenantId, gridStart, professionalId, availabilityEpoch, requestKey, loadAvailability, t]);

  const selectedAvailability = availability.get(selectedDate);
  const canContinue =
    !loading &&
    !error &&
    selectedDate >= today &&
    selectedAvailability !== undefined &&
    !selectedAvailability.fullyBooked;

  useEffect(() => onCanContinue(canContinue), [canContinue, onCanContinue]);

  function choose(date: string) {
    onSelectDate(date);
    setMonth(monthOf(date));
  }

  function changeMonth(amount: number) {
    const [year, monthNumber] = month.split("-").map(Number);
    const next = new Date(Date.UTC(year, monthNumber - 1 + amount, 1));
    setMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`);
  }

  const monthLabel = formatCalendarDate(`${month}-01`, locale, { month: "long", year: "numeric" });

  return (
    <section aria-busy={loading} aria-labelledby="appointment-date-title" className="grid gap-4">
      {loading && <AppointmentAvailabilityLoader />}
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-date-title">{t("What day?")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Choose a day. Days without availability appear in grey.")}</p>
      </div>
      <div className="flex flex-wrap gap-2" aria-label={t("Quick dates")}>
        {[
          { label: "Today", date: today },
          { label: "Tomorrow", date: addCalendarDays(today, 1) },
          { label: "Saturday", date: nextSaturday(today) },
        ].map((chip) => (
          <button
            aria-pressed={selectedDate === chip.date}
            className={`min-h-8 rounded-full px-3.5 text-xs font-medium transition ${
              selectedDate === chip.date
                ? "border border-brand bg-white text-brand"
                : "border border-transparent bg-white text-ink hover:bg-surface"
            }`}
            key={chip.label}
            onClick={() => choose(chip.date)}
            type="button"
          >
            {t(chip.label)}
          </button>
        ))}
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold capitalize text-ink">{monthLabel}</h3>
          <div className="flex gap-1">
            <button
              aria-label={t("Previous month")}
              className="grid size-8 place-items-center rounded-full bg-white text-ink hover:bg-surface"
              onClick={() => changeMonth(-1)}
              type="button"
            >
              <IconChevronLeft aria-hidden="true" size={18} />
            </button>
            <button
              aria-label={t("Next month")}
              className="grid size-8 place-items-center rounded-full bg-white text-ink hover:bg-surface"
              onClick={() => changeMonth(1)}
              type="button"
            >
              <IconChevronRight aria-hidden="true" size={18} />
            </button>
          </div>
        </div>
        <div aria-busy={loading} className="grid grid-cols-7 gap-y-1">
          {weekdayLabels.map((label, index) => (
            <span className="grid h-6 place-items-center text-[11px] font-medium text-muted" key={`${label}-${index}`}>{label}</span>
          ))}
          {dates.map((date) => {
            const dayAvailability = availability.get(date);
            const past = date < today;
            const full = dayAvailability?.fullyBooked === true;
            const disabled = past || full || loading || !dayAvailability;
            const outsideMonth = monthOf(date) !== month;
            const selected = date === selectedDate;
            return (
              <button
                aria-label={formatCalendarDate(date, locale, { dateStyle: "full" })}
                aria-pressed={selected}
                className={`mx-auto grid size-9 place-items-center rounded-full text-xs font-medium transition ${
                  disabled
                    ? "cursor-not-allowed bg-stone-soft text-muted/50"
                    : selected
                      ? "bg-brand text-white"
                      : outsideMonth
                        ? "text-muted/60 hover:bg-white"
                        : "bg-white text-ink hover:bg-brand-soft"
                }`}
                disabled={disabled}
                key={date}
                onClick={() => choose(date)}
                type="button"
              >
                {Number(date.slice(-2))}
              </button>
            );
          })}
        </div>
      </div>
      {error && <p aria-live="polite" className="rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}
    </section>
  );
}
