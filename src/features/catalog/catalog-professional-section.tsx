"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatNumber } from "@/lib/i18n/format";
import { useCatalogMutation } from "@/features/catalog/use-catalog-mutation";
import type { ProfessionalItem, ServiceItem } from "@/features/catalog/catalog.types";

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
  const { busy, error, message, save } = useCatalogMutation(tenantId, onBusyChange);
  const [professionalName, setProfessionalName] = useState("");
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<ProfessionalItem | null>(null);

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
      setProfessionalName("");
      setServiceIds([]);
      setEditing(null);
      onSaved?.(value.name);
    }
  }

  function startEdit(professional: ProfessionalItem) {
    setEditing(professional);
    setProfessionalName(professional.name);
    setServiceIds(professional.serviceIds);
  }

  const activeServices = services.filter((service) => service.status === "active");

  return (
    <section aria-labelledby="professionals-heading">
      <div className="flex items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-accent">{translate(locale, "The people who make it happen")}</p>
          <h2 className="mt-2 text-xl font-medium tracking-[-0.05em] text-ink" id="professionals-heading">{translate(locale, "Professionals")}</h2>
        </div>
        <span className="text-xs text-muted">
          {formatNumber(onboarding
            ? professionals.filter((professional) => professional.status === "active").length
            : professionals.length, locale)}{" "}
          {translate(locale, onboarding ? "active" : "total")}
        </span>
      </div>

      {professionals.length ? (
        <ul className={onboarding ? "grid gap-3" : "divide-y divide-line"}>
          {professionals.map((professional) => {
            const names = professional.serviceIds
              .map((serviceId) => services.find((service) => service.id === serviceId)?.name)
              .filter((name): name is string => Boolean(name));
            return (
              <li
                className={onboarding
                  ? "flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4"
                  : "flex items-center gap-3 py-4"}
                key={professional.id}
              >
                {onboarding && (
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-semibold text-accent">
                    {professional.name.trim().slice(0, 2).toLocaleUpperCase(locale)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{professional.name}</p>
                  {!onboarding && (
                    <p className="mt-1 truncate text-xs text-muted">{names.join(", ") || translate(locale, "No services")}</p>
                  )}
                </div>
                {onboarding && (
                  <div className="flex w-full flex-wrap gap-1.5 sm:pl-[52px]">
                    {names.length
                      ? names.map((name) => <Badge key={name} variant="secondary">{name}</Badge>)
                      : <Badge variant="outline">{translate(locale, "No services")}</Badge>}
                  </div>
                )}
                {onboarding && (
                  <Badge variant={professional.status === "active" ? "secondary" : "outline"}>
                    {translate(locale, professional.status)}
                  </Badge>
                )}
                {!onboarding && (
                  <Badge variant={professional.status === "active" ? "secondary" : "outline"}>
                    {translate(locale, professional.status)}
                  </Badge>
                )}
                {onboarding && (
                  <Button
                    aria-label={`${translate(locale, professional.status === "active" ? "Deactivate" : "Activate")} ${professional.name}`}
                    disabled={busy}
                    onClick={() => void save("PATCH", {
                      kind: "professional",
                      id: professional.id,
                      value: { status: professional.status === "active" ? "inactive" : "active" },
                    }).then((saved) => {
                      if (saved) onSaved?.(professional.name);
                    })}
                    size="icon-sm"
                    variant="ghost"
                  >
                    <span aria-hidden="true">{professional.status === "active" ? "×" : "+"}</span>
                  </Button>
                )}
                {owner && !onboarding && (
                  <div className="flex gap-2">
                    <button className="text-xs font-medium text-forest hover:underline" onClick={() => startEdit(professional)} type="button">{translate(locale, "Edit")}</button>
                    <button
                      className="text-xs font-medium text-muted hover:text-forest"
                      disabled={busy}
                      onClick={() => void save("PATCH", { kind: "professional", id: professional.id, value: { status: professional.status === "active" ? "inactive" : "active" } }).then((saved) => {
                        if (saved) onSaved?.(professional.name);
                      })}
                      type="button"
                    >
                      {translate(locale, professional.status === "active" ? "Deactivate" : "Activate")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-2xl bg-white px-4 py-6 text-xs text-muted">{translate(locale, "Your team will appear here.")}</p>
      )}

      {owner && (
        <form className="mt-5 rounded-2xl bg-[#f0eee7] p-4" onSubmit={submitProfessional}>
          <h3 className="mb-4 text-xs font-semibold text-ink">{translate(locale, editing ? "Edit professional" : "Add a professional")}</h3>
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
            {activeServices.length && onboarding ? (
              <ToggleGroup
                aria-label={translate(locale, "Services they can perform")}
                className="flex flex-wrap gap-2"
                onValueChange={setServiceIds}
                value={serviceIds}
              >
                {activeServices.map((service) => (
                  <ToggleGroupItem
                    className="rounded-full bg-white px-4 text-xs data-[state=on]:bg-ink data-[state=on]:text-white"
                    key={service.id}
                    type="button"
                    value={service.id}
                    variant="outline"
                  >
                    {service.name}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            ) : activeServices.length ? (
              activeServices.map((service) => (
                <label className="flex items-center gap-2 text-xs text-ink" key={service.id}>
                  <input
                    checked={serviceIds.includes(service.id)}
                    className="accent-[#214b3d]"
                    onChange={(event) => setServiceIds((selected) => event.target.checked
                      ? [...selected, service.id]
                      : selected.filter((id) => id !== service.id))}
                    type="checkbox"
                  />
                  {service.name}
                </label>
              ))
            ) : (
              <p className="text-xs text-muted">{translate(locale, "Create an active service first.")}</p>
            )}
            </FieldSet>
          </FieldGroup>
          <div className="flex items-center gap-3">
            <Button className={onboarding ? "mt-4 w-full" : "mt-4 w-fit bg-forest hover:bg-[#20483b]"} disabled={busy || !activeServices.length || !serviceIds.length} leftIcon={<span aria-hidden="true">+</span>} type="submit" variant={onboarding ? "accent" : "default"}>
              {translate(locale, busy
                ? "Saving…"
                : editing
                  ? "Save professional"
                  : onboarding && professionals.some((professional) => professional.status === "active")
                    ? "Add another professional"
                    : "Add a professional")}
            </Button>
            {editing && <button className="text-xs text-muted hover:text-ink" onClick={() => { setEditing(null); setProfessionalName(""); setServiceIds([]); }} type="button">{translate(locale, "Cancel")}</button>}
          </div>
        </form>
      )}
      {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
      {message && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
    </section>
  );
}
