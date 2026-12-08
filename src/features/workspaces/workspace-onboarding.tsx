"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CatalogProfessionalSection } from "@/features/catalog/catalog-professional-section";
import { CatalogServiceSection } from "@/features/catalog/catalog-service-section";
import type { ProfessionalItem, ServiceItem } from "@/features/catalog/catalog.types";
import { CustomerForm } from "@/features/customers/customer-form";
import { formatNumber } from "@/lib/i18n/format";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import {
  WorkspaceInvitationForm,
  type CreatedInvitation,
} from "@/features/workspaces/workspace-invitation-form";
import { getWhatsAppShareUrl } from "@/features/workspaces/invitation-sharing";
import { WorkspaceSettingsForm } from "@/features/workspaces/workspace-settings-form";
import {
  getPublicBookingPath,
  type WorkspaceOnboardingState,
  type OnboardingStep,
} from "@/features/workspaces/workspace-onboarding.schema";
import type { WorkspaceSettingsInput } from "@/features/workspaces/workspace-settings.schema";
import { ArrowLeftIcon } from "@phosphor-icons/react";

const setupSteps = [
  "business",
  "services",
  "professionals",
  "team",
  "clients",
] as const satisfies readonly OnboardingStep[];

const stepLabels: Record<(typeof setupSteps)[number], string> = {
  business: "Business",
  services: "Services",
  professionals: "Professionals",
  team: "Team",
  clients: "Clients",
};

const stepHeadings: Record<OnboardingStep, string> = {
  business: "Tell us about your business",
  services: "What services do you offer?",
  professionals: "Who provides the services?",
  team: "Invite your team",
  clients: "Add your first client",
  done: "You're ready for bookings",
};

const stepDescriptions: Record<OnboardingStep, string> = {
  business: "Choose the name clients will see when booking.",
  services: "Add at least one service to make it bookable.",
  professionals: "Add at least one professional and choose their services.",
  team: "Invite a teammate now, or skip this step and do it later.",
  clients: "Add a client now, or skip this step and do it later.",
  done: "Share your booking page or make the first booking yourself.",
};

type InvitationSummary = {
  id: string;
  email: string;
  status: string;
  expiresAt: string | null;
  professionalId: string | null;
};

type OnboardingCustomer = {
  id: string;
  name: string;
  phone: string;
};

export function WorkspaceOnboarding({
  tenantId,
  workspaceName,
  currentUserName,
  initialState,
  initialSettings,
  initialCatalog,
  initialInvitations,
  initialCustomers,
}: {
  tenantId: string;
  workspaceName: string;
  currentUserName: string;
  initialState: WorkspaceOnboardingState;
  initialSettings: WorkspaceSettingsInput;
  initialCatalog: {
    services: ServiceItem[];
    professionals: ProfessionalItem[];
  };
  initialInvitations: InvitationSummary[];
  initialCustomers: OnboardingCustomer[];
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [state, setState] = useState(initialState);
  const [catalog, setCatalog] = useState(initialCatalog);
  const [invitations, setInvitations] = useState(initialInvitations);
  const [invitationLinks, setInvitationLinks] = useState<Record<string, string>>({});
  const [invitationFormOpen, setInvitationFormOpen] = useState(false);
  const [customers, setCustomers] = useState(initialCustomers);
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [businessName, setBusinessName] = useState(initialSettings.name);
  const [busy, setBusy] = useState(false);
  const [businessFormBusy, setBusinessFormBusy] = useState(false);
  const [recordBusyId, setRecordBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [copiedInvitationId, setCopiedInvitationId] = useState("");
  const bookingOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  const currentStep = state.currentStep;
  const activeServiceCount = catalog.services.filter((service) => service.status === "active").length;
  const activeProfessionalCount = catalog.professionals.filter((professional) => professional.status === "active").length;
  const pendingInvitationCount = invitations.filter((invitation) => invitation.status === "pending").length;
  const customerCount = customers.length;
  const canContinue =
    currentStep === "business"
      ? businessName.trim().length >= 2
      : currentStep === "services"
        ? activeServiceCount > 0
        : currentStep === "professionals"
          ? activeProfessionalCount > 0
          : currentStep === "team" || currentStep === "clients"
            ? true
            : false;
  const missingRequirement =
    currentStep === "business" && !canContinue
      ? "Add a business name before continuing."
      : currentStep === "services" && !canContinue
        ? "Add at least one service before continuing."
        : currentStep === "professionals" && !canContinue
          ? "Add at least one professional before continuing."
          : "";

  async function refreshCatalog() {
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/catalog`, {
        cache: "no-store",
      });
      const result = (await response.json()) as {
        services: ServiceItem[];
        professionals: ProfessionalItem[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Catalog could not be loaded."));
      }
      setCatalog(result);
      return result;
    } catch (loadError) {
      setError(loadError instanceof Error
        ? translate(locale, loadError.message)
        : translate(locale, "Catalog could not be loaded."));
      return null;
    }
  }

  async function updateProgress(action: {
    action: "advance";
    fromStep: OnboardingStep;
  } | {
    action: "navigate";
    step: OnboardingStep;
  } | {
    action: "skip_optional" | "dismiss";
  }) {
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/onboarding`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      });
      const result = (await response.json()) as {
        state?: WorkspaceOnboardingState | null;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Onboarding progress could not be saved."));
      }
      if (result.state) setState(result.state);
      return result.state ?? null;
    } catch (updateError) {
      setError(updateError instanceof Error
        ? translate(locale, updateError.message)
        : translate(locale, "Onboarding progress could not be saved."));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  async function continueStep(step: OnboardingStep) {
    if (step === "services") {
      setError("");
      const result = await refreshCatalog();
      if (!result) return;
      const hasActiveService = result.services.some((service) => service.status === "active");
      if (!hasActiveService) {
        setError(translate(locale, "Add at least one service before continuing."));
        return;
      }
    }
    await updateProgress({ action: "advance", fromStep: step });
  }

  async function reopenStep(step: OnboardingStep) {
    await updateProgress({ action: "navigate", step });
  }

  function addInvitation(invitation: CreatedInvitation) {
    const { invitationUrl, ...summary } = invitation;
    setInvitations((current) => [summary, ...current.filter((item) => item.id !== summary.id)]);
    setInvitationLinks((current) => ({ ...current, [summary.id]: invitationUrl }));
    setMessage(translate(locale, "Invitation created. Share this one-time link with the invited person."));
  }

  async function revokeInvitation(invitationId: string) {
    setRecordBusyId(invitationId);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/invitations`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke", invitationId }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Invitation could not be revoked."));
      }
      setInvitations((current) => current.map((invitation) =>
        invitation.id === invitationId ? { ...invitation, status: "revoked" } : invitation,
      ));
      setInvitationLinks((current) => {
        const next = { ...current };
        delete next[invitationId];
        return next;
      });
      setMessage(translate(locale, "Invitation revoked."));
    } catch (revokeError) {
      setError(revokeError instanceof Error
        ? translate(locale, revokeError.message)
        : translate(locale, "Invitation could not be revoked."));
    } finally {
      setRecordBusyId("");
    }
  }

  async function copyInvitationLink(invitationId: string, url: string) {
    setError("");
    setMessage("");
    try {
      await navigator.clipboard.writeText(url);
      setCopiedInvitationId(invitationId);
      setMessage(translate(locale, "Invitation link copied."));
    } catch {
      setCopiedInvitationId("");
      setMessage(translate(locale, "Copy the invitation link from the field below."));
    }
  }

  async function archiveCustomer(customerId: string) {
    setRecordBusyId(customerId);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        `/api/workspaces/${tenantId}/customers/${customerId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ archive: true }),
        },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Customer could not be archived."));
      }
      setCustomers((current) => current.filter((customer) => customer.id !== customerId));
      setMessage(translate(locale, "Customer archived."));
    } catch (archiveError) {
      setError(archiveError instanceof Error
        ? translate(locale, archiveError.message)
        : translate(locale, "Customer could not be archived."));
    } finally {
      setRecordBusyId("");
    }
  }

  async function skipOptionalStep() {
    await updateProgress({ action: "skip_optional" });
  }

  async function skipSetup() {
    const stateAfterDismissal = await updateProgress({ action: "dismiss" });
    if (stateAfterDismissal === null) {
      router.replace("/workspace");
      router.refresh();
    }
  }

  const stepValues: Record<(typeof setupSteps)[number], string> = {
    business: businessName,
    services: `${formatNumber(activeServiceCount, locale)} ${translate(locale, "Services")}`,
    professionals: `${formatNumber(activeProfessionalCount, locale)} ${translate(locale, "Professionals")}`,
    team: state.skippedSteps.includes("team")
      ? translate(locale, "Skipped")
      : `${formatNumber(pendingInvitationCount, locale)} ${translate(locale, "Invitations")}`,
    clients: state.skippedSteps.includes("clients")
      ? translate(locale, "Skipped")
      : `${formatNumber(customerCount, locale)} ${translate(locale, "Clients")}`,
  };
  const currentStepIndex = setupSteps.indexOf(currentStep as (typeof setupSteps)[number]);
  const previousStep = currentStepIndex > 0 ? setupSteps[currentStepIndex - 1] : null;
  const canGoBack = Boolean(
    previousStep &&
    (state.completedSteps.includes(previousStep) || state.skippedSteps.includes(previousStep as "team" | "clients")),
  );
  const continueCount =
    currentStep === "services" ? activeServiceCount
      : currentStep === "professionals" ? activeProfessionalCount
        : currentStep === "team" ? pendingInvitationCount
          : currentStep === "clients" ? customerCount
            : null;
  const continueUnit =
    currentStep === "services" ? (activeServiceCount === 1 ? "service" : "services")
      : currentStep === "professionals" ? (activeProfessionalCount === 1 ? "professional" : "professionals")
        : currentStep === "team" ? (pendingInvitationCount === 1 ? "invitation" : "invitations")
          : currentStep === "clients" ? (customerCount === 1 ? "client" : "clients")
            : null;
  const continueLabel = continueCount !== null && continueUnit
    ? translate(locale, `Continue · ${formatNumber(continueCount, locale)} ${continueUnit}`)
    : translate(locale, "Continue");
  const publicBookingPath = getPublicBookingPath(tenantId);
  const publicBookingUrl = bookingOrigin
    ? `${bookingOrigin}${publicBookingPath}`
    : publicBookingPath;

  return (
    <main className="mx-auto max-w-[760px] pb-44">
      <header className="grid gap-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {canGoBack && previousStep && (
              <Button
                aria-label={translate(locale, "Back")}
                disabled={busy}
                leftIcon={<ArrowLeftIcon/>}
                onClick={() => void reopenStep(previousStep)}
                size="icon"
                variant="outline"
              />
            )}
            <p className="text-xl font-medium ">{workspaceName}</p>
          </div>
          {currentStep !== "done" && (
            <Button
              disabled={busy || businessFormBusy}
              onClick={() => void skipSetup()}
              size="sm"
              variant="ghost"
            >
              {translate(locale, "Skip setup")}
            </Button>
          )}
        </div>

        <nav aria-label={translate(locale, "Workspace setup progress")}>
          <ol className="flex flex-wrap items-center gap-2">
            {setupSteps.map((step) => {
              const completed = state.completedSteps.includes(step);
              const skipped = (step === "team" || step === "clients") &&
                state.skippedSteps.includes(step);
              const active = step === currentStep;
              const canReopen = completed || skipped;
              const label = stepValues[step] || translate(locale, stepLabels[step]);
              return (
                <li key={step}>
                  {canReopen && !active ? (
                    <button
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-ink transition hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      disabled={busy}
                      onClick={() => void reopenStep(step)}
                      type="button"
                    >
                      <span aria-hidden="true" className="text-accent">✓</span>
                      {label}
                    </button>
                  ) : (
                    <span
                      aria-current={active ? "step" : undefined}
                      className={active
                        ? "inline-flex min-h-9 items-center rounded-full bg-accent px-4 text-xs font-medium text-white"
                        : "inline-flex min-h-9 items-center rounded-full px-3 text-xs text-muted"}
                    >
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
            <li>
              <span
                aria-current={currentStep === "done" ? "step" : undefined}
                className={currentStep === "done"
                  ? "inline-flex min-h-9 items-center rounded-full bg-accent px-4 text-xs font-medium text-white"
                  : "inline-flex min-h-9 items-center rounded-full px-3 text-xs text-muted"}
              >
                {translate(locale, "Done")}
              </span>
            </li>
          </ol>
        </nav>
      </header>

      <section className="mt-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-accent">
          {currentStep === "done"
            ? translate(locale, "All set")
            : translate(locale, `Step ${setupSteps.indexOf(currentStep as (typeof setupSteps)[number]) + 1} of ${setupSteps.length}`)}
        </p>
        <h1 className="mt-3 text-3xl font-medium tracking-[-0.05em] text-ink sm:text-4xl">
          {translate(locale, stepHeadings[currentStep])}
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
          {translate(locale, stepDescriptions[currentStep])}
        </p>

        <div className="mt-7 grid gap-5">
            {currentStep === "business" && (
              <WorkspaceSettingsForm
                formId="onboarding-business-form"
                initial={initialSettings}
                mode="onboarding"
                onNameChange={setBusinessName}
                onBusyChange={setBusinessFormBusy}
                onSaved={async () => {
                  await continueStep("business");
                }}
                owner
                tenantId={tenantId}
              />
            )}
            {currentStep === "services" && (
              <CatalogServiceSection
                currency={initialSettings.currency}
                onSaved={async () => {
                  await refreshCatalog();
                }}
                owner
                onboarding
                services={catalog.services}
                tenantId={tenantId}
              />
            )}
            {currentStep === "professionals" && (
              <CatalogProfessionalSection
                currentUserName={currentUserName}
                onSaved={async () => {
                  await refreshCatalog();
                }}
                onboarding
                owner
                professionals={catalog.professionals}
                services={catalog.services}
                tenantId={tenantId}
              />
            )}
            {currentStep === "team" && (
              <div className="grid gap-5">
                <section aria-labelledby="team-invitations-heading">
                  <div className="mb-3 flex items-end justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-medium text-ink" id="team-invitations-heading">
                        {translate(locale, "Team invitations")}
                      </h2>
                      <p className="mt-1 text-xs text-muted">
                        {formatNumber(pendingInvitationCount, locale)} {translate(locale, "pending")}
                      </p>
                    </div>
                    <Button disabled={busy} onClick={() => setInvitationFormOpen(true)} size="sm" type="button" variant="accent">
                      {translate(locale, "Create invitation")}
                    </Button>
                  </div>
                  {invitations.length ? (
                    <ul className="grid gap-3">
                      {invitations.map((invitation) => {
                        const invitationUrl = invitationLinks[invitation.id];
                        const professionalName = catalog.professionals.find(
                          (professional) => professional.id === invitation.professionalId,
                        )?.name;
                        return (
                          <li className="grid gap-3 rounded-sm p-4 bg-accent-soft" key={invitation.id}>
                            <div className="flex items-start gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-ink">{invitation.email}</p>
                                <p className="mt-1 text-xs text-muted">
                                  {professionalName ?? translate(locale, "No professional assigned")}
                                </p>
                              </div>
                              <Badge variant={invitation.status === "pending" ? "secondary" : "outline"}>
                                {translate(locale, invitation.status)}
                              </Badge>
                              {invitation.status === "pending" && (
                                <Button
                                  aria-label={`${translate(locale, "Revoke")} ${invitation.email}`}
                                  disabled={recordBusyId === invitation.id}
                                  onClick={() => void revokeInvitation(invitation.id)}
                                  size="icon-sm"
                                  variant="ghost"
                                >
                                  <span aria-hidden="true">×</span>
                                </Button>
                              )}
                            </div>
                            {invitationUrl && (
                              <div className="grid gap-2 border-t border-line pt-3">
                                <Field>
                                  <FieldLabel htmlFor={`invitation-link-${invitation.id}`}>
                                    {translate(locale, "One-time invitation link")}
                                  </FieldLabel>
                                  <Input
                                    id={`invitation-link-${invitation.id}`}
                                    onFocus={(event) => event.currentTarget.select()}
                                    readOnly
                                    value={invitationUrl}
                                  />
                                </Field>
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    onClick={() => void copyInvitationLink(invitation.id, invitationUrl)}
                                    size="sm"
                                    variant="outline"
                                  >
                                    {translate(locale, copiedInvitationId === invitation.id ? "Copied" : "Copy link")}
                                  </Button>
                                  <a
                                    className="inline-flex min-h-9 items-center rounded-full bg-forest px-4 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                    href={getWhatsAppShareUrl(
                                      invitationUrl,
                                      translate(locale, "Accept your Revoo invitation"),
                                    )}
                                    rel="noopener noreferrer"
                                    target="_blank"
                                  >
                                    {translate(locale, "Share with WhatsApp")}
                                  </a>
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="rounded-2xl py-6 text-xs text-muted">
                      {translate(locale, "No invitations have been created for this workspace.")}
                    </p>
                  )}
                </section>
                {invitationFormOpen && (
                  <Dialog open={invitationFormOpen} onOpenChange={setInvitationFormOpen}>
                    <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>{translate(locale, "Create invitation")}</DialogTitle>
                      </DialogHeader>
                      <WorkspaceInvitationForm
                        onBusyChange={setBusy}
                        onCancel={() => setInvitationFormOpen(false)}
                        onInvitationCreated={(invitation) => {
                          addInvitation(invitation);
                          setInvitationFormOpen(false);
                        }}
                        onboarding
                        professionals={catalog.professionals
                          .filter((professional) => professional.status === "active")
                          .map(({ id, name }) => ({ id, name }))}
                        tenantId={tenantId}
                      />
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            )}
            {currentStep === "clients" && (
              <div className="grid gap-5">
                <section aria-labelledby="onboarding-customers-heading">
                  <div className="mb-3 flex items-end justify-between gap-3">
                    <h2 className="text-sm font-medium text-ink" id="onboarding-customers-heading">
                      {formatNumber(customerCount, locale)} {translate(locale, "Clients")}
                    </h2>
                    <Button onClick={() => setCustomerFormOpen(true)} size="sm" type="button" variant="accent">
                      {translate(locale, "Add client")}
                    </Button>
                  </div>
                  {customers.length ? (
                    <ul className="grid gap-3">
                      {customers.map((customer) => (
                        <li className="flex items-center gap-3 rounded-2xl bg-white p-4" key={customer.id}>
                          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                            {customer.name.trim().slice(0, 2).toLocaleUpperCase(locale)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-ink">{customer.name}</p>
                            <p className="mt-1 truncate text-xs text-muted">{customer.phone}</p>
                          </div>
                          <Button
                            aria-label={`${translate(locale, "Archive customer")} ${customer.name}`}
                            disabled={recordBusyId === customer.id}
                            onClick={() => void archiveCustomer(customer.id)}
                            size="icon-sm"
                            variant="ghost"
                          >
                            <span aria-hidden="true">×</span>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="px-4 py-6 text-xs text-muted">
                      {translate(locale, "Customers you add will appear here.")}
                    </p>
                  )}
                </section>
                {customerFormOpen && (
                  <Dialog open={customerFormOpen} onOpenChange={setCustomerFormOpen}>
                    <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>{translate(locale, "Add client")}</DialogTitle>
                      </DialogHeader>
                      <CustomerForm
                        mode="onboarding"
                        onBusyChange={setBusy}
                        onCancel={() => setCustomerFormOpen(false)}
                        onSaved={(customer) => {
                          setCustomers((current) => [customer, ...current.filter((item) => item.id !== customer.id)]);
                          setMessage(translate(locale, "Customer saved."));
                          setCustomerFormOpen(false);
                        }}
                        tenantId={tenantId}
                      />
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            )}
            {currentStep === "done" && (
              <div className="grid gap-4 rounded-2xl bg-white p-4 sm:p-6">
                <Field>
                  <FieldLabel htmlFor="public-booking-link">{translate(locale, "Public booking link")}</FieldLabel>
                  <Input id="public-booking-link" readOnly value={publicBookingUrl} />
                </Field>
                <Button href={publicBookingPath} rightIcon={<span aria-hidden="true">→</span>}>
                  {translate(locale, "Make the first booking")}
                </Button>
                <Button href="/workspace" variant="outline">
                  {translate(locale, "Go to dashboard")}
                </Button>
              </div>
            )}
        </div>
      </section>

      {currentStep !== "done" && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:left-1/2 sm:right-auto sm:w-full sm:max-w-[920px] sm:-translate-x-1/2 sm:rounded-t-2xl">
          <div className="mx-auto flex max-w-[760px] items-center gap-3">
            {(currentStep === "team" || currentStep === "clients") && (
              <Button
                className="shrink-0"
                disabled={busy}
                onClick={() => void skipOptionalStep()}
                  size="sm"
                variant="outline"
              >
                {translate(locale, "Skip this step")}
              </Button>
            )}
            <div className="min-w-0 flex-1">
              {message && <p aria-live="polite" className="mb-2 text-xs text-forest">{message}</p>}
              {error && <p aria-live="assertive" className="mb-2 text-xs text-red-700">{error}</p>}
              {missingRequirement && (
                  <p className="mb-2 text-xs text-muted">{translate(locale, missingRequirement)}</p>
              )}
              <Button
                className="w-full"
                disabled={!canContinue || busy || businessFormBusy}
                form={currentStep === "business" ? "onboarding-business-form" : undefined}
                loading={busy}
                onClick={currentStep === "business" ? undefined : () => void continueStep(currentStep)}
                type={currentStep === "business" ? "submit" : "button"}
              >
                {continueLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
