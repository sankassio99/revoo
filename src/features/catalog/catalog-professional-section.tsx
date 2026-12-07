"use client";

import { useState, type FormEvent } from "react";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { formatNumber } from "@/lib/i18n/format";
import { useCatalogMutation } from "@/features/catalog/use-catalog-mutation";
import type { ProfessionalItem, ServiceItem } from "@/features/catalog/catalog.types";

export function CatalogProfessionalSection({
  tenantId,
  services,
  professionals,
  owner,
  onboarding = false,
  onSaved,
}: {
  tenantId: string;
  services: ServiceItem[];
  professionals: ProfessionalItem[];
  owner: boolean;
  onboarding?: boolean;
  onSaved?: (professionalName: string) => void;
}) {
  const { locale } = useLanguage();
  const { busy, error, message, save } = useCatalogMutation(tenantId);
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
        <span className="text-xs text-muted">{formatNumber(professionals.length, locale)} {translate(locale, "total")}</span>
      </div>

      {professionals.length ? (
        <ul className="divide-y divide-line">
          {professionals.map((professional) => {
            const names = professional.serviceIds
              .map((serviceId) => services.find((service) => service.id === serviceId)?.name)
              .filter((name): name is string => Boolean(name));
            return (
              <li className="flex items-center gap-3 py-4" key={professional.id}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{professional.name}</p>
                  <p className="mt-1 truncate text-xs text-muted">{names.join(", ") || translate(locale, "No services")}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${professional.status === "active" ? "bg-forest-soft text-forest" : "bg-[#eeece6] text-muted"}`}>
                  {translate(locale, professional.status)}
                </span>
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
        <p className="border-b border-line py-7 text-xs text-muted">{translate(locale, "Your team will appear here.")}</p>
      )}

      {owner && (
        <form className="mt-5 grid gap-3 rounded-2xl bg-[#f0eee7] p-4" onSubmit={submitProfessional}>
          <h3 className="text-xs font-semibold text-ink">{translate(locale, editing ? "Edit professional" : "Add a professional")}</h3>
          <label className="grid gap-1.5 text-[11px] font-medium text-muted">
            {translate(locale, "Professional name")}
            <input className="min-h-10 rounded-lg border border-line bg-white px-3 text-sm text-ink" maxLength={100} minLength={2} onChange={(event) => setProfessionalName(event.target.value)} required value={professionalName} />
          </label>
          <fieldset className="grid gap-2">
            <legend className="text-[11px] font-medium text-muted">{translate(locale, "Services they can perform")}</legend>
            {activeServices.length ? (
              activeServices.map((service) => (
                <label className="flex items-center gap-2 text-xs text-ink" key={service.id}>
                  <input
                    checked={serviceIds.includes(service.id)}
                    className="accent-[#214b3d]"
                    onChange={(event) => setServiceIds((selected) => event.target.checked ? [...selected, service.id] : selected.filter((id) => id !== service.id))}
                    type="checkbox"
                  />
                  {service.name}
                </label>
              ))
            ) : (
              <p className="text-xs text-muted">{translate(locale, "Create an active service first.")}</p>
            )}
          </fieldset>
          <div className="flex items-center gap-3">
            <button className="min-h-10 rounded-full bg-forest px-4 text-xs font-medium text-white disabled:opacity-60" disabled={busy || !activeServices.length} type="submit">
              {translate(locale, busy ? "Saving…" : editing ? "Save professional" : "Add a professional")}
            </button>
            {editing && <button className="text-xs text-muted hover:text-ink" onClick={() => { setEditing(null); setProfessionalName(""); setServiceIds([]); }} type="button">{translate(locale, "Cancel")}</button>}
          </div>
        </form>
      )}
      {error && <p aria-live="assertive" className="mt-3 text-xs text-red-700">{error}</p>}
      {message && <p aria-live="polite" className="mt-3 text-xs text-forest">{message}</p>}
    </section>
  );
}
