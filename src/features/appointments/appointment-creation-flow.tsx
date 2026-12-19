"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconArrowRight, IconCheck, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { fetchAppointmentAvailability, formatCalendarDate } from "@/features/appointments/appointment-flow.utils";
import { AppointmentDateStep } from "@/features/appointments/appointment-date-step";
import { AppointmentTimeStep } from "@/features/appointments/appointment-time-step";
import { AppointmentClientStep } from "@/features/appointments/appointment-client-step";
import { AppointmentServiceStep } from "@/features/appointments/appointment-service-step";
import { AppointmentConfirmStep } from "@/features/appointments/appointment-confirm-step";
import { AppointmentCompleteStep } from "@/features/appointments/appointment-complete-step";
import { PublicProfessionalStep } from "@/features/public-booking/public-professional-step";
import type {
  AppointmentFlowClient,
  AppointmentFlowStep,
  AppointmentProfessionalOption,
  AppointmentServiceOption,
} from "@/features/appointments/appointment-flow.types";

type AppointmentCreationStep = "professional" | AppointmentFlowStep;

const standardFlowSteps: AppointmentFlowStep[] = ["date", "time", "client", "service", "confirm"];
const stepLabelKeys: Record<AppointmentCreationStep, string> = {
  professional: "Professional",
  date: "Date",
  time: "Time",
  client: "Client",
  service: "Service",
  confirm: "Confirm",
  complete: "Appointment confirmed",
};

export function AppointmentCreationFlow({
  tenantId,
  timeZone,
  currency,
  today,
  initialDate,
  initialProfessionalId,
  initialLocalStart,
  role,
  returnHref,
  services,
  professionals,
}: {
  tenantId: string;
  timeZone: string;
  currency: string;
  today: string;
  initialDate: string;
  initialProfessionalId?: string;
  initialLocalStart: string | null;
  role: "owner" | "staff";
  returnHref: string;
  services: AppointmentServiceOption[];
  professionals: AppointmentProfessionalOption[];
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const t = (text: string) => translate(locale, text);
  const flowSteps: AppointmentCreationStep[] = role === "owner"
    ? ["professional", ...standardFlowSteps]
    : standardFlowSteps;
  const stepIndex = (target: AppointmentCreationStep) => flowSteps.indexOf(target);
  const firstStep: AppointmentCreationStep = role === "owner" ? "professional" : "date";
  const soleOwnerProfessional = role === "owner" && professionals.length === 1
    ? professionals[0]?.id
    : undefined;
  const defaultProfessionalId = role === "owner"
    ? professionals.find((professional) => professional.id === initialProfessionalId)?.id ?? soleOwnerProfessional ?? ""
    : initialProfessionalId ?? "";
  const [step, setStep] = useState<AppointmentCreationStep>(
    role === "owner" ? "professional" : initialLocalStart ? "time" : "date",
  );
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedTime, setSelectedTime] = useState(initialLocalStart?.slice(11) ?? "");
  const [professionalId, setProfessionalId] = useState(defaultProfessionalId);
  const [client, setClient] = useState<AppointmentFlowClient | null>(null);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [sendReminder, setSendReminder] = useState(true);
  const [returnToConfirm, setReturnToConfirm] = useState(false);
  const [stepCanContinue, setStepCanContinue] = useState(role === "owner" && Boolean(defaultProfessionalId));
  const [availabilityEpoch, setAvailabilityEpoch] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [closeConfirmationOpen, setCloseConfirmationOpen] = useState(false);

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

  function navigateTo(target: AppointmentCreationStep, editing = false) {
    setError("");
    setStepCanContinue(
      target === "professional"
        ? Boolean(professionalId)
        : target === "client"
          ? Boolean(client)
          : false,
    );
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

  const chooseProfessional = useCallback((id: string) => {
    changeProfessional(id);
    setStepCanContinue(Boolean(id));
  }, [changeProfessional]);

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
  const stepSummary = step === "professional"
    ? `${t("Continue")} · ${selectedProfessional?.name ?? t("Choose a professional")}`
    : step === "date"
      ? `${t("Continue")} · ${formatCalendarDate(selectedDate, locale, { day: "numeric", month: "short" })}`
      : step === "time"
        ? `${t("Continue")} · ${selectedTime || t("Choose a time")}`
        : step === "client"
          ? `${t("Continue")} · ${selectedClientLabel || t("Choose a client")}`
          : step === "service"
            ? `${t("Continue")} · ${durationMinutes} ${t("min")} · ${new Intl.NumberFormat(locale, { style: "currency", currency }).format(priceMinorUnits / 100)}`
            : t("Continue");

  function completedValue(item: AppointmentCreationStep) {
    if (item === "professional") return selectedProfessional?.name ?? "";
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
    <>
      <Sheet open onOpenChange={(open) => { if (!open) closeFlow(); }}>
      <SheetContent
        className={`!inset-0 !h-[100dvh] !w-full !max-w-none !gap-0 !rounded-none !border-0 !p-0 ${step === "complete" ? "!bg-white" : "!bg-[#f5f4f0]"}`}
        showCloseButton={false}
      >
        <SheetTitle className="sr-only">{t("New appointment")}</SheetTitle>
        <SheetDescription className="sr-only">
          {t(role === "owner" ? "Book an appointment in six steps." : "Book an appointment in five steps.")}
        </SheetDescription>
        <header className={`shrink-0 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-7 ${step === "complete" ? "bg-white pb-2" : "border-b border-line/70 bg-[#f5f4f0] pb-3"}`}>
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <button
              aria-label={step === firstStep || step === "complete" ? t("Close appointment flow") : t("Go back")}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink hover:bg-surface"
              onClick={() => {
                if (step === firstStep || step === "complete") closeFlow();
                else if (returnToConfirm) navigateTo("confirm");
                else navigateTo(flowSteps[Math.max(0, stepIndex(step) - 1)]);
              }}
              type="button"
            >
              {step === firstStep || step === "complete"
                ? <IconX aria-hidden="true" size={18} />
                : <IconArrowLeft aria-hidden="true" size={18} />}
            </button>
            {step !== "complete" && <p className="min-w-0 flex-1 text-left text-lg font-semibold tracking-[-0.03em] text-ink">{t("New appointment")}</p>}
            {stepIndex(step) > stepIndex("date") && (
              <Button
                aria-label={t("Close appointment flow")}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink hover:bg-surface"
                onClick={() => setCloseConfirmationOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                <IconX aria-hidden="true" size={15} />
              </Button>
            )}
          </div>
          {step !== "complete" && (
            <nav aria-label={t("Appointment steps")} className="flex justify-center mx-auto mt-3 max-w-2xl">
              <ol className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                {flowSteps.map((item, index) => {
                  const currentIndex = stepIndex(step);
                  const completed = index < currentIndex;
                  const current = item === step;
                  const value = completed ? completedValue(item) : "";
                  return (
                    <li className="flex min-w-0 items-center gap-1.5" key={item}>
                      {index > 0 && <span aria-hidden="true" className="text-xs text-muted/45">›</span>}
                      {completed ? (
                        <button
                          className="inline-flex min-h-8 max-w-[112px] items-center gap-1 rounded-full border border-line/70 bg-white px-2.5 text-[11px] font-medium text-ink"
                          onClick={() => navigateTo(item)}
                          type="button"
                        >
                          <IconCheck aria-hidden="true" className="shrink-0 text-brand" size={13} />
                          <span className="truncate">{value || t(stepLabelKeys[item])}</span>
                        </button>
                      ) : (
                        <span
                          aria-current={current ? "step" : undefined}
                          className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium ${
                            current ? "bg-brand text-white" : "text-muted/60"
                          }`}
                        >
                          <span className={`grid size-[17px] shrink-0 place-items-center rounded-full text-[10px] ${
                            current ? "bg-white/20 text-white" : "bg-stone-soft text-muted/70"
                          }`}>{index + 1}</span>
                          <span>{t(stepLabelKeys[item])}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
        </header>

        <main className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 sm:px-7 ${step === "complete" ? "bg-white pb-8 pt-4" : "bg-[#f5f4f0] pb-28 pt-4 sm:pt-6"}`}>
          <div className="mx-auto w-full max-w-2xl">
            {step === "professional" && (
              <PublicProfessionalStep
                onSelectProfessional={chooseProfessional}
                professionals={professionals}
                selectedProfessionalId={professionalId}
              />
            )}
            {step === "date" && (
              <AppointmentDateStep
                availabilityEpoch={availabilityEpoch}
                loadAvailability={fetchAppointmentAvailability}
                onCanContinue={updateCanContinue}
                onSelectDate={changeDate}
                professionalId={role === "owner" ? professionalId : undefined}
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
                  loadAvailability={fetchAppointmentAvailability}
                  canChangeProfessional={role === "owner"}
                  date={selectedDate}
                  showNextFreeSlot={false}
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
                loadAvailability={fetchAppointmentAvailability}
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
                today={today}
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
                date={selectedDate}
                today={today}
                time={selectedTime}
                durationMinutes={durationMinutes}
                professionalName={selectedProfessional?.name ?? ""}
                serviceName={selectedServices.map((service) => service.name).join(", ")}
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
                  className="flex h-12 w-full items-center justify-between rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand/90"
                  disabled={busy || !client || !selectedProfessional || !serviceIds.length}
                  onClick={() => void confirmAppointment()}
                >
                  <span>{t(busy ? "Confirming…" : "Confirm booking")}</span>
                  <IconCheck aria-hidden="true" size={18} />
                </Button>
              ) : (
                <Button
                  className="flex h-12 w-full items-center justify-between rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-ink/90 disabled:bg-ink/40"
                  disabled={!stepCanContinue || busy}
                  onClick={continueFlow}
                >
                  <span>{stepSummary}</span>
                  <IconArrowRight aria-hidden="true" size={18} />
                </Button>
              )}
            </div>
          </footer>
        )}
      </SheetContent>
      </Sheet>
      <Dialog onOpenChange={setCloseConfirmationOpen} open={closeConfirmationOpen}>
        {closeConfirmationOpen && (
          <DialogContent backdropClassName="z-[70]" className="z-[80]">
            <DialogHeader>
              <DialogTitle>{t("Close appointment flow?")}</DialogTitle>
              <DialogDescription>{t("Your progress will be lost if you close now.")}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="flex-col-reverse sm:flex-row">
              <Button
                className="w-full sm:w-auto"
                onClick={() => setCloseConfirmationOpen(false)}
                type="button"
                variant="outline"
              >
                {t("Keep editing")}
              </Button>
              <Button
                className="w-full sm:w-auto"
                onClick={closeFlow}
                type="button"
                variant="destructive"
              >
                {t("Close")}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
