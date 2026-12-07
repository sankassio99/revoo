"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CatalogProfessionalSection } from "@/features/catalog/catalog-professional-section";
import { CatalogServiceSection } from "@/features/catalog/catalog-service-section";
import type { ProfessionalItem, ServiceItem } from "@/features/catalog/catalog.types";
import { CustomerForm } from "@/features/customers/customer-form";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { WorkspaceInvitationForm } from "@/features/workspaces/workspace-invitation-form";
import { WorkspaceSettingsForm } from "@/features/workspaces/workspace-settings-form";
import {
  getPublicBookingPath,
  type WorkspaceOnboardingState,
  type OnboardingStep,
} from "@/features/workspaces/workspace-onboarding.schema";
import type { WorkspaceSettingsInput } from "@/features/workspaces/workspace-settings.schema";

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

export function WorkspaceOnboarding({
  tenantId,
  workspaceName,
  initialState,
  initialSettings,
  initialCatalog,
  initialTeamValue,
  initialClientValue,
}: {
  tenantId: string;
  workspaceName: string;
  initialState: WorkspaceOnboardingState;
  initialSettings: WorkspaceSettingsInput;
  initialCatalog: {
    services: ServiceItem[];
    professionals: ProfessionalItem[];
  };
  initialTeamValue: string;
  initialClientValue: string;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [state, setState] = useState(initialState);
  const [catalog, setCatalog] = useState(initialCatalog);
  const [businessName, setBusinessName] = useState(initialSettings.name);
  const [serviceName, setServiceName] = useState(
    catalog.services.find((service) => service.status === "active")?.name ?? "",
  );
  const [professionalName, setProfessionalName] = useState(
    catalog.professionals.find((professional) => professional.status === "active")?.name ?? "",
  );
  const [hasService, setHasService] = useState(
    catalog.services.some((service) => service.status === "active"),
  );
  const [hasProfessional, setHasProfessional] = useState(
    catalog.professionals.some((professional) => professional.status === "active"),
  );
  const [teamValue, setTeamValue] = useState(initialTeamValue);
  const [clientValue, setClientValue] = useState(initialClientValue);
  const [busy, setBusy] = useState(false);
  const [businessFormBusy, setBusinessFormBusy] = useState(false);
  const [error, setError] = useState("");
  const bookingOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  const currentStep = state.currentStep;
  const canContinue =
    currentStep === "business"
      ? businessName.trim().length >= 2
      : currentStep === "services"
        ? hasService
        : currentStep === "professionals"
          ? hasProfessional
          : currentStep === "team"
            ? Boolean(teamValue)
            : currentStep === "clients"
              ? Boolean(clientValue)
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
      setHasService(result.services.some((service) => service.status === "active"));
      setHasProfessional(result.professionals.some((professional) => professional.status === "active"));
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
    services: serviceName || (hasService ? translate(locale, "Service added") : ""),
    professionals: professionalName || (hasProfessional ? translate(locale, "Professional added") : ""),
    team: teamValue || (state.skippedSteps.includes("team") ? translate(locale, "Skipped") : ""),
    clients: clientValue || (state.skippedSteps.includes("clients") ? translate(locale, "Skipped") : ""),
  };
  const publicBookingPath = getPublicBookingPath(tenantId);
  const publicBookingUrl = bookingOrigin
    ? `${bookingOrigin}${publicBookingPath}`
    : publicBookingPath;

  return (
    <main className="mx-auto max-w-3xl pb-36">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">{translate(locale, "Workspace setup")}</p>
          <h1 className="mt-2 text-3xl font-medium tracking-[-0.06em] text-ink">{workspaceName}</h1>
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
      </header>

      <Breadcrumb aria-label={translate(locale, "Workspace setup progress")}>
        <BreadcrumbList className="flex-nowrap overflow-x-auto pb-2">
          {setupSteps.map((step, index) => {
            const completed = state.completedSteps.includes(step);
            const skipped = (step === "team" || step === "clients") &&
              state.skippedSteps.includes(step);
            const canReopen = completed || skipped;
            const active = step === currentStep;
            return (
              <BreadcrumbItem className="shrink-0" key={step}>
                {index > 0 && <BreadcrumbSeparator />}
                <div className="grid gap-1">
                  {canReopen && !active ? (
                    <button
                      className="text-left text-xs font-medium text-forest underline-offset-2 hover:underline disabled:opacity-50"
                      disabled={busy}
                      onClick={() => void reopenStep(step)}
                      type="button"
                    >
                      {translate(locale, stepLabels[step])}
                    </button>
                  ) : (
                    <span
                      aria-current={active ? "step" : undefined}
                      className={`text-xs ${active ? "font-semibold text-ink" : "text-muted"}`}
                    >
                      {translate(locale, stepLabels[step])}
                    </span>
                  )}
                  {canReopen && stepValues[step] && (
                    <span className="max-w-24 truncate text-[10px] text-muted">{stepValues[step]}</span>
                  )}
                </div>
              </BreadcrumbItem>
            );
          })}
          <BreadcrumbItem className="shrink-0">
            <BreadcrumbSeparator />
            <span aria-current={currentStep === "done" ? "step" : undefined} className={`text-xs ${currentStep === "done" ? "font-semibold text-ink" : "text-muted"}`}>
              {translate(locale, "Done")}
            </span>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <Card className="mt-5">
        <CardContent className="p-5 sm:p-8">
          <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-accent">
            {currentStep === "done"
              ? translate(locale, "All set")
              : translate(locale, `Step ${setupSteps.indexOf(currentStep) + 1} of ${setupSteps.length}`)}
          </p>
          <h2 className="mt-2 text-2xl font-medium tracking-[-0.05em] text-ink">
            {translate(locale, stepHeadings[currentStep])}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {translate(locale, stepDescriptions[currentStep])}
          </p>

          <div className="mt-6">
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
                onSaved={(name) => {
                  setHasService(true);
                  setServiceName(name);
                  void refreshCatalog();
                }}
                onboarding
                owner
                services={catalog.services}
                tenantId={tenantId}
              />
            )}
            {currentStep === "professionals" && (
              <CatalogProfessionalSection
                onSaved={(name) => {
                  setHasProfessional(true);
                  setProfessionalName(name);
                  void refreshCatalog();
                }}
                onboarding
                owner
                professionals={catalog.professionals}
                services={catalog.services}
                tenantId={tenantId}
              />
            )}
            {currentStep === "team" && (
              <WorkspaceInvitationForm
                onCreated={setTeamValue}
                professionals={catalog.professionals
                  .filter((professional) => professional.status === "active")
                  .map(({ id, name }) => ({ id, name }))}
                tenantId={tenantId}
              />
            )}
            {currentStep === "clients" && (
              <CustomerForm
                mode="onboarding"
                onSaved={setClientValue}
                tenantId={tenantId}
              />
            )}
            {currentStep === "done" && (
              <div className="grid gap-4">
                <label className="grid gap-2 text-xs font-medium text-ink">
                  {translate(locale, "Public booking link")}
                  <Input readOnly value={publicBookingUrl} />
                </label>
                <Button href={publicBookingPath} rightIcon={<span aria-hidden="true">→</span>}>
                  {translate(locale, "Make the first booking")}
                </Button>
                <Button href="/workspace" variant="outline">
                  {translate(locale, "Go to dashboard")}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {currentStep !== "done" && (
        <div className="fixed inset-x-0 bottom-[68px] z-20 border-t border-line bg-paper/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur md:bottom-0 md:left-[248px]">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            {(currentStep === "team" || currentStep === "clients") && (
              <Button
                className="shrink-0"
                disabled={busy}
                onClick={() => void skipOptionalStep()}
                variant="outline"
              >
                {translate(locale, "Skip this step")}
              </Button>
            )}
            <div className="min-w-0 flex-1">
              {error && <p aria-live="assertive" className="mb-1 text-xs text-red-700">{error}</p>}
              {missingRequirement && (
                <p className="mb-1 text-xs text-muted">{translate(locale, missingRequirement)}</p>
              )}
              <Button
                className="w-full"
                disabled={!canContinue || busy || businessFormBusy}
                form={currentStep === "business" ? "onboarding-business-form" : undefined}
                loading={busy}
                onClick={currentStep === "business" ? undefined : () => void continueStep(currentStep)}
                type={currentStep === "business" ? "submit" : "button"}
              >
                {translate(locale, "Continue")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
