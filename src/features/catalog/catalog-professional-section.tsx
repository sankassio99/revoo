"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatNumber } from "@/lib/i18n/format";
import { useCatalogMutation } from "@/features/catalog/use-catalog-mutation";
import type { ProfessionalItem, ServiceItem } from "@/features/catalog/catalog.types";
import { MoreHorizontalIcon, UserIcon } from "lucide-react";

export function CatalogProfessionalSection({
  tenantId,
  services,
  professionals,
  currentUserName,
  owner,
  onboarding = false,
  onBusyChange,
  onSaved,
}: {
  tenantId: string;
  services: ServiceItem[];
  professionals: ProfessionalItem[];
  currentUserName?: string;
  owner: boolean;
  onboarding?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onSaved?: (professionalName: string) => void;
}) {
  const { locale } = useLanguage();
  const { busy, error, message, save, setError } = useCatalogMutation(tenantId, onBusyChange);
  const [professionalName, setProfessionalName] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<ProfessionalItem | null>(null);
  const [formVisible, setFormVisible] = useState(false);

  async function submitProfessional(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = { name: professionalName, serviceIds };
    const saved = await save(
      editing ? "PATCH" : "POST",
      editing
        ? { kind: "professional", id: editing.id, value }
        : { kind: "professional", value },
    );
    if (saved) {
      closeForm();
      onSaved?.(value.name);
    }
  }

  function closeForm() {
    setFormVisible(false);
    setEditing(null);
    setProfessionalName("");
    setServiceIds([]);
  }

  function startCreate() {
    setError("");
    setEditing(null);
    setProfessionalName("");
    setServiceIds([]);
    setFormVisible(true);
  }

  function startEdit(professional: ProfessionalItem) {
    setEditing(professional);
    setProfessionalName(professional.name);
    setServiceIds(professional.serviceIds);
    setError("");
    setFormVisible(true);
  }

  function toggleProfessionalStatus(professional: ProfessionalItem) {
    void save("PATCH", {
      kind: "professional",
      id: professional.id,
      value: { status: professional.status === "active" ? "inactive" : "active" },
    }).then((saved) => {
      if (saved) onSaved?.(professional.name);
    });
  }

  const activeServices = services.filter((service) => service.status === "active");

  return (
    <Dialog
      open={formVisible}
      onOpenChange={(open) => {
        if (open) setFormVisible(true);
        else closeForm();
      }}
    >
      <section aria-labelledby="professionals-heading" className="min-w-0">
        <div className="flex items-end justify-between gap-3 pb-4">
          {!onboarding && (
            <div>
              <h2 className="mt-2 text-xl font-medium tracking-[-0.05em] text-ink" id="professionals-heading">{translate(locale, "Professionals")}</h2>
            </div>
          )}
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted">
              {formatNumber(onboarding
                ? professionals.filter((professional) => professional.status === "active").length
                : professionals.length, locale)}{" "}
              {translate(locale, onboarding ? "active" : "total")}
            </span>
            {owner && !formVisible && (
              <Button onClick={startCreate} size="sm" type="button" variant="accent">
                {translate(locale, "Add professional")}
              </Button>
            )}
          </div>
        </div>

        <ul className="grid min-w-0 gap-3 pt-2">
          {professionals.map((professional) => {
            const names = professional.serviceIds
              .map((serviceId) => services.find((service) => service.id === serviceId)?.name)
              .filter((name): name is string => Boolean(name));
            return (
              <li
                className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-4"
                key={professional.id}
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                  {professional.name.trim().slice(0, 2).toLocaleUpperCase(locale)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="wrap-break-word text-sm font-medium text-ink">{professional.name}</p>
                  <p className="mt-1 wrap-break-word text-xs text-muted">{names.join(", ") || translate(locale, "No services")}</p>
                </div>
                <Badge variant={professional.status === "active" ? "secondary" : "outline"}>
                  {translate(locale, professional.status)}
                </Badge>
                <div className="hidden shrink-0 items-center gap-1 sm:flex">
                  {owner && (
                    <Button onClick={() => startEdit(professional)} size="sm" type="button" variant="ghost">
                      {translate(locale, "Edit")}
                    </Button>
                  )}
                  <Button
                    aria-label={`${translate(locale, professional.status === "active" ? "Deactivate" : "Activate")} ${professional.name}`}
                    disabled={busy}
                    onClick={() => toggleProfessionalStatus(professional)}
                    size="icon-sm"
                    variant="ghost"
                  >
                    <span aria-hidden="true">{professional.status === "active" ? "×" : "+"}</span>
                  </Button>
                </div>
                <div className="sm:hidden">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          aria-label={`${translate(locale, "More actions")} ${professional.name}`}
                          disabled={busy}
                          size="icon-sm"
                          type="button"
                          variant="ghost"
                        />
                      }
                    >
                      <MoreHorizontalIcon aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {owner && (
                        <DropdownMenuItem onClick={() => startEdit(professional)}>
                          {translate(locale, "Edit")}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        disabled={busy}
                        onClick={() => toggleProfessionalStatus(professional)}
                      >
                        {translate(locale, professional.status === "active" ? "Deactivate" : "Activate")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            );
          })}
        </ul>

        {owner && formVisible && (
          <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{translate(locale, editing ? "Edit professional" : "Add a professional")}</DialogTitle>
            </DialogHeader>
            <form onSubmit={submitProfessional}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="onboarding-professional-name">{translate(locale, "Professional name")}</FieldLabel>
                  <Input
                    id="onboarding-professional-name"
                    maxLength={100}
                    minLength={2}
                    onChange={(event) => setProfessionalName(event.target.value)}
                    required
                    value={professionalName}
                    variant="outlined"
                  />
                </Field>
                {onboarding && currentUserName?.trim() && (
                  <Button
                    className="w-fit"
                    leftIcon={<span aria-hidden="true">♙</span>}
                    onClick={() => setProfessionalName(currentUserName.trim())}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {translate(locale, "That's me")}
                  </Button>
                )}
                <FieldSet>
                  <FieldLegend>{translate(locale, "Services they can perform")}</FieldLegend>
                  {activeServices.length ? (
                    <ToggleGroup
                      aria-label={translate(locale, "Services they can perform")}
                      className="flex flex-wrap gap-2"
                      multiple
                      onValueChange={setServiceIds}
                      value={serviceIds}
                    >
                      {activeServices.map((service) => (
                        <ToggleGroupItem
                          className="rounded-full bg-white px-4 text-xs aria-pressed:bg-leaf hover:bg-leaf/10"
                          key={service.id}
                          type="button"
                          value={service.id}
                          variant="outline"
                        >
                          {service.name}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  ) : (
                    <p className="text-xs text-muted">{translate(locale, "Create an active service first.")}</p>
                  )}
                </FieldSet>
              </FieldGroup>
              <DialogFooter>
                <Button disabled={busy} onClick={closeForm} type="button" variant="ghost">
                  {translate(locale, "Cancel")}
                </Button>
                <Button disabled={busy || !activeServices.length || !serviceIds.length} leftIcon={<span aria-hidden="true">+</span>} type="submit" variant="accent">
                  {translate(locale, busy
                    ? "Saving…"
                    : editing
                      ? "Save professional"
                      : onboarding && professionals.some((professional) => professional.status === "active")
                        ? "Add"
                        : "Add")}
                </Button>
              </DialogFooter>
            </form>
            {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
          </DialogContent>
        )}
        {message && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
      </section>
    </Dialog>
  );
}
