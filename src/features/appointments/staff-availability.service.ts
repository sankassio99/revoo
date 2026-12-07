import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import { requireWorkspaceProfessional } from "@/lib/auth/authorization";
import {
  getAvailableStartTimes,
  type AppointmentInterval,
} from "@/features/public-booking/availability.domain";
import { staffAvailabilityQuerySchema } from "@/features/appointments/availability.schema";
import { getLocalDayBounds, localDateTimeToUtc } from "@/lib/domain/time";
import { timeZoneSchema } from "@/lib/validation/common";

type Professional = {
  id: string;
  serviceIds: string[];
};

export class StaffAvailabilityError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "StaffAvailabilityError";
  }
}

function addCalendarDays(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

function calendarDates(startDate: string, endDate: string) {
  const dates: string[] = [];
  for (let date = startDate; date <= endDate; date = addCalendarDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

function appointmentIntervals(
  documents: FirebaseFirestore.QueryDocumentSnapshot[],
): AppointmentInterval[] {
  return documents.flatMap((document) => {
    if (document.get("status") === "Cancelled") return [];
    const start = document.get("startAtUtc");
    const end = document.get("endAtUtc");
    if (typeof start?.toDate !== "function" || typeof end?.toDate !== "function") return [];
    return [{
      startAt: start.toDate(),
      endAt: end.toDate(),
      status: String(document.get("status") ?? "Scheduled"),
    }];
  });
}

export async function calculateStaffAvailability(
  user: SessionUser,
  tenantId: string,
  input: unknown,
) {
  const parsed = staffAvailabilityQuerySchema.safeParse(input);
  if (!parsed.success) {
    throw new StaffAvailabilityError("Choose a valid date range and professional.", 400);
  }
  const membership = await requireWorkspaceProfessional(
    user,
    tenantId,
    parsed.data.professionalId,
  );

  const settingsRef = adminDb.doc(`tenants/${tenantId}/settings/general`);
  const professionalCollection = adminDb.collection(`tenants/${tenantId}/professionals`);
  const [settings, professionalsSnapshot] = await Promise.all([
    settingsRef.get(),
    membership.role === "owner"
      ? professionalCollection.where("status", "==", "active").get()
      : adminDb.doc(
          `tenants/${tenantId}/professionals/${membership.professionalId}`,
        ).get(),
  ]);
  const timeZone = timeZoneSchema.safeParse(settings.get("timeZone"));
  if (!settings.exists || !timeZone.success) {
    throw new StaffAvailabilityError("Set a valid workspace time zone before booking.", 400);
  }

  const professionalDocuments = "docs" in professionalsSnapshot
    ? professionalsSnapshot.docs
    : [professionalsSnapshot];
  const professionals: Professional[] = professionalDocuments.map((document) => ({
    id: document.id,
    serviceIds: Array.isArray(document.get("serviceIds"))
      ? document.get("serviceIds") as string[]
      : [],
  }));
  const selectedProfessionalId =
    membership.role === "staff"
      ? membership.professionalId
      : parsed.data.professionalId;
  const selectedProfessional = selectedProfessionalId
    ? professionals.find((professional) => professional.id === selectedProfessionalId)
    : undefined;
  if (selectedProfessionalId && !selectedProfessional) {
    throw new StaffAvailabilityError("Choose an active professional in this workspace.", 400);
  }

  let durationMinutes = 30;
  if (parsed.data.serviceIds) {
    const serviceSnapshots = await adminDb.getAll(
      ...parsed.data.serviceIds.map((serviceId) =>
        adminDb.doc(`tenants/${tenantId}/services/${serviceId}`),
      ),
    );
    if (serviceSnapshots.some((service) => !service.exists || service.get("status") !== "active")) {
      throw new StaffAvailabilityError("Choose active services in this workspace.", 400);
    }
    const serviceDurations = serviceSnapshots.map((service) => service.get("durationMinutes"));
    if (!serviceDurations.every((duration) => Number.isSafeInteger(duration) && duration > 0)) {
      throw new StaffAvailabilityError("Selected services have invalid booking details.", 400);
    }
    durationMinutes = (serviceDurations as number[]).reduce((total, duration) => total + duration, 0);
    if (!Number.isSafeInteger(durationMinutes)) {
      throw new StaffAvailabilityError("Selected service duration exceeds the supported range.", 400);
    }
    if (!selectedProfessional || !parsed.data.serviceIds.every((id) => selectedProfessional.serviceIds.includes(id))) {
      throw new StaffAvailabilityError("This professional is not assigned to every selected service.", 400);
    }
  }

  const firstDay = localDateTimeToUtc(`${parsed.data.startDate}T12:00`, timeZone.data);
  const afterLastDay = localDateTimeToUtc(
    `${addCalendarDays(parsed.data.endDate, 1)}T12:00`,
    timeZone.data,
  );
  const rangeStart = getLocalDayBounds(firstDay, timeZone.data).start;
  const rangeEnd = getLocalDayBounds(afterLastDay, timeZone.data).start;
  const targetProfessionals = selectedProfessional ? [selectedProfessional] : professionals;
  const appointmentsByProfessional = await Promise.all(
    targetProfessionals.map(async (professional) => {
      const snapshots = await adminDb
        .collection(`tenants/${tenantId}/appointments`)
        .where("professionalId", "==", professional.id)
        .where("startAtUtc", ">=", Timestamp.fromDate(rangeStart))
        .where("startAtUtc", "<", Timestamp.fromDate(rangeEnd))
        .get();
      return [professional.id, appointmentIntervals(snapshots.docs)] as const;
    }),
  );
  const intervalsByProfessional = new Map(appointmentsByProfessional);
  const operatingHours = settings.get("operatingHours") ?? {};
  const dates = calendarDates(parsed.data.startDate, parsed.data.endDate);
  const days = dates.map((date) => {
    const availableProfessionalIds = targetProfessionals.flatMap((professional) => {
      const availableTimes = getAvailableStartTimes({
        date,
        timeZone: timeZone.data,
        operatingHours,
        durationMinutes,
        appointments: intervalsByProfessional.get(professional.id) ?? [],
        professionalServiceIds: professional.serviceIds,
        selectedServiceIds: parsed.data.serviceIds,
        gridMinutes: 30,
      });
      return availableTimes.length ? [professional.id] : [];
    });
    const selectedDayIntervals = selectedProfessional
      ? intervalsByProfessional.get(selectedProfessional.id) ?? []
      : [];
    const availableTimes = selectedProfessional
      ? getAvailableStartTimes({
          date,
          timeZone: timeZone.data,
          operatingHours,
          durationMinutes,
          appointments: selectedDayIntervals,
          professionalServiceIds: selectedProfessional.serviceIds,
          selectedServiceIds: parsed.data.serviceIds,
          gridMinutes: 30,
        })
      : [];
    return {
      date,
      fullyBooked: availableProfessionalIds.length === 0,
      availableProfessionalIds,
      availableTimes,
    };
  });

  return {
    timeZone: timeZone.data,
    durationMinutes,
    defaultProfessionalId:
      membership.professionalId &&
      professionals.some((professional) => professional.id === membership.professionalId)
        ? membership.professionalId
        : null,
    days,
  };
}
