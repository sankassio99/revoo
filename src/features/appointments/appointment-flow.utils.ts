import { formatDate } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locale";
import type {
  AppointmentAvailability,
  AppointmentAvailabilityLoader,
  AppointmentAvailabilityQuery,
} from "@/features/appointments/appointment-flow.types";

export function addCalendarDays(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

export function getCalendarGridStart(month: string) {
  const firstDay = new Date(`${month}-01T00:00:00.000Z`);
  const offset = firstDay.getUTCDay();
  return addCalendarDays(`${month}-01`, -offset);
}

export function formatCalendarDate(value: string, locale: Locale, options: Intl.DateTimeFormatOptions = {}) {
  return formatDate(new Date(`${value}T00:00:00.000Z`), locale, {
    timeZone: "UTC",
    ...options,
  });
}

export function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  const visible = digits.slice(-4);
  return `••• ${visible}`;
}

export const fetchAppointmentAvailability: AppointmentAvailabilityLoader = async (
  tenantId: string,
  query: AppointmentAvailabilityQuery,
  signal: AbortSignal,
) => {
  const params = new URLSearchParams({
    startDate: query.startDate,
    endDate: query.endDate,
  });
  if (query.professionalId) params.set("professionalId", query.professionalId);
  query.serviceIds?.forEach((serviceId) => params.append("serviceIds", serviceId));
  const response = await fetch(
    `/api/workspaces/${encodeURIComponent(tenantId)}/availability?${params}`,
    { signal },
  );
  const result = await response.json() as AppointmentAvailability & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Availability could not be loaded.");
  return result;
}
