"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";

export function useCatalogMutation(
  tenantId: string,
  onBusyChange?: (busy: boolean) => void,
) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(method: "POST" | "PATCH", payload: Record<string, unknown>) {
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/catalog`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(translate(locale, result.error ?? "Catalog change could not be saved."));
      setMessage(translate(locale, "Changes saved."));
      router.refresh();
      return true;
    } catch (saveError) {
      setError(saveError instanceof Error
        ? translate(locale, saveError.message)
        : translate(locale, "Catalog change could not be saved."));
      return false;
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return { busy, error, message, save, setError };
}
