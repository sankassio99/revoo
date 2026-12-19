"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { IconCheck, IconChevronRight, IconClock, IconSearch, IconUserPlus } from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CustomerForm } from "@/features/customers/customer-form";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { maskPhone } from "@/features/appointments/appointment-flow.utils";
import { formatDate } from "@/lib/i18n/format";
import type { AppointmentFlowClient } from "@/features/appointments/appointment-flow.types";

type CustomerResult = Omit<AppointmentFlowClient, "isNewlyCreated">;
type CustomerPageCursor = { name: string; id: string };
type CustomerPageResponse = {
  customers?: CustomerResult[];
  nextCursor?: CustomerPageCursor | null;
  error?: string;
};
type HistoryItem = {
  id: string;
  status: string;
  startAtUtc: string | null;
  serviceName: string;
  serviceIds: string[];
  professionalId: string | null;
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join("");
}

export function AppointmentClientStep({
  tenantId,
  timeZone,
  client,
  onSelectClient,
  onRepeatBooking,
  onCanContinue,
}: {
  tenantId: string;
  timeZone: string;
  client: AppointmentFlowClient | null;
  onSelectClient: (client: AppointmentFlowClient) => void;
  onRepeatBooking: (booking: { serviceIds: string[]; professionalId: string | null }) => void;
  onCanContinue: (canContinue: boolean) => void;
}) {
  const { locale } = useLanguage();
  const t = useCallback((text: string) => translate(locale, text), [locale]);
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<CustomerResult[]>([]);
  const [historyState, setHistoryState] = useState<{ customerId: string; items: HistoryItem[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<CustomerPageCursor | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [error, setError] = useState("");
  const [duplicateNotice, setDuplicateNotice] = useState("");
  const trimmedQuery = query.trim();
  const clientId = client?.id ?? null;
  const history = useMemo(
    () => historyState?.customerId === clientId ? historyState.items : [],
    [clientId, historyState],
  );
  const latestCompletedBooking = useMemo(
    () => history.find((item) => item.status === "Completed" && item.serviceIds.length > 0),
    [history],
  );

  useEffect(() => onCanContinue(Boolean(client)), [client, onCanContinue]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (trimmedQuery) params.set("q", trimmedQuery);
      const queryString = params.toString();
      void fetch(`/api/workspaces/${encodeURIComponent(tenantId)}/customers${queryString ? `?${queryString}` : ""}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const result = await response.json() as CustomerPageResponse;
          if (!response.ok) throw new Error(result.error ?? "Customers could not be loaded.");
          setCustomers(result.customers ?? []);
          setNextCursor(result.nextCursor ?? null);
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) {
            setError(cause instanceof Error ? t(cause.message) : t("Customers could not be loaded."));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, trimmedQuery ? 220 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tenantId, trimmedQuery, t]);

  useEffect(() => {
    if (!clientId) return;
    const controller = new AbortController();
    void fetch(
      `/api/workspaces/${encodeURIComponent(tenantId)}/customers/${encodeURIComponent(clientId)}`,
      { signal: controller.signal },
    )
      .then(async (response) => {
        const result = await response.json() as { appointments?: HistoryItem[]; error?: string };
        if (!response.ok) throw new Error(result.error ?? "Customer appointments could not be loaded.");
        setHistoryState({ customerId: clientId, items: result.appointments ?? [] });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? t(cause.message) : t("Customer appointments could not be loaded."));
        }
      });
    return () => controller.abort();
  }, [clientId, tenantId, t]);

  async function loadMoreCustomers() {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const params = new URLSearchParams({
        cursorName: nextCursor.name,
        cursorId: nextCursor.id,
      });
      const response = await fetch(
        `/api/workspaces/${encodeURIComponent(tenantId)}/customers?${params}`,
      );
      const result = await response.json() as CustomerPageResponse;
      if (!response.ok) throw new Error(result.error ?? "Customers could not be loaded.");
      setCustomers((current) => [...current, ...(result.customers ?? [])]);
      setNextCursor(result.nextCursor ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Customers could not be loaded."));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section aria-labelledby="appointment-client-title" className="grid gap-4">
      <div>
        <h2 className="text-2xl font-medium tracking-[-0.04em] text-ink" id="appointment-client-title">{t("Who is it for?")}</h2>
        <p className="mt-1 text-sm text-muted">{t("Search by name or phone number.")}</p>
      </div>
      <label className="relative block" htmlFor="appointment-customer-search">
        <span className="sr-only">{t("Search by name or phone")}</span>
        <IconSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
        <Input
          autoComplete="off"
          className="h-11 rounded-xl border-2 border-brand/60 bg-white pl-11 focus-visible:border-brand"
          id="appointment-customer-search"
          onChange={(event) => {
            setQuery(event.target.value);
            setCustomers([]);
            setNextCursor(null);
            setLoading(true);
            setError("");
          }}
          placeholder={t("Search name or phone")}
          type="search"
          value={query}
        />
      </label>

      <div className="grid gap-2" aria-busy={loading || loadingMore}>
        {!trimmedQuery && <h3 className="text-sm font-semibold text-ink">{t("All clients")}</h3>}
        {trimmedQuery && customers.length > 0 && (
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">{t("Matching clients")}</h3>
        )}
        {customers.map((customer) => {
          const isSelected = client?.id === customer.id;
          return (
            <button
              aria-pressed={isSelected}
              className={`flex min-h-[60px] items-center gap-3 rounded-2xl border px-3 py-2 text-left transition ${
                isSelected ? "border-brand bg-white" : "border-transparent bg-white hover:border-line"
              }`}
              key={customer.id}
              onClick={() => {
                setDuplicateNotice("");
                setError("");
                onSelectClient({ ...customer, isNewlyCreated: false });
              }}
              type="button"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#efe6dc] text-xs font-semibold text-ink">
                {initials(customer.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{customer.name}</span>
                <span className="mt-0.5 block truncate text-xs text-muted">
                  {customer.phone ? maskPhone(customer.phone) : t("No phone on file")}
                  {customer.lastVisitAt && (
                    <> · {t("Last visit")} {formatDate(new Date(customer.lastVisitAt), locale, { timeZone, day: "numeric", month: "short" })}</>
                  )}
                </span>
              </span>
              {isSelected
                ? <IconCheck aria-hidden="true" className="shrink-0 text-brand" size={18} />
                : <IconChevronRight aria-hidden="true" className="shrink-0 text-muted" size={17} />}
            </button>
          );
        })}
        {!loading && !customers.length && trimmedQuery && (
          <p className="rounded-xl bg-white px-4 py-3 text-sm text-muted">{t("No client matches this search.")}</p>
        )}
        {!loading && !customers.length && !trimmedQuery && (
          <p className="rounded-xl bg-white px-4 py-3 text-sm text-muted">{t("No clients yet.")}</p>
        )}
        {!trimmedQuery && nextCursor && (
          <button
            className="min-h-10 rounded-full border border-line/70 bg-white px-4 text-sm font-medium text-ink hover:border-brand/50 disabled:opacity-60"
            disabled={loadingMore}
            onClick={() => void loadMoreCustomers()}
            type="button"
          >
            {t(loadingMore ? "Loading clients…" : "Load more clients")}
          </button>
        )}
      </div>

      {client && latestCompletedBooking && (
        <button
          className="flex items-center gap-3 rounded-2xl bg-white p-4 text-left"
          onClick={() => onRepeatBooking({
            serviceIds: latestCompletedBooking.serviceIds,
            professionalId: latestCompletedBooking.professionalId,
          })}
          type="button"
        >
          <IconClock aria-hidden="true" className="text-brand" size={20} />
          <span>
            <span className="block text-sm font-medium text-ink">{t("Repeat last service")}</span>
            <span className="mt-0.5 block text-xs text-muted">{latestCompletedBooking.serviceName}</span>
          </span>
          <span aria-hidden="true" className="ml-auto">→</span>
        </button>
      )}

      {trimmedQuery.length >= 2 && !(
        client?.isNewlyCreated && customers.some((customer) => customer.id === client.id)
      ) && (
        <div className="grid gap-2">
          {customers.length > 0 && <p className="text-xs text-muted">{t("Not one of these?")}</p>}
          <button
            className="flex min-h-14 items-center gap-3 rounded-2xl bg-ink px-3 text-left text-sm text-white"
            onClick={() => {
              setError("");
              setDuplicateNotice("");
              setCreateDialogOpen(true);
            }}
            type="button"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e8f2b5] text-ink">
              <IconUserPlus aria-hidden="true" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{t("Create")} “{trimmedQuery}” {t("as a new client")}</span>
              <span className="mt-0.5 block text-xs text-white/65">{t("Only the name is required.")}</span>
            </span>
            <IconChevronRight aria-hidden="true" className="shrink-0 text-white/70" size={18} />
          </button>
          <p className="text-xs text-muted">{t("You can add their phone number after booking.")}</p>
        </div>
      )}

      {loading && <p aria-live="polite" className="text-sm text-muted">{t("Searching…")}</p>}
      {duplicateNotice && <p className="rounded-xl bg-warning-soft p-3 text-sm text-ink" role="status">{duplicateNotice}</p>}
      {error && <p aria-live="polite" className="rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{error}</p>}

      <Dialog onOpenChange={setCreateDialogOpen} open={createDialogOpen}>
        {createDialogOpen && (
          <DialogContent backdropClassName="z-[70]" className="z-[80] max-h-[90vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("Create new client")}</DialogTitle>
              <DialogDescription>{t("Only the name is required.")}</DialogDescription>
            </DialogHeader>
            <CustomerForm
              initialName={trimmedQuery}
              onCancel={() => setCreateDialogOpen(false)}
              onSaved={(saved, result) => {
                const created: CustomerResult = {
                  id: saved.id,
                  name: saved.name,
                  phone: saved.phone,
                  lastVisitAt: null,
                };
                setCustomers((current) => [
                  created,
                  ...current.filter((customer) => customer.id !== created.id),
                ]);
                setQuery(saved.name);
                onSelectClient({
                  ...created,
                  isNewlyCreated: true,
                });
                if (result.possibleDuplicate) {
                  setDuplicateNotice(t("A customer with a similar name already exists. Please make sure this is a new client."));
                }
                setCreateDialogOpen(false);
              }}
              mode="onboarding"
              phoneRequired={false}
              tenantId={tenantId}
            />
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
