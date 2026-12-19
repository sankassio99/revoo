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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatCurrency, formatNumber } from "@/lib/i18n/format";
import { useCatalogMutation } from "@/features/catalog/use-catalog-mutation";
import type { ServiceItem } from "@/features/catalog/catalog.types";
import { ShootingStar } from "@phosphor-icons/react/dist/ssr";
import { MoreHorizontalIcon } from "lucide-react";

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
  const [formVisible, setFormVisible] = useState(false);
  const activeServices = services.filter((service) => service.status === "active");
  const durationOptions = [15, 30, 45, 60, 75, 90];
  const currentDuration = Number(duration);
  if (
    editing &&
    Number.isInteger(currentDuration) &&
    currentDuration > 0 &&
    !durationOptions.includes(currentDuration)
  ) {
    durationOptions.push(currentDuration);
  }

  async function submitService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const durationMinutes = Number(duration);
    if (!Number.isSafeInteger(durationMinutes) || durationMinutes <= 0) {
      setError(translate(locale, "Enter a positive whole number of minutes."));
      return;
    }
    const amount = Number(price);
    if (!Number.isFinite(amount) || amount < 0) {
      setError(translate(locale, "Enter a non-negative service price."));
      return;
    }
    const value = {
      name: serviceName,
      durationMinutes,
      priceMinorUnits: Math.round(amount * 100),
    };
    const saved = await save(
      editing ? "PATCH" : "POST",
      editing
        ? { kind: "service", id: editing.id, value }
        : { kind: "service", value },
    );
    if (saved) {
      closeForm();
      onSaved?.(value.name);
    }
  }

  function closeForm() {
    setFormVisible(false);
    setEditing(null);
    setServiceName("");
    setDuration("30");
    setPrice("");
  }

  function startCreate() {
    setError("");
    setEditing(null);
    setServiceName("");
    setDuration("30");
    setPrice("");
    setFormVisible(true);
  }

  function startEdit(service: ServiceItem) {
    setEditing(service);
    setServiceName(service.name);
    setDuration(String(service.durationMinutes));
    setPrice((service.priceMinorUnits / 100).toFixed(2));
    setError("");
    setFormVisible(true);
  }

  function toggleServiceStatus(service: ServiceItem) {
    void save("PATCH", {
      kind: "service",
      id: service.id,
      value: { status: service.status === "active" ? "inactive" : "active" },
    }).then((saved) => {
      if (saved) onSaved?.(service.name);
    });
  }

  return (
    <Dialog
      open={formVisible}
      onOpenChange={(open) => {
        if (open) setFormVisible(true);
        else closeForm();
      }}
    >
      <section aria-labelledby="services-heading" className="min-w-0">
        <div className="flex items-end justify-between gap-3 pb-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-accent">{translate(locale, "What you offer")}</p>
            <h2 className="mt-2 text-xl font-medium tracking-[-0.05em] text-ink" id="services-heading">{translate(locale, "Services")}</h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted">
              {formatNumber(activeServices.length, locale)} {translate(locale, "active")}
            </span>
            {owner && !formVisible && (
              <Button onClick={startCreate} size="sm" type="button" variant="accent">
                {translate(locale, "Add service")}
              </Button>
            )}
          </div>
        </div>

        {services.length ? (
          <ul className="grid min-w-0 gap-3 pt-2">
            {services.map((service) => (
              <li
                className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-4"
                key={service.id}
              >
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">
                  <ShootingStar className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="wrap-break-word text-sm font-medium text-ink">{service.name}</p>
                  <p className="mt-1 text-xs text-muted">
                    {formatNumber(service.durationMinutes, locale)} {translate(locale, "min")} <span className="px-1 text-line">·</span>
                    {formatCurrency(service.priceMinorUnits / 100, currency, locale)}
                  </p>
                </div>
                {!onboarding && (
                  <Badge variant={service.status === "active" ? "secondary" : "outline"}>
                    {translate(locale, service.status)}
                  </Badge>
                )}
                {owner && (
                  <>
                    <div className="hidden shrink-0 items-center gap-1 sm:flex">
                      <Button onClick={() => startEdit(service)} size="sm" type="button" variant="ghost">
                        {translate(locale, "Edit")}
                      </Button>
                      {!onboarding && (
                        <Button
                          aria-label={`${translate(locale, service.status === "active" ? "Deactivate" : "Activate")} ${service.name}`}
                          disabled={busy}
                          onClick={() => toggleServiceStatus(service)}
                          size="icon-sm"
                          type="button"
                          variant="ghost"
                        >
                          <span aria-hidden="true">{service.status === "active" ? "×" : "+"}</span>
                        </Button>
                      )}
                    </div>
                    <div className="sm:hidden">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              aria-label={`${translate(locale, "More actions")} ${service.name}`}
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
                          <DropdownMenuItem onClick={() => startEdit(service)}>
                            {translate(locale, "Edit")}
                          </DropdownMenuItem>
                          {!onboarding && (
                            <DropdownMenuItem
                              disabled={busy}
                              onClick={() => toggleServiceStatus(service)}
                            >
                              {translate(locale, service.status === "active" ? "Deactivate" : "Activate")}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl py-6 text-xs text-muted">{translate(locale, "Services you create will appear here.")}</p>
        )}

        {owner && formVisible && (
          <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{translate(locale, editing ? "Edit service" : "Add a service")}</DialogTitle>
            </DialogHeader>
            <form onSubmit={submitService}>
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="catalog-service-name">{translate(locale, "Service name")}</FieldLabel>
                  <Input
                    id="catalog-service-name"
                    maxLength={100}
                    minLength={2}
                    onChange={(event) => setServiceName(event.target.value)}
                    required
                    value={serviceName}
                    variant="outlined"
                  />
                </Field>
                {!editing && (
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
                      {["Haircut", "Beard trim", "Haircut and beard", "Manicure", "Pedicure"].map((name) => (
                        <ToggleGroupItem
                          className="rounded-full bg-white px-4 text-xs aria-pressed:bg-leaf hover:bg-leaf/10"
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
                  <FieldLabel htmlFor="catalog-service-duration">{translate(locale, "Duration in minutes")}</FieldLabel>
                  <div className="relative">
                    <Input
                      aria-label={translate(locale, "Duration in minutes")}
                      className="pr-14"
                      id="catalog-service-duration"
                      min={1}
                      onChange={(event) => setDuration(event.target.value)}
                      required
                      step={1}
                      type="number"
                      value={duration}
                      variant="outlined"
                    />
                    <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted">
                      {translate(locale, "min")}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-muted">{translate(locale, "Suggested durations")}</p>
                  <ToggleGroup
                    aria-label={translate(locale, "Suggested durations")}
                    className="flex flex-wrap gap-2"
                    multiple={false}
                    onValueChange={(value) => {
                      if (value[0]) setDuration(value[0]);
                    }}
                    value={[duration]}
                  >
                    {durationOptions.map((minutes) => (
                      <ToggleGroupItem
                        className="rounded-full bg-white px-4 text-xs aria-pressed:bg-leaf hover:bg-leaf/10"
                        key={minutes}
                        type="button"
                        value={String(minutes)}
                        variant="outline"
                      >
                        {formatNumber(minutes, locale)} {translate(locale, "min")}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </Field>
                <Field className="sm:col-span-2">
                  <FieldLabel htmlFor="catalog-service-price">
                    {translate(locale, "Price")} ({currency})
                  </FieldLabel>
                  <Input
                    id="catalog-service-price"
                    min={0}
                    onChange={(event) => setPrice(event.target.value)}
                    required
                    step="0.01"
                    type="number"
                    value={price}
                    variant="outlined"
                  />
                </Field>
              </FieldGroup>
              <DialogFooter>
                <Button disabled={busy} onClick={closeForm} type="button" variant="ghost">
                  {translate(locale, "Cancel")}
                </Button>
                <Button disabled={busy} leftIcon={<span aria-hidden="true">+</span>} type="submit" variant="accent">
                  {translate(locale, busy
                    ? "Saving…"
                    : editing
                      ? "Save service"
                      : activeServices.length > 0
                        ? "Add"
                        : "Add")}
                </Button>
              </DialogFooter>
            </form>
            {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
          </DialogContent>
        )}
      </section>
    </Dialog>
  );
}
