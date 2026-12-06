"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconCheck, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCalendarDate } from "@/features/appointments/appointment-flow.utils";
import { AppointmentDateStep } from "@/features/appointments/appointment-date-step";
import { AppointmentTimeStep } from "@/features/appointments/appointment-time-step";
import { AppointmentClientStep } from "@/features/appointments/appointment-client-step";
import { AppointmentServiceStep } from "@/features/appointments/appointment-service-step";
import { AppointmentConfirmStep } from "@/features/appointments/appointment-confirm-step";
import { AppointmentCompleteStep } from "@/features/appointments/appointment-complete-step";
import type {
  AppointmentFlowClient,
  AppointmentFlowStep,
  AppointmentProfessionalOption,
  AppointmentServiceOption,
} from "@/features/appointments/appointment-flow.types";

const flowSteps: AppointmentFlowStep[] = ["date", "time", "client", "service", "confirm"];
const stepLabelKeys: Record<AppointmentFlowStep, string> = {
  date: "Date",
  time: "Time",
  client: "Client",
  service: "Service",
  confirm: "Confirm",
  complete: "Appointment confirmed",
};

function stepIndex(step: AppointmentFlowStep) {
  return flowSteps.indexOf(step);
}

export function AppointmentCreationFlow({
  tenantId,
  timeZone,
  currency,
  today,
  initialDate,
  initialLocalStart,
  returnHref,
  services,
  professionals,
}: {
  tenantId: string;
  timeZone: string;
  currency: string;
  today: string;
  initialDate: string;
  initialLocalStart: string | null;
  returnHref: string;
  services: AppointmentServiceOption[];
  professionals: AppointmentProfessionalOption[];
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);
  const [step, setStep] = useState<AppointmentFlowStep>(initialLocalStart ? "time" : "date");
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedTime, setSelectedTime] = useState(initialLocalStart?.slice(11) ?? "");
  const [professionalId, setProfessionalId] = useState("");
  const [client, setClient] = useState<AppointmentFlowClient | null>(null);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [sendReminder, setSendReminder] = useState(true);
  const [returnToConfirm, setReturnToConfirm] = useState(false);
  const [stepCanContinue, setStepCanContinue] = useState(false);
  const [availabilityEpoch, setAvailabilityEpoch] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedServices = useMemo(
    () => services.filter((service) => serviceIds.includes(service.id)),
    [services, serviceIds],
  );
  const selectedProfessional = professionals.find((professional) => professional.id === professionalId) ?? null;
  const durationMinutes = selectedServices.reduce((total, service) => total + service.durationMinutes, 0);
  const priceMinorUnits = selectedServices.reduce((total, service) => total + service.priceMinorUnits, 0);

  const updateCanContinue = useCallback((canContinue: boolean) => {
    setStepCanContinue(canContinue);
  }, []);

  function navigateTo(target: AppointmentFlowStep, editing = false) {
    setError("");
    setStepCanContinue(false);
    setReturnToConfirm(editing);
    setStep(target);
  }

  function continueFlow() {
    if (!stepCanContinue) return;
    setError("");
    if (returnToConfirm) {
      navigateTo("confirm");
      return;
    }
    const next = flowSteps[stepIndex(step) + 1];
    if (next) navigateTo(next);
  }

  const changeProfessional = useCallback((id: string) => {
    if (professionalId && professionalId !== id) setSelectedTime("");
    setProfessionalId(id);
    setError("");
  }, [professionalId]);

  function changeDate(date: string) {
    if (date !== selectedDate) setSelectedTime("");
    setSelectedDate(date);
    setError("");
  }

  function changeTime(date: string, time: string) {
    setSelectedDate(date);
    setSelectedTime(time);
    setError("");
  }

  function toggleService(serviceId: string) {
    setServiceIds((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId],
    );
    setError("");
  }

  function repeatBooking(booking: { serviceIds: string[]; professionalId: string | null }) {
    const validServiceIds = booking.serviceIds.filter((id) =>
      services.some((service) => service.id === id),
    );
    const validProfessional = professionals.find((professional) =>
      professional.id === booking.professionalId &&
      validServiceIds.every((id) => professional.serviceIds.includes(id)),
    );
    if (validServiceIds.length) setServiceIds(validServiceIds);
    if (validProfessional) setProfessionalId(validProfessional.id);
    navigateTo("service");
  }

  async function confirmAppointment() {
    if (!client || !selectedProfessional || !serviceIds.length) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(tenantId)}/appointments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: client.id,
          serviceIds,
          professionalId: selectedProfessional.id,
          localStart: `${selectedDate}T${selectedTime}`,
          sendReminder,
        }),
      });
      const result = await response.json() as { appointment?: { id: string }; error?: string };
      if (!response.ok) {
        if (response.status === 409) {
          setAvailabilityEpoch((epoch) => epoch + 1);
          setStep("time");
          setReturnToConfirm(true);
          setStepCanContinue(false);
          setError(t("This time is no longer available. Choose another free time."));
          return;
        }
        throw new Error(result.error ?? "Appointment could not be booked.");
      }
      if (!result.appointment?.id) throw new Error("Appointment could not be booked.");
      setStep("complete");
      setReturnToConfirm(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Appointment could not be booked."));
    } finally {
      setBusy(false);
    }
  }

  const selectedClientLabel = client?.name ?? "";
  const selectedServicesLabel = selectedServices.map((service) => service.name).join(", ");
  const stepSummary = step === "date"
    ? `${t("Continue")} · ${formatCalendarDate(selectedDate, locale, { day: "numeric", month: "short" })}`
    : step === "time"
      ? `${t("Continue")} · ${selectedTime || t("Choose a time")}`
      : step === "client"
        ? `${t("Continue")} · ${selectedClientLabel || t("Choose a client")}`
        : step === "service"
          ? `${t("Continue")} · ${durationMinutes} ${t("min")} · ${new Intl.NumberFormat(locale, { style: "currency", currency }).format(priceMinorUnits / 100)}`
          : t("Continue");

  function completedValue(item: AppointmentFlowStep) {
    if (item === "date") return formatCalendarDate(selectedDate, locale, { day: "numeric", month: "short" });
    if (item === "time") return selectedTime;
    if (item === "client") return client?.name ?? "";
    if (item === "service") return selectedServicesLabel;
    return "";
  }

  function closeFlow() {
    router.replace(returnHref, { scroll: false });
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open) closeFlow(); }}>
      <SheetContent
        className="!inset-0 !h-[100dvh] !w-full !max-w-none !gap-0 !rounded-none !border-0 !bg-[#f5f4f0] !p-0"
        showCloseButton={false}
      >
        <SheetTitle className="sr-only">{t("New appointment")}</SheetTitle>
        <SheetDescription className="sr-only">{t("Book an appointment in five steps.")}</SheetDescription>
        <header className="shrink-0 border-b border-line/70 bg-[#f5f4f0] px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-7">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <button
              aria-label={t("Go back")}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
              disabled={step === "date" || step === "complete"}
              onClick={() => {
                if (returnToConfirm) navigateTo("confirm");
                else navigateTo(flowSteps[Math.max(0, stepIndex(step) - 1)]);
              }}
              type="button"
            >
              <IconArrowLeft aria-hidden="true" size={18} />
            </button>
            <p className="min-w-0 flex-1 text-center text-sm font-medium text-ink">{t("New appointment")}</p>
            <button
              aria-label={t("Close appointment flow")}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink hover:bg-surface"
              onClick={closeFlow}
              type="button"
            >
              <IconX aria-hidden="true" size={18} />
            </button>
          </div>
          {step !== "complete" && (
            <nav aria-label={t("Appointment steps")} className="mx-auto mt-4 max-w-2xl">
              <ol className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                {flowSteps.map((item, index) => {
                  const currentIndex = stepIndex(step);
                  const completed = index < currentIndex;
                  const current = item === step;
                  const value = completed ? completedValue(item) : "";
                  return (
                    <li className="flex items-center gap-2" key={item}>
                      {index > 0 && <span aria-hidden="true" className="text-xs text-muted/50">›</span>}
                      {completed ? (
                        <button
                          className="inline-flex min-h-8 items-center gap-1 text-xs text-ink"
                          onClick={() => navigateTo(item)}
                          type="button"
                        >
                          <IconCheck aria-hidden="true" className="text-brand" size={14} />
                          <span>{value || t(stepLabelKeys[item])}</span>
                        </button>
                      ) : (
                        <span
                          aria-current={current ? "step" : undefined}
                          className={`min-h-8 py-2 text-xs ${current ? "font-semibold text-brand" : "text-muted/60"}`}
                        >
                          {t(stepLabelKeys[item])}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28 pt-6 sm:px-7 sm:pt-8">
          <div className="mx-auto w-full max-w-2xl">
            {step === "date" && (
              <AppointmentDateStep
                availabilityEpoch={availabilityEpoch}
                onCanContinue={updateCanContinue}
                onSelectDate={changeDate}
                selectedDate={selectedDate}
                tenantId={tenantId}
                today={today}
              />
            )}
            {step === "time" && (
              <>
                {error && <p className="mb-4 rounded-xl bg-warning-soft p-3 text-sm text-ink" role="status">{error}</p>}
                <AppointmentTimeStep
                  availabilityEpoch={availabilityEpoch}
                  date={selectedDate}
                  onCanContinue={updateCanContinue}
                  onProfessionalChange={changeProfessional}
                  onTimeChange={changeTime}
                  professionalId={professionalId}
                  professionals={professionals}
                  selectedTime={selectedTime}
                  serviceIds={serviceIds}
                  tenantId={tenantId}
                />
              </>
            )}
            {step === "client" && (
              <AppointmentClientStep
                client={client}
                onCanContinue={updateCanContinue}
                onRepeatBooking={repeatBooking}
                onSelectClient={setClient}
                tenantId={tenantId}
                timeZone={timeZone}
              />
            )}
            {step === "service" && (
              <AppointmentServiceStep
                availabilityEpoch={availabilityEpoch}
                currency={currency}
                date={selectedDate}
                onCanContinue={updateCanContinue}
                onTimeChange={(time) => { setSelectedTime(time); setError(""); }}
                onToggleService={toggleService}
                professional={selectedProfessional}
                selectedServiceIds={serviceIds}
                services={services}
                tenantId={tenantId}
                time={selectedTime}
              />
            )}
            {step === "confirm" && client && selectedProfessional && (
              <AppointmentConfirmStep
                client={client}
                currency={currency}
                date={selectedDate}
                durationMinutes={durationMinutes}
                onEdit={(target) => navigateTo(target, true)}
                onSendReminderChange={setSendReminder}
                priceMinorUnits={priceMinorUnits}
                professional={selectedProfessional}
                selectedServices={selectedServices}
                sendReminder={sendReminder}
                time={selectedTime}
              />
            )}
            {step === "complete" && client && (
              <AppointmentCompleteStep
                client={client}
                onFinish={closeFlow}
                tenantId={tenantId}
              />
            )}
            {error && step !== "time" && <p className="mt-4 rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}
          </div>
        </main>

        {step !== "complete" && (
          <footer className="fixed inset-x-0 bottom-0 z-[60] border-t border-line/70 bg-[#f5f4f0]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl sm:px-7">
            <div className="mx-auto max-w-2xl">
              {step === "confirm" ? (
                <Button
                  className="h-12 w-full rounded-full bg-forest text-sm font-medium text-white hover:bg-[#20483b]"
                  disabled={busy || !client || !selectedProfessional || !serviceIds.length}
                  onClick={() => void confirmAppointment()}
                >
                  {t(busy ? "Confirming…" : "Confirm appointment")}
                </Button>
              ) : (
                <Button
                  className="h-12 w-full rounded-full bg-forest text-sm font-medium text-white hover:bg-[#20483b] disabled:bg-forest/40"
                  disabled={!stepCanContinue || busy}
                  onClick={continueFlow}
                >
                  {stepSummary}
                </Button>
              )}
            </div>
          </footer>
        )}
      </SheetContent>
    </Sheet>
  );
}
