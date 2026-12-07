"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCurrency, formatNumber } from "@/lib/i18n/format";
import { useCatalogMutation } from "@/features/catalog/use-catalog-mutation";
import type { ServiceItem } from "@/features/catalog/catalog.types";

export function CatalogServiceSection({
  tenantId,
  currency,
  services,
  owner,
  onboarding = false,
  onBusyChange,
  onSaved,
}: {
  tenantId: string;
  currency: string;
  services: ServiceItem[];
  owner: boolean;
  onboarding?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onSaved?: (serviceName: string) => void;
}) {
  const { locale } = useLanguage();
  const { busy, error, message, save, setError } = useCatalogMutation(tenantId, onBusyChange);
  const [serviceName, setServiceName] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const activeServices = services.filter((service) => service.status === "active");

  async function submitService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(price);
    if (!Number.isFinite(amount) || amount < 0) {
      setError(translate(locale, "Enter a non-negative service price."));
      return;
    }
    const value = {
      name: serviceName,
      durationMinutes: Number(duration),
      priceMinorUnits: Math.round(amount * 100),
    };
    const saved = await save(
      editing ? "PATCH" : "POST",
      editing
        ? { kind: "service", id: editing.id, value }
        : { kind: "service", value },
    );
    if (saved) {
      setServiceName("");
      setDuration("30");
      setPrice("");
      setEditing(null);
      onSaved?.(value.name);
    }
  }

  function startEdit(service: ServiceItem) {
    setEditing(service);
    setServiceName(service.name);
    setDuration(String(service.durationMinutes));
    setPrice((service.priceMinorUnits / 100).toFixed(2));
  }

  return (
    <section aria-labelledby="services-heading">
      <div className="flex items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-accent">{translate(locale, "What you offer")}</p>
          <h2 className="mt-2 text-xl font-medium tracking-[-0.05em] text-ink" id="services-heading">{translate(locale, "Services")}</h2>
        </div>
        <span className="text-xs text-muted">
          {formatNumber(onboarding ? activeServices.length : services.length, locale)}{" "}
          {translate(locale, onboarding ? "active" : "total")}
        </span>
      </div>

      {services.length ? (
        <ul className={onboarding ? "grid gap-3" : "divide-y divide-line"}>
          {services.map((service) => (
            <li
              className={onboarding
                ? "flex items-center gap-3 rounded-2xl bg-white p-4"
                : "flex items-center gap-3 py-4"}
              key={service.id}
            >
              {onboarding && (
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">
                  ✂
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{service.name}</p>
                <p className="mt-1 text-xs text-muted">
                  {formatNumber(service.durationMinutes, locale)} {translate(locale, "min")} <span className="px-1 text-line">·</span>
                  {formatCurrency(service.priceMinorUnits / 100, currency, locale)}
                </p>
              </div>
              {onboarding && (
                <Badge variant={service.status === "active" ? "secondary" : "outline"}>
                  {translate(locale, service.status)}
                </Badge>
              )}
              {owner && onboarding && (
                <Button
                  aria-label={`${translate(locale, service.status === "active" ? "Deactivate" : "Activate")} ${service.name}`}
                  disabled={busy}
                  onClick={() => void save("PATCH", {
                    kind: "service",
                    id: service.id,
                    value: { status: service.status === "active" ? "inactive" : "active" },
                  }).then((saved) => {
                    if (saved) onSaved?.(service.name);
                  })}
                  size="icon-sm"
                  variant="ghost"
                >
                  <span aria-hidden="true">{service.status === "active" ? "×" : "+"}</span>
                </Button>
              )}
              {!onboarding && (
                <Badge variant={service.status === "active" ? "secondary" : "outline"}>
                  {translate(locale, service.status)}
                </Badge>
              )}
              {owner && !onboarding && (
                <div className="flex gap-2">
                  <button className="text-xs font-medium text-forest hover:underline" onClick={() => startEdit(service)} type="button">{translate(locale, "Edit")}</button>
                  <button
                    className="text-xs font-medium text-muted hover:text-forest"
                    disabled={busy}
                    onClick={() => void save("PATCH", { kind: "service", id: service.id, value: { status: service.status === "active" ? "inactive" : "active" } }).then((saved) => {
                    if (saved) onSaved?.(service.name);
                    })}
                    type="button"
                  >
                    {translate(locale, service.status === "active" ? "Deactivate" : "Activate")}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-white px-4 py-6 text-xs text-muted">{translate(locale, "Services you create will appear here.")}</p>
      )}

      {owner && (
        <form className="mt-5 rounded-2xl bg-[#f0eee7] p-4" onSubmit={submitService}>
          <h3 className="mb-4 text-xs font-semibold text-ink">{translate(locale, editing ? "Edit service" : "Add a service")}</h3>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="onboarding-service-name">{translate(locale, "Service name")}</FieldLabel>
              <Input
                id="onboarding-service-name"
                maxLength={100}
                minLength={2}
                onChange={(event) => setServiceName(event.target.value)}
                required
                value={serviceName}
              />
            </Field>
            {onboarding && !editing && (
              <Field className="sm:col-span-2">
                <p className="text-xs font-medium text-ink">{translate(locale, "Popular services")}</p>
                <ToggleGroup
                  aria-label={translate(locale, "Popular services")}
                  className="flex flex-wrap gap-2"
                  multiple={false}
                  onValueChange={(value) => {
                    const selected = value[0] ?? "";
                    setServiceName(selected ? translate(locale, selected) : "");
                  }}
                  value={serviceName ? [serviceName] : []}
                >
                  {["Haircut", "Beard trim", "Haircut and beard"].map((name) => (
                    <ToggleGroupItem
                      className="rounded-full bg-white px-4 text-xs data-[state=on]:bg-ink data-[state=on]:text-white"
                      key={name}
                      type="button"
                      value={translate(locale, name)}
                      variant="outline"
                    >
                      {translate(locale, name)}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </Field>
            )}
            <Field className="sm:col-span-2">
              {onboarding
                ? <p className="text-xs font-medium text-ink">{translate(locale, "Duration in minutes")}</p>
                : <FieldLabel htmlFor="onboarding-service-duration">{translate(locale, "Duration in minutes")}</FieldLabel>}
              {onboarding ? (
                <ToggleGroup
                  aria-label={translate(locale, "Duration in minutes")}
                  className="flex flex-wrap gap-2"
                  multiple={false}
                  onValueChange={(value) => {
                    if (value[0]) setDuration(value[0]);
                  }}
                  value={[duration]}
                >
                  {[15, 30, 45, 60, 90].map((minutes) => (
                    <ToggleGroupItem
                      className="rounded-full bg-white px-4 text-xs data-[state=on]:bg-ink data-[state=on]:text-white"
                      key={minutes}
                      type="button"
                      value={String(minutes)}
                      variant="outline"
                    >
                      {formatNumber(minutes, locale)} {translate(locale, "min")}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              ) : (
                <Input
                  id="onboarding-service-duration"
                  min={1}
                  onChange={(event) => setDuration(event.target.value)}
                  required
                  type="number"
                  value={duration}
                />
              )}
            </Field>
            <Field className="sm:col-span-2">
              <FieldLabel htmlFor="onboarding-service-price">
                {translate(locale, "Price")} ({currency})
              </FieldLabel>
              <Input
                id="onboarding-service-price"
                min={0}
                onChange={(event) => setPrice(event.target.value)}
                required
                step="0.01"
                type="number"
                value={price}
              />
            </Field>
          </FieldGroup>
          <div className="mt-4 flex items-center gap-3">
            <Button className={onboarding ? "w-full" : "w-fit bg-forest hover:bg-[#20483b]"} disabled={busy} leftIcon={<span aria-hidden="true">+</span>} type="submit" variant={onboarding ? "accent" : "default"}>
              {translate(locale, busy
                ? "Saving…"
                : editing
                  ? "Save service"
                  : onboarding && activeServices.length > 0
                    ? "Add another service"
                    : "Add a service")}
            </Button>
            {editing && <button className="text-xs text-muted hover:text-ink" onClick={() => { setEditing(null); setServiceName(""); setPrice(""); setDuration("30"); }} type="button">{translate(locale, "Cancel")}</button>}
          </div>
        </form>
      )}
      {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
      {message && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
    </section>
  );
}
