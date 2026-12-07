import type {
  AppointmentAvailability,
  AppointmentAvailabilityLoader,
} from "@/features/appointments/appointment-flow.types";

export const fetchPublicAppointmentAvailability: AppointmentAvailabilityLoader = async (
  tenantId,
  query,
  signal,
) => {
  const params = new URLSearchParams({ startDate: query.startDate, endDate: query.endDate });
  if (query.professionalId) params.set("professionalId", query.professionalId);
  query.serviceIds?.forEach((serviceId) => params.append("serviceIds", serviceId));
  const response = await fetch(
    `/api/public/workspaces/${encodeURIComponent(tenantId)}/availability?${params}`,
    { signal },
  );
  const result = await response.json() as AppointmentAvailability & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Availability could not be loaded.");
  return result;
};
