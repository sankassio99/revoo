import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Card } from "@/components/ui/card";
import { AppHeader } from "@/components/ui/app-header";
import { PageHeader } from "@/components/ui/page-header";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SectionTitle } from "@/components/ui/section-title";
import { StatCard } from "@/components/ui/stat-card";
import { ProfessionalAssignmentNotice } from "@/features/workspaces/professional-assignment-notice";
import { getFollowUpCustomers } from "@/features/dashboard/dashboard.service";
import {
  getWorkspaceReport,
  type WorkspaceReport,
} from "@/features/reports/reports.service";
import { getActiveWorkspaceProfessional } from "@/lib/auth/authorization";
import { getCurrentWorkspace } from "@/lib/auth/current-workspace";
import { getSessionUser } from "@/lib/auth/session";
import { formatCurrency, formatNumber } from "@/lib/i18n/format";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";
import { getLocalYearMonth } from "@/lib/domain/time";
import type { Locale } from "@/lib/i18n/locale";

type PageProps = {
  searchParams: Promise<{
    month?: string | string[];
    professional?: string | string[];
  }>;
};

function monthOffset(month: string, offset: number) {
  const [yearText, monthText] = month.split("-");
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1 + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function reportHref(
  month: string,
  professionalId: string | null,
) {
  const params = new URLSearchParams({ month });
  if (professionalId) params.set("professional", professionalId);
  return `/workspace/reports?${params.toString()}`;
}

function formattedDay(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

function ReportsShell({
  workspaceName,
  notifications,
  locale,
  children,
}: {
  workspaceName: string;
  notifications: boolean;
  locale: Locale;
  children: React.ReactNode;
}) {
  return (
    <div className="-mx-4 -mt-7 -mb-10 min-h-dvh p-1.5 sm:-mx-7 sm:-mt-9 lg:-mx-10">
      <section className="page-reveal mx-auto flex min-h-[calc(100dvh-12px)] w-full flex-col rounded-[32px] bg-canvas px-3 pb-28 pt-5 text-ink">
        {/* <AppHeader
          notifications={notifications}
          subtitle={translate(locale, "Your studio")}
          title={workspaceName}
        /> */}
        <div className="mx-auto mt-6 flex w-full max-w-4xl flex-col gap-5">
          {children}
        </div>
      </section>
    </div>
  );
}

function ReportChart({
  report,
  locale,
  currency,
}: {
  report: WorkspaceReport;
  locale: "en" | "pt";
  currency: string;
}) {
  const t = (text: string) => translate(locale, text);
  const maxRevenue = Math.max(
    0,
    ...report.dailyRevenue.map((day) => day.revenueMinorUnits),
  );
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: report.timeZone,
  }).format(new Date(`${report.month}-15T12:00:00.000Z`));
  const dayCount = report.dailyRevenue.length;
  const ticks = [...new Set([1, 10, 20, dayCount])].filter((day) => day <= dayCount);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <SectionTitle title={t("Daily revenue")} />
        {report.bestRevenueDay ? (
          <p className="shrink-0 text-right text-caption text-muted">
            {t("Best day")} · {formattedDay(report.bestRevenueDay, locale)}
          </p>
        ) : null}
      </div>
      {report.bestRevenueDay ? null : (
        <p className="mt-4 text-sm text-muted">{t("No revenue recorded for this month.")}</p>
      )}
      <div
        aria-label={t("Revenue by day for {month}").replace("{month}", monthLabel)}
        className="mt-5 flex h-36 items-end gap-1"
        role="group"
      >
        {report.dailyRevenue.map((day) => {
          const height =
            maxRevenue > 0
              ? Math.max(3, (day.revenueMinorUnits / maxRevenue) * 100)
              : 0;
          const dateLabel = formattedDay(day.date, locale);
          const amountLabel = formatCurrency(
            day.revenueMinorUnits / 100,
            currency,
            locale,
          );
          const accessibleLabel = t("Revenue on {date}: {amount}")
            .replace("{date}", dateLabel)
            .replace("{amount}", amountLabel);
          return (
            <Popover key={day.date}>
              <PopoverTrigger
                aria-label={accessibleLabel}
                className="group relative block h-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 block rounded-t-sm ${
                    day.date === report.bestRevenueDay
                      ? "bg-brand"
                      : "bg-brand/20 group-hover:bg-brand/40 group-focus-visible:bg-brand/60"
                  }`}
                  style={{ height: `${height}%` }}
                />
              </PopoverTrigger>
              <PopoverContent className="w-40 rounded-sm" side="top">
                <PopoverTitle className="text-xs text-muted">
                  {dateLabel}
                </PopoverTitle>
                <p className="text-sm font-medium text-ink">{amountLabel}</p>
              </PopoverContent>
            </Popover>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-2 flex justify-between text-[10px] text-muted">
        {ticks.map((day) => <span key={day}>{day}</span>)}
      </div>
    </Card>
  );
}

export default async function ReportsPage({ searchParams }: PageProps) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [{ workspace }, locale, params] = await Promise.all([
    getCurrentWorkspace(user),
    getRequestLocale(),
    searchParams,
  ]);
  if (!workspace) {
    return (
      <section className="py-12">
        <PageHeader title={translate(locale, "Reports")} />
        <p className="mt-3 text-sm text-muted">
          {translate(locale, "Create a workspace to view reports.")}
        </p>
        <Link className="mt-4 inline-block text-sm text-forest underline" href="/workspace/new">
          {translate(locale, "Create a workspace")}
        </Link>
      </section>
    );
  }

  const notifications =
    workspace.role === "owner" &&
    (await getFollowUpCustomers(user, workspace.tenantId)).customers.length > 0;

  if (
    workspace.role === "staff" &&
    !(await getActiveWorkspaceProfessional(user, workspace.tenantId))
  ) {
    return (
      <ReportsShell
        locale={locale}
        notifications={notifications}
        workspaceName={workspace.name}
      >
        <PageHeader title={translate(locale, "Reports")} />
        <div>
          <ProfessionalAssignmentNotice locale={locale} />
        </div>
      </ReportsShell>
    );
  }

  const requestedMonth = typeof params.month === "string" ? params.month : undefined;
  const requestedProfessional =
    typeof params.professional === "string" ? params.professional : undefined;
  const report = await getWorkspaceReport(user, workspace.tenantId, {
    month: requestedMonth,
    professionalId: requestedProfessional,
  });
  const hasInvalidMonth =
    params.month !== undefined && requestedMonth !== report.month;
  const hasInvalidProfessional =
    workspace.role === "owner" &&
    params.professional !== undefined &&
    (typeof params.professional !== "string" ||
      (params.professional !== "" &&
        requestedProfessional !== report.selectedProfessionalId));
  const hasStaffProfessionalParameter =
    workspace.role === "staff" && params.professional !== undefined;
  if (hasInvalidMonth || hasInvalidProfessional || hasStaffProfessionalParameter) {
    redirect(reportHref(report.month, report.selectedProfessionalId));
  }

  const [yearText, monthText] = report.month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const monthLabel = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: report.timeZone,
  }).format(new Date(Date.UTC(year, monthNumber - 1, 15, 12)));
  const currentMonth = getLocalYearMonth(new Date(), report.timeZone);
  const isCurrentMonth = report.month === currentMonth;
  const professionalFilter =
    workspace.role === "owner" ? report.selectedProfessionalId : null;
  const averageTicket =
    report.completedAppointments > 0
      ? report.revenueMinorUnits / report.completedAppointments / 100
      : 0;
  const t = (text: string) => translate(locale, text);

  return (
    <ReportsShell
      locale={locale}
      notifications={notifications}
      workspaceName={workspace.name}
    >
      <PageHeader title={t("Reports")} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("Month navigation")} className="flex items-center gap-3">
          <Link
            aria-label={t("Previous month")}
            className="grid size-11 place-items-center rounded-full bg-surface text-ink transition-colors hover:bg-stone-soft focus-visible:outline-2 focus-visible:outline-brand"
            href={reportHref(monthOffset(report.month, -1), professionalFilter)}
          >
            <ArrowLeft aria-hidden="true" size={18} />
          </Link>
          <p aria-live="polite" className="min-w-32 text-center text-sm font-medium capitalize text-ink">
            {monthLabel}
          </p>
          {isCurrentMonth ? (
            <span
              aria-disabled="true"
              aria-label={t("Next month")}
              className="grid size-11 place-items-center rounded-full bg-stone-soft text-muted"
            >
              <ArrowRight aria-hidden="true" size={18} />
            </span>
          ) : (
            <Link
              aria-label={t("Next month")}
              className="grid size-11 place-items-center rounded-full bg-surface text-ink transition-colors hover:bg-stone-soft focus-visible:outline-2 focus-visible:outline-brand"
              href={reportHref(monthOffset(report.month, 1), professionalFilter)}
            >
              <ArrowRight aria-hidden="true" size={18} />
            </Link>
          )}
        </nav>

        {/* {workspace.role === "owner" ? (
          <form
            action="/workspace/reports"
            className="flex flex-wrap items-center gap-2"
            method="get"
          >
            <input name="month" type="hidden" value={report.month} />
            <label className="sr-only" htmlFor="report-professional">
              {t("Professional")}
            </label>
            <select
              className="min-h-11 max-w-full rounded-full border border-line bg-surface px-4 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20"
              defaultValue={report.selectedProfessionalId ?? ""}
              id="report-professional"
              name="professional"
            >
              <option value="">{t("All professionals")}</option>
              {report.professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.name}
                </option>
              ))}
            </select>
            <button
              className="min-h-11 rounded-full bg-ink px-4 text-sm text-white transition-colors hover:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              type="submit"
            >
              {t("Apply filter")}
            </button>
          </form>
        ) : null} */}
      </div>

      <section
        aria-label={t("Monthly summary")}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        <StatCard
          caption={monthLabel}
          label={t("Revenue")}
          tone="brand"
          value={formatCurrency(
            report.revenueMinorUnits / 100,
            workspace.currency,
            locale,
          )}
        />
        <StatCard
          caption={monthLabel}
          label={t("Completed visits")}
          tone="leaf"
          value={formatNumber(report.completedAppointments, locale)}
        />
        <StatCard
          caption={t("per completed visit")}
          label={t("Average ticket")}
          tone="sun"
          value={formatCurrency(averageTicket, workspace.currency, locale)}
        />
        <StatCard
          caption={monthLabel}
          label={t("Customers served")}
          tone="ink"
          value={formatNumber(report.customersServed, locale)}
        />
      </section>

      {report.completedAppointments === 0 ? (
        <p className="rounded-card bg-surface p-4 text-sm text-muted" role="status">
          {t("No completed appointments for this month.")}
        </p>
      ) : null}

      <ReportChart
        currency={workspace.currency}
        locale={locale}
        report={report}
      />

      <Card className="p-4 sm:p-5">
        <SectionTitle title={t("Top services")} />
        {report.topServices.length > 0 ? (
          <ol className="mt-4 space-y-4">
            {report.topServices.map((service) => {
              const maxCount = report.topServices[0].count;
              return (
                <li key={service.name}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate text-ink">
                      {service.name === "Other" ? t("Other") : service.name}
                    </span>
                    <span className="shrink-0 text-caption text-muted">
                      {formatNumber(service.count, locale)} ·{" "}
                      {formatCurrency(
                        service.revenueMinorUnits / 100,
                        workspace.currency,
                        locale,
                      )}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-2 h-2 overflow-hidden rounded-full bg-stone-soft"
                  >
                    <span
                      className="block h-full rounded-full bg-brand"
                      style={{
                        width: `${Math.max(4, (service.count / maxCount) * 100)}%`,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-muted">
            {t("No completed service activity for this month.")}
          </p>
        )}
      </Card>

      {workspace.role === "owner" && !report.selectedProfessionalId ? (
        <Card className="p-4 sm:p-5">
          <SectionTitle title={t("By professional")} />
          {report.professionalBreakdown.length > 0 ? (
            <ol className="mt-4 divide-y divide-line">
              {report.professionalBreakdown.map((professional) => {
                const initials = professional.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0] ?? "")
                  .join("")
                  .toUpperCase();
                return (
                  <li
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    key={professional.id}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-medium text-brand-deep"
                      >
                        {initials}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {professional.name}
                        </span>
                        <span className="text-caption text-muted">
                          {formatNumber(professional.count, locale)}{" "}
                          {t("Completed visits").toLowerCase()}
                        </span>
                      </span>
                    </div>
                    <span className="shrink-0 text-sm font-medium text-ink">
                      {formatCurrency(
                        professional.revenueMinorUnits / 100,
                        workspace.currency,
                        locale,
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-muted">
              {t("No professional activity for this month.")}
            </p>
          )}
        </Card>
      ) : null}
    </ReportsShell>
  );
}
