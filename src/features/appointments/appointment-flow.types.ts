export type AppointmentFlowStep = "date" | "time" | "client" | "service" | "confirm" | "complete";

export type AppointmentServiceOption = {
  id: string;
  name: string;
  durationMinutes: number;
  priceMinorUnits: number;
};

export type AppointmentProfessionalOption = {
  id: string;
  name: string;
  serviceIds: string[];
};

export type AppointmentFlowClient = {
  id: string;
  name: string;
  phone: string;
  lastVisitAt: string | null;
  isNewlyCreated: boolean;
};

export type AppointmentAvailabilityDay = {
  date: string;
  fullyBooked: boolean;
  availableProfessionalIds: string[];
  availableTimes: string[];
};

export type AppointmentAvailability = {
  timeZone: string;
  durationMinutes: number;
  defaultProfessionalId: string | null;
  days: AppointmentAvailabilityDay[];
};

export type AppointmentAvailabilityQuery = {
  startDate: string;
  endDate: string;
  professionalId?: string;
  serviceIds?: string[];
};

export type AppointmentAvailabilityLoader = (
  tenantId: string,
  query: AppointmentAvailabilityQuery,
  signal: AbortSignal,
) => Promise<AppointmentAvailability>;
