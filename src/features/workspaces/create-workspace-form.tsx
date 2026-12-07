"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, Buildings, CaretDown, WarningCircle } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export function CreateWorkspaceForm() {
  const router = useRouter();
  const { locale } = useLanguage();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const createResponse = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, currency }),
      });
      const payload: unknown = await createResponse.json();
      if (
        !createResponse.ok ||
        typeof payload !== "object" ||
        payload === null ||
        !("tenantId" in payload) ||
        typeof payload.tenantId !== "string"
      ) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "We could not create the workspace.";
        throw new Error(translate(locale, message));
      }

      const activeResponse = await fetch("/api/workspaces/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId: payload.tenantId }),
      });
      if (!activeResponse.ok) {
        throw new Error(translate(locale, "Your workspace was created, but we could not open it. Refresh and try again."));
      }

      router.replace("/workspace/onboarding");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : translate(locale, "We could not create the workspace. Please try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-5 grid gap-3" onSubmit={submit}>
      <FieldGroup className="gap-3">
      <Field className="grid min-h-[76px] content-center gap-1 rounded-[1.4rem] border border-brand bg-white px-5 py-3 transition focus-within:ring-4 focus-within:ring-brand/15">
        <FieldLabel className="text-xs font-medium text-muted-foreground" htmlFor="business-name">
          {translate(locale, "Business name")}
        </FieldLabel>
        <input
          autoComplete="organization"
          className="min-w-0 bg-transparent text-lg font-normal text-ink outline-none placeholder:text-muted-foreground/70"
          id="business-name"
          maxLength={80}
          minLength={2}
          onChange={(event) => setName(event.target.value)}
          placeholder={translate(locale, "The name on your door")}
          required
          value={name}
        />
      </Field>

      <Field className="grid min-h-[72px] content-center gap-1 rounded-[1.4rem] bg-white px-5 py-3">
        <FieldLabel className="text-xs font-medium text-muted-foreground" htmlFor="currency">
          {translate(locale, "Currency")}
        </FieldLabel>
        <span className="relative flex items-center">
          <select
            className="min-h-7 w-full appearance-none bg-transparent pr-8 text-lg font-normal text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand"
            id="currency"
            onChange={(event) => setCurrency(event.target.value)}
            value={currency}
          >
            <option value="EUR">{translate(locale, "Euro")} · EUR</option>
            <option value="GBP">{translate(locale, "Pound sterling")} · GBP</option>
            <option value="USD">{translate(locale, "US dollar")} · USD</option>
          </select>
          <CaretDown aria-hidden="true" className="pointer-events-none absolute right-0 text-muted-foreground" size={18} />
        </span>
      </Field>
      </FieldGroup>

      {error && (
        <p aria-live="polite" className="flex gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-3 text-xs leading-5 text-danger-deep" role="alert">
          <WarningCircle className="mt-0.5 shrink-0" size={15} /> {error}
        </p>
      )}

      <button
        className="group mt-3 inline-flex min-h-[64px] w-full items-center justify-center gap-3 rounded-full bg-ink px-5 text-base font-medium text-white transition hover:bg-black active:scale-[0.99] disabled:cursor-wait disabled:opacity-65 sm:text-lg"
        disabled={busy}
        type="submit"
      >
        <Buildings size={21} />
        {translate(locale, busy ? "Setting up…" : "Create workspace")}
        {!busy && <ArrowRight className="transition-transform group-hover:translate-x-0.5" size={16} />}
      </button>
    </form>
  );
}
