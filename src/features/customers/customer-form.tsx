"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import type { CustomerRecord } from "@/features/customers/customer.service";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export function CustomerForm({
  tenantId,
  initial,
  initialName,
  mode = "full",
  phoneRequired = true,
  onSaved,
  onBusyChange,
  onCancel,
}: {
  tenantId: string;
  initial?: CustomerRecord;
  initialName?: string;
  mode?: "full" | "onboarding";
  phoneRequired?: boolean;
  onSaved?: (
    customer: Pick<CustomerRecord, "id" | "name" | "phone">,
    result: { possibleDuplicate: boolean },
  ) => void;
  onBusyChange?: (busy: boolean) => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    onBusyChange?.(true);

    const form = event.currentTarget;
    const fields = new FormData(form);
    const fieldText = (name: string) => {
      const value = fields.get(name);
      return typeof value === "string" ? value : "";
    };
    const savedName = fieldText("name").trim();
    const savedPhone = fieldText("phone").trim();
    try {
      const response = await fetch(
        initial
          ? `/api/workspaces/${tenantId}/customers/${initial.id}`
          : `/api/workspaces/${tenantId}/customers`,
        {
        method: initial ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fieldText("name"),
          phone: fieldText("phone"),
          email: fieldText("email"),
          notes: fieldText("notes"),
          communicationPreferences: {
            whatsappService: fieldText("whatsappService") || "unknown",
            whatsappMarketing: fieldText("whatsappMarketing") || "unknown",
            emailMarketing: fieldText("emailMarketing") || "unknown",
          },
          consentMethod: fieldText("consentMethod") || "in_person",
        }),
      });
      const result = (await response.json()) as {
        id?: string;
        possibleDuplicate?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Customer could not be saved."));
      }
      if (!initial && !result.id) {
        throw new Error(translate(locale, "Customer could not be saved."));
      }

      setMessage(result.possibleDuplicate
        ? translate(locale, "Customer saved. A similar name or phone number already exists; check before adding another record.")
        : translate(locale, "Customer saved."));
      if (!initial && result.id) {
        onSaved?.({
          id: result.id,
          name: savedName,
          phone: savedPhone,
        }, { possibleDuplicate: result.possibleDuplicate === true });
      }
      if (!initial) form.reset();
      router.refresh();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : translate(locale, "Customer could not be saved."),
      );
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="customer-name">{translate(locale, "Customer name")}</FieldLabel>
          <input
            autoComplete="name"
            className="min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/10"
            id="customer-name"
            maxLength={120}
            name="name"
            required
            defaultValue={initial?.name ?? initialName}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="customer-phone">
            {translate(locale, "Phone")} {!phoneRequired && <span className="font-normal text-muted">{translate(locale, "Optional")}</span>}
          </FieldLabel>
          <input
            autoComplete="tel"
            className="min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/10"
            id="customer-phone"
            maxLength={24}
            name="phone"
            required={phoneRequired}
            type="tel"
            defaultValue={initial?.phone}
          />
        </Field>
        {mode === "full" && <Field>
          <FieldLabel htmlFor="customer-email">
            {translate(locale, "Email")} <span className="font-normal text-muted">{translate(locale, "Optional")}</span>
          </FieldLabel>
        <input
          autoComplete="email"
          className="min-h-11 rounded-xl border border-line bg-white px-3.5 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/10"
          id="customer-email"
          name="email"
          type="email"
          defaultValue={initial?.email ?? ""}
        />
        </Field>}
        {mode === "full" && <Field className="sm:col-span-2">
          <FieldLabel htmlFor="customer-notes">
            {translate(locale, "Notes")} <span className="font-normal text-muted">{translate(locale, "Optional")}</span>
          </FieldLabel>
        <textarea
          className="min-h-20 resize-y rounded-xl border border-line bg-white px-3.5 py-3 text-sm outline-none transition focus:border-forest focus:ring-2 focus:ring-forest/10"
          id="customer-notes"
          maxLength={2000}
          name="notes"
          defaultValue={initial?.notes}
        />
        </Field>}
        {mode === "full" && <FieldSet className="rounded-xl sm:col-span-2">
        <FieldLegend className="text-ink">{translate(locale, "Communication preferences")}</FieldLegend>
        {[
          { key: "whatsappService", label: "WhatsApp for appointment/service messages" },
          { key: "whatsappMarketing", label: "WhatsApp for marketing and reactivation" },
          { key: "emailMarketing", label: "Email for marketing and reactivation" },
        ].map((preference) => (
          <Field className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted" key={preference.key}>
            <FieldLabel htmlFor={preference.key}>
            {translate(locale, preference.label)}
            </FieldLabel>
            <select
              className="min-h-9 rounded-lg border border-line bg-white px-2 text-xs text-ink"
              defaultValue={initial?.communicationPreferences[preference.key as keyof CustomerRecord["communicationPreferences"]] ?? "unknown"}
              id={preference.key}
              name={preference.key}
            >
              <option value="unknown">{translate(locale, "Not recorded")}</option>
              <option value="granted">{translate(locale, "Permission given")}</option>
              <option value="denied">{translate(locale, "Opted out / denied")}</option>
            </select>
          </Field>
        ))}
        <Field>
          <FieldLabel htmlFor="customer-consent-method">
          {translate(locale, "How was the preference captured?")}
          </FieldLabel>
          <select className="min-h-9 rounded-lg border border-line bg-white px-2 text-xs text-ink" defaultValue="in_person" id="customer-consent-method" name="consentMethod">
            <option value="in_person">{translate(locale, "In person")}</option>
            <option value="phone">{translate(locale, "Phone")}</option>
            <option value="website">{translate(locale, "Website")}</option>
            <option value="other">{translate(locale, "Other")}</option>
          </select>
        </Field>
        </FieldSet>}
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        {onCancel && (
          <Button disabled={busy} onClick={onCancel} type="button" variant="ghost">
            {translate(locale, "Cancel")}
          </Button>
        )}
        <button
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-forest px-5 text-xs font-medium text-white transition hover:bg-[#20483b] disabled:opacity-60"
          disabled={busy}
          type="submit"
        >
          {translate(locale, busy ? "Saving…" : initial ? "Save changes" : "Save customer")}
        </button>
        {message && <p aria-live="polite" className="text-xs text-forest">{message}</p>}
        {error && <p aria-live="assertive" className="text-xs text-red-700">{error}</p>}
      </div>
      </FieldGroup>
    </form>
  );
}
