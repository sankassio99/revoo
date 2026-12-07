"use client";

import { useState, type FormEvent } from "react";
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
  onSaved,
}: {
  tenantId: string;
  currency: string;
  services: ServiceItem[];
  owner: boolean;
  onboarding?: boolean;
  onSaved?: (serviceName: string) => void;
}) {
  const { locale } = useLanguage();
  const { busy, error, message, save, setError } = useCatalogMutation(tenantId);
  const [serviceName, setServiceName] = useState("");
  const [duration, setDuration] = useState("30");
  const [price, setPrice] = useState("");
  const [editing, setEditing] = useState<ServiceItem | null>(null);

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
        <span className="text-xs text-muted">{formatNumber(services.length, locale)} {translate(locale, "total")}</span>
      </div>

      {services.length ? (
        <ul className="divide-y divide-line">
          {services.map((service) => (
            <li className="flex items-center gap-3 py-4" key={service.id}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{service.name}</p>
                <p className="mt-1 text-xs text-muted">
                  {formatNumber(service.durationMinutes, locale)} {translate(locale, "min")} <span className="px-1 text-line">·</span>
                  {formatCurrency(service.priceMinorUnits / 100, currency, locale)}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${service.status === "active" ? "bg-forest-soft text-forest" : "bg-[#eeece6] text-muted"}`}>
                {translate(locale, service.status)}
              </span>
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
        <p className="border-b border-line py-7 text-xs text-muted">{translate(locale, "Services you create will appear here.")}</p>
      )}

      {owner && (
        <form className="mt-5 grid gap-3 rounded-2xl bg-[#f0eee7] p-4 sm:grid-cols-2" onSubmit={submitService}>
          <h3 className="text-xs font-semibold text-ink sm:col-span-2">{translate(locale, editing ? "Edit service" : "Add a service")}</h3>
          <label className="grid gap-1.5 text-[11px] font-medium text-muted sm:col-span-2">
            {translate(locale, "Service name")}
            <input className="min-h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink" maxLength={100} minLength={2} onChange={(event) => setServiceName(event.target.value)} required value={serviceName} />
          </label>
          <label className="grid gap-1.5 text-[11px] font-medium text-muted">
            {translate(locale, "Duration in minutes")}
            <input className="min-h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink" min={1} onChange={(event) => setDuration(event.target.value)} required type="number" value={duration} />
          </label>
          <label className="grid gap-1.5 text-[11px] font-medium text-muted">
            {translate(locale, "Price")} ({currency})
            <input className="min-h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink" min={0} onChange={(event) => setPrice(event.target.value)} required step="0.01" type="number" value={price} />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button className="min-h-10 rounded-full bg-forest px-4 text-xs font-medium text-white disabled:opacity-60" disabled={busy} type="submit">
              {translate(locale, busy ? "Saving…" : editing ? "Save service" : "Add a service")}
            </button>
            {editing && <button className="text-xs text-muted hover:text-ink" onClick={() => { setEditing(null); setServiceName(""); setPrice(""); setDuration("30"); }} type="button">{translate(locale, "Cancel")}</button>}
          </div>
        </form>
      )}
      {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
      {message && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
    </section>
  );
}
