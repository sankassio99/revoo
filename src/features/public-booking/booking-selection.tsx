"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { IconArrowLeft, IconArrowRight, IconCheck, IconX } from "@tabler/icons-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AppointmentDateStep } from "@/features/appointments/appointment-date-step";
import { AppointmentServiceStep } from "@/features/appointments/appointment-service-step";
import { AppointmentTimeStep } from "@/features/appointments/appointment-time-step";
import { formatCalendarDate } from "@/features/appointments/appointment-flow.utils";
import type { AppointmentFlowStep, AppointmentProfessionalOption, AppointmentServiceOption } from "@/features/appointments/appointment-flow.types";
import { useLanguage } from "@/features/i18n/language-provider";
import { LanguageSelector } from "@/features/i18n/language-selector";
import { ClientIdentification } from "@/features/public-booking/client-identification";
import { BookingConfirmation, type PublicBookingConfirmation } from "@/features/public-booking/booking-confirmation";
import { fetchPublicAppointmentAvailability } from "@/features/public-booking/public-availability.loader";
import type { PublicBookingOptions } from "@/features/public-booking/public-booking.types";
import { formatCurrency, formatDate, formatNumber } from "@/lib/i18n/format";
import { translate } from "@/lib/i18n/messages";

type BookingStep = "professional" | AppointmentFlowStep;
type Selection = { professionalId: string; serviceIds: string[]; date: string; time: string };
type Client = { id: string; name: string; email: string };

const steps: BookingStep[] = ["professional", "date", "time", "service", "client", "confirm"];
const labels: Record<BookingStep, string> = {
  professional: "Professional",
  date: "Date",
  time: "Time",
  service: "Service",
  client: "Client",
  confirm: "Confirm",
  complete: "Appointment confirmed",
};

function localToday(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function stepIndex(step: BookingStep) {
  return steps.indexOf(step);
}

export function BookingSelection({
  tenantId,
  options,
  onExit,
}: {
  tenantId: string;
  options: PublicBookingOptions;
  onExit: () => void;
}) {
  const { locale } = useLanguage();
  const t = useCallback((text: string) => translate(locale, text), [locale]);
  const today = useMemo(() => localToday(options.workspace.timeZone), [options.workspace.timeZone]);
  const storageKey = `revoo-public-booking-selection:${tenantId}`;
  const [selection, setSelection] = useState<Selection>({ professionalId: "", serviceIds: [], date: today, time: "" });
  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState<BookingStep>("professional");
  const [stepCanContinue, setStepCanContinue] = useState(false);
  const [availabilityEpoch, setAvailabilityEpoch] = useState(0);
  const [client, setClient] = useState<Client | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<PublicBookingConfirmation | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const candidate = JSON.parse(saved) as Partial<Selection>;
        const professional = options.professionals.find((item) => item.id === candidate.professionalId);
        const serviceIds = Array.isArray(candidate.serviceIds)
          ? candidate.serviceIds.filter((id): id is string =>
              typeof id === "string" &&
              options.services.some((service) => service.id === id) &&
              professional?.serviceIds.includes(id) === true,
            )
          : [];
        const date = typeof candidate.date === "string" && candidate.date >= today ? candidate.date : today;
        setSelection({
          professionalId: professional?.id ?? "",
          serviceIds,
          date,
          time: typeof candidate.time === "string" ? candidate.time : "",
        });
      }
    } catch {
      sessionStorage.removeItem(storageKey);
    }
    setHydrated(true);
  }, [storageKey, options.professionals, options.services, today]);

  useEffect(() => {
    if (hydrated) sessionStorage.setItem(storageKey, JSON.stringify(selection));
  }, [hydrated, selection, storageKey]);

  const selectedProfessional = options.professionals.find((professional) => professional.id === selection.professionalId);
  const bookableProfessionals = options.professionals.filter((professional) =>
    professional.serviceIds.some((id) => options.services.some((service) => service.id === id)),
  );
  const selectedServices = options.services.filter((service) => selection.serviceIds.includes(service.id));
  const serviceOptions = options.services as AppointmentServiceOption[];
  const professionalOptions = options.professionals as AppointmentProfessionalOption[];
  const durationMinutes = selectedServices.reduce((total, service) => total + service.durationMinutes, 0);
  const priceMinorUnits = selectedServices.reduce((total, service) => total + service.priceMinorUnits, 0);
  const displayDate = formatDate(new Date(`${selection.date}T00:00:00.000Z`), locale, { dateStyle: "medium", timeZone: "UTC" });

  const updateCanContinue = useCallback((canContinue: boolean) => setStepCanContinue(canContinue), []);
  const ignoreProfessionalChange = useCallback(() => undefined, []);
  const goTo = useCallback((next: BookingStep) => {
    setError("");
    setStepCanContinue(
      (next === "professional" && Boolean(selection.professionalId)) ||
      (next === "client" && Boolean(client)),
    );
    setStep(next);
  }, [client, selection.professionalId]);

  const chooseProfessional = useCallback((professionalId: string) => {
    const professional = options.professionals.find((item) => item.id === professionalId);
    setSelection((current) => ({
      ...current,
      professionalId,
      serviceIds: current.serviceIds.filter((id) => professional?.serviceIds.includes(id)),
      time: "",
    }));
    setStepCanContinue(true);
  }, [options.professionals]);

  const chooseDate = useCallback((date: string) => {
    setSelection((current) => ({ ...current, date, time: "" }));
  }, []);

  const chooseTime = useCallback((date: string, time: string) => {
    setSelection((current) => ({ ...current, date, time }));
    setError("");
  }, []);

  const toggleService = useCallback((serviceId: string) => {
    setSelection((current) => ({
      ...current,
      serviceIds: current.serviceIds.includes(serviceId)
        ? current.serviceIds.filter((id) => id !== serviceId)
        : [...current.serviceIds, serviceId],
    }));
  }, []);

  const timeNoLongerFits = useCallback(() => {
    setSelection((current) => ({ ...current, time: "" }));
    goTo("time");
    setError(t("These services do not fit at the selected time. Choose another available time."));
  }, [goTo, t]);

  const clientReady = useCallback((value: Client | null) => {
    setClient(value);
    setStepCanContinue(Boolean(value));
  }, []);

  const continueFlow = useCallback(() => {
    if (!stepCanContinue) return;
    const next = steps[stepIndex(step) + 1];
    if (next) goTo(next);
  }, [goTo, step, stepCanContinue]);

  async function confirmBooking() {
    if (!client || !selectedProfessional || !selection.time || !selection.serviceIds.length) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/public/workspaces/${encodeURIComponent(tenantId)}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: client.email,
          professionalId: selection.professionalId,
          serviceIds: selection.serviceIds,
          localStart: `${selection.date}T${selection.time}`,
        }),
      });
      const result = await response.json() as { appointment?: PublicBookingConfirmation; error?: string };
      if (response.status === 409) {
        setSelection((current) => ({ ...current, time: "" }));
        setAvailabilityEpoch((epoch) => epoch + 1);
        goTo("time");
        setError(t("That time was just taken. Choose another available time; your other choices are saved."));
        return;
      }
      if (!response.ok || !result.appointment) throw new Error(result.error ?? "We could not confirm this appointment.");
      setConfirmation(result.appointment);
      sessionStorage.removeItem(storageKey);
    } catch (cause) {
      setError(t(cause instanceof Error ? cause.message : "We could not confirm this appointment."));
    } finally {
      setBusy(false);
    }
  }

  function completedValue(item: BookingStep) {
    if (item === "professional") return selectedProfessional?.name ?? "";
    if (item === "date") return formatCalendarDate(selection.date, locale, { day: "numeric", month: "short" });
    if (item === "time") return selection.time;
    if (item === "service") return selectedServices.map((service) => service.name).join(", ");
    if (item === "client") return client?.name ?? "";
    return "";
  }

  const stepSummary = step === "professional"
    ? `${t("Continue")} · ${selectedProfessional?.name ?? t("Choose a professional")}`
    : step === "date"
      ? `${t("Continue")} · ${formatCalendarDate(selection.date, locale, { day: "numeric", month: "short" })}`
      : step === "time"
        ? `${t("Continue")} · ${selection.time || t("Choose a time")}`
        : step === "service"
          ? `${t("Continue")} · ${durationMinutes} ${t("min")} · ${formatCurrency(priceMinorUnits / 100, options.workspace.currency, locale)}`
          : `${t("Continue")} · ${client?.name ?? t("Client details")}`;

  if (confirmation) {
    return (
      <main className="min-h-dvh bg-[#f5f4f0] px-4 py-8 sm:px-7 sm:py-12">
        <div className="mx-auto grid max-w-2xl gap-5">
          <BookingConfirmation appointment={confirmation} currency={options.workspace.currency} />
          <Button className="w-full" onClick={onExit} variant="accent">{t("Back to studio")}</Button>
        </div>
      </main>
    );
  }

  const currentIndex = stepIndex(step);
  return (
    <main className="fixed inset-0 flex min-h-0 flex-col bg-[#f5f4f0] text-ink">
      <header className="shrink-0 border-b border-line/70 bg-[#f5f4f0] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-7">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            aria-label={step === "professional" ? t("Back to studio") : t("Go back")}
            className="grid size-11 shrink-0 place-items-center rounded-full border border-brand/70 bg-white text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            onClick={() => step === "professional" ? onExit() : goTo(steps[Math.max(0, currentIndex - 1)] ?? "professional")}
            type="button"
          >
            {step === "professional" ? <IconX aria-hidden="true" size={19} /> : <IconArrowLeft aria-hidden="true" size={19} />}
          </button>
          <h1 className="min-w-0 flex-1 text-left text-lg font-semibold tracking-[-0.03em]">{t("New appointment")}</h1>
          <LanguageSelector className="shrink-0" />
        </div>
        <nav aria-label={t("Appointment steps")} className="flex justify-center mx-auto mt-3">
          <ol className="flex flex-wrap items-center gap-1.5">
            {steps.map((item, index) => {
              const completed = index < currentIndex;
              const current = item === step;
              const value = completedValue(item);
              return (
                <li className="flex items-center gap-1.5" key={item}>
                  {index > 0 && <span aria-hidden="true" className="text-xs text-muted/45">›</span>}
                  {completed ? (
                    <button
                      aria-label={`${t("Edit")} ${t(labels[item])}`}
                      className="inline-flex min-h-8 max-w-28 items-center gap-1 rounded-full border border-line/70 bg-white px-2.5 text-[11px] font-medium text-ink"
                      onClick={() => goTo(item)}
                      type="button"
                    >
                      <IconCheck aria-hidden="true" className="shrink-0 text-brand" size={13} />
                      <span className="truncate">{value || t(labels[item])}</span>
                    </button>
                  ) : (
                    <span
                      aria-current={current ? "step" : undefined}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium ${current ? "bg-brand text-white" : "text-muted/60"}`}
                    >
                      <span className={`grid size-[17px] shrink-0 place-items-center rounded-full text-[10px] ${current ? "bg-white/20 text-white" : "bg-stone-soft text-muted/70"}`}>{index + 1}</span>
                      <span>{t(labels[item])}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-32 pt-5 sm:px-7 sm:pt-7">
        <div className="mx-auto w-full max-w-2xl">
          {step === "professional" && (
            <section aria-labelledby="public-professional-title" className="grid gap-4">
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.04em]" id="public-professional-title">{t("Who would you like to see?")}</h2>
                <p className="mt-1 text-sm text-muted">{t("Choose a professional before choosing a date.")}</p>
              </div>
              {bookableProfessionals.map((professional) => (
                <button
                  aria-pressed={selection.professionalId === professional.id}
                  className={`flex min-h-[72px] items-center gap-3 rounded-2xl border px-4 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${selection.professionalId === professional.id ? "border-brand bg-white" : "border-transparent bg-white hover:border-line"}`}
                  key={professional.id}
                  onClick={() => chooseProfessional(professional.id)}
                  type="button"
                >
                  <Avatar name={professional.name} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{professional.name}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted">{t("Professional")}</span>
                  </span>
                  {selection.professionalId === professional.id && <IconCheck aria-hidden="true" className="text-brand" size={18} />}
                </button>
              ))}
              {bookableProfessionals.length === 0 && <Card className="p-4 text-sm text-muted">{t("This workspace has no bookable services or professionals at the moment. Please check again later.")}</Card>}
            </section>
          )}

          {step === "date" && selectedProfessional && (
            <AppointmentDateStep
              availabilityEpoch={availabilityEpoch}
              loadAvailability={fetchPublicAppointmentAvailability}
              onCanContinue={updateCanContinue}
              onSelectDate={chooseDate}
              professionalId={selectedProfessional.id}
              selectedDate={selection.date}
              tenantId={tenantId}
              today={today}
            />
          )}

          {step === "time" && selectedProfessional && (
            <>
              {error && <p aria-live="polite" className="mb-4 rounded-xl bg-warning-soft p-3 text-sm text-ink" role="status">{error}</p>}
              <AppointmentTimeStep
                availabilityEpoch={availabilityEpoch}
                canChangeProfessional={false}
                date={selection.date}
                loadAvailability={fetchPublicAppointmentAvailability}
                onCanContinue={updateCanContinue}
                onProfessionalChange={ignoreProfessionalChange}
                onTimeChange={chooseTime}
                professionalId={selectedProfessional.id}
                professionals={professionalOptions}
                provisional={selection.serviceIds.length === 0}
                selectedTime={selection.time}
                serviceIds={selection.serviceIds}
                tenantId={tenantId}
              />
            </>
          )}

          {step === "service" && selectedProfessional && (
            <AppointmentServiceStep
              availabilityEpoch={availabilityEpoch}
              currency={options.workspace.currency}
              date={selection.date}
              loadAvailability={fetchPublicAppointmentAvailability}
              onCanContinue={updateCanContinue}
              onTimeChange={(time) => setSelection((current) => ({ ...current, time }))}
              onTimeUnavailable={timeNoLongerFits}
              onToggleService={toggleService}
              professional={selectedProfessional}
              selectedServiceIds={selection.serviceIds}
              services={serviceOptions}
              tenantId={tenantId}
              time={selection.time}
            />
          )}

          {step === "client" && client && (
            <section aria-labelledby="public-client-summary-title" className="grid gap-4">
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.04em]" id="public-client-summary-title">{t("Client details")}</h2>
                <p className="mt-1 text-sm text-muted">{t("Review the contact details for this booking.")}</p>
              </div>
              <Card className="grid gap-3 bg-white p-4">
                <div><p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{t("Name")}</p><p className="mt-1 text-sm font-medium">{client.name}</p></div>
                <div><p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{t("Email address")}</p><p className="mt-1 break-all text-sm">{client.email}</p></div>
              </Card>
              <button
                className="min-h-10 justify-self-start text-sm font-medium text-brand underline underline-offset-4"
                onClick={() => { setClient(null); setStepCanContinue(false); }}
                type="button"
              >
                {t("Edit email")}
              </button>
            </section>
          )}
          {step === "client" && !client && <ClientIdentification onReady={clientReady} tenantId={tenantId} />}

          {step === "confirm" && client && selectedProfessional && (
            <section aria-labelledby="public-review-title" className="grid gap-4">
              <div>
                <h2 className="text-2xl font-medium tracking-[-0.04em]" id="public-review-title">{t("Is everything right?")}</h2>
                <p className="mt-1 text-sm text-muted">{t("Take a moment to review the appointment.")}</p>
              </div>
              <Card className="bg-ink p-5 text-white sm:p-6">
                <span className="rounded-full bg-[#e8f2b5] px-3 py-1 text-[11px] font-semibold text-ink">{displayDate}</span>
                <p className="mt-4 text-3xl font-semibold tracking-[-0.04em]">{selection.time}</p>
                <div className="mt-4 flex justify-between border-t border-white/15 pt-4">
                  <span className="text-sm text-white/70">{t("Total")}</span>
                  <span className="text-xl font-semibold">{formatCurrency(priceMinorUnits / 100, options.workspace.currency, locale)}</span>
                </div>
              </Card>
              {[
                { label: "Professional", value: selectedProfessional.name, step: "professional" as const },
                { label: "Date and time", value: `${displayDate} · ${selection.time}`, step: "time" as const },
                { label: "Service", value: selectedServices.map((service) => service.name).join(", "), step: "service" as const },
                { label: "Client", value: client.name, step: "client" as const },
              ].map((row) => (
                <div className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-white px-4 py-3" key={row.label}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">{t(row.label)}</span>
                    <span className="mt-0.5 block truncate text-sm font-medium">{row.value}</span>
                  </span>
                  <button aria-label={`${t("Edit")} ${t(row.label)}`} className="min-h-9 rounded-full bg-[#f5f4f0] px-3 text-xs font-medium text-brand focus-visible:outline-2 focus-visible:outline-brand" onClick={() => goTo(row.step)} type="button">{t("Edit")}</button>
                </div>
              ))}
              <Card className="grid gap-2 bg-white p-4">
                <div className="flex justify-between gap-4 text-sm"><span className="text-muted">{t("Date and time")}</span><span>{displayDate} · {selection.time}</span></div>
                <div className="flex justify-between gap-4 text-sm"><span className="text-muted">{t("Time zone")}</span><span>{options.workspace.timeZone}</span></div>
                <div className="flex justify-between gap-4 text-sm"><span className="text-muted">{t("Duration")}</span><span>{formatNumber(durationMinutes, locale)} {t("min")}</span></div>
                <div className="flex justify-between gap-4 text-sm"><span className="text-muted">{t("Email address")}</span><span className="truncate">{client.email}</span></div>
              </Card>
            </section>
          )}
        </div>
      </div>

      {step !== "confirm" && (
        <footer className="fixed inset-x-0 bottom-0 z-[60] border-t border-line/70 bg-[#f5f4f0]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:px-7">
          <div className="mx-auto max-w-2xl">
            <Button
              className="flex h-12 w-full items-center justify-between rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-ink/90 disabled:bg-ink/40"
              disabled={!stepCanContinue || busy}
              onClick={continueFlow}
            >
              <span>{stepSummary}</span>
              <IconArrowRight aria-hidden="true" size={18} />
            </Button>
          </div>
        </footer>
      )}
      {step === "confirm" && (
        <footer className="fixed inset-x-0 bottom-0 z-[60] border-t border-line/70 bg-[#f5f4f0]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:px-7">
          <div className="mx-auto grid max-w-2xl grid-cols-[auto_1fr] gap-3">
            <Button aria-label={t("Go back")} className="size-12" onClick={() => goTo("client")} variant="outline"><IconArrowLeft aria-hidden="true" size={18} /></Button>
            <Button className="h-12 w-full justify-between rounded-full" disabled={busy} loading={busy} onClick={() => void confirmBooking()} variant="accent">
              <span>{t(busy ? "Confirming…" : "Confirm appointment")}</span>
              <IconCheck aria-hidden="true" size={18} />
            </Button>
          </div>
        </footer>
      )}
      {error && step !== "time" && <p aria-live="polite" className="sr-only" role="alert">{error}</p>}
    </main>
  );
}
