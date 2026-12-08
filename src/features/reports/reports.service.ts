import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import { requireWorkspaceProfessional } from "@/lib/auth/authorization";
import {
  getLocalDateKey,
  getLocalMonthBounds,
} from "@/lib/domain/time";
import { normalizeReportMonth } from "@/features/reports/reports.domain";

const UNKNOWN_SERVICE = "Other";
const OTHER_PROFESSIONAL = "Professional";

type ReportAppointment = {
  customerId: string | null;
  professionalId: string | null;
  localDate: string;
  serviceName: string;
  amountMinorUnits: number | null;
};

type ReportTotal = {
  count: number;
  revenueMinorUnits: number;
};

export type WorkspaceReport = {
  month: string;
  timeZone: string;
  revenueMinorUnits: number;
  completedAppointments: number;
  customersServed: number;
  dailyRevenue: Array<{ date: string; revenueMinorUnits: number }>;
  bestRevenueDay: string | null;
  topServices: Array<{ name: string; count: number; revenueMinorUnits: number }>;
  professionals: Array<{ id: string; name: string }>;
  selectedProfessionalId: string | null;
  professionalBreakdown: Array<{
    id: string;
    name: string;
    count: number;
    revenueMinorUnits: number;
  }>;
};

function isValidAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function addMinorUnits(total: number, amount: number) {
  const result = total + amount;
  if (!Number.isSafeInteger(result)) {
    throw new Error("Report revenue exceeds the supported monetary range.");
  }
  return result;
}

function readAppointmentAmount(data: FirebaseFirestore.DocumentData) {
  if (isValidAmount(data.amountChargedMinorUnits)) {
    return data.amountChargedMinorUnits;
  }
  const snapshot = data.serviceSnapshot;
  return snapshot && isValidAmount(snapshot.priceMinorUnits)
    ? snapshot.priceMinorUnits
    : null;
}

function safeName(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

async function getDocumentsByIds(
  collectionPath: string,
  ids: string[],
) {
  const snapshots: FirebaseFirestore.DocumentSnapshot[] = [];
  for (let index = 0; index < ids.length; index += 100) {
    const references = ids
      .slice(index, index + 100)
      .map((id) => adminDb.doc(`${collectionPath}/${id}`));
    if (references.length) snapshots.push(...await adminDb.getAll(...references));
  }
  return snapshots;
}

export async function getWorkspaceReport(
  user: SessionUser,
  tenantId: string,
  options: {
    month?: string;
    professionalId?: string;
  } = {},
  now = new Date(),
): Promise<WorkspaceReport> {
  const membership = await requireWorkspaceProfessional(user, tenantId);
  const tenant = await adminDb.doc(`tenants/${tenantId}`).get();
  if (!tenant.exists) throw new Error("Workspace was not found.");
  const timeZone =
    typeof tenant.get("timeZone") === "string" ? tenant.get("timeZone") : "UTC";
  const month = normalizeReportMonth(options.month, now, timeZone);
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const monthBounds = getLocalMonthBounds(year, monthNumber, timeZone);

  let activeProfessionals: Array<{ id: string; name: string }> = [];
  let selectedProfessionalId: string | null = null;
  if (membership.role === "owner") {
    const snapshot = await adminDb
      .collection(`tenants/${tenantId}/professionals`)
      .get();
    activeProfessionals = snapshot.docs
      .filter((professional) => professional.get("status") === "active")
      .map((professional) => ({
        id: professional.id,
        name: safeName(professional.get("name"), OTHER_PROFESSIONAL),
      }))
      .sort((first, second) => first.name.localeCompare(second.name));
    if (options.professionalId) {
      selectedProfessionalId =
        activeProfessionals.find(
          (professional) => professional.id === options.professionalId,
        )?.id ?? null;
    }
  }

  const scopedProfessionalId =
    membership.role === "staff"
      ? membership.professionalId
      : selectedProfessionalId;
  let appointmentsQuery = adminDb
    .collection(`tenants/${tenantId}/appointments`)
    .where("startAtUtc", ">=", Timestamp.fromDate(monthBounds.start))
    .where("startAtUtc", "<", Timestamp.fromDate(monthBounds.end));
  if (scopedProfessionalId) {
    appointmentsQuery = appointmentsQuery.where(
      "professionalId",
      "==",
      scopedProfessionalId,
    );
  }
  const appointmentsSnapshot = await appointmentsQuery.get();
  const dailyTotals = new Map<string, number>();
  const serviceTotals = new Map<string, ReportTotal>();
  const professionalTotals = new Map<string, ReportTotal>();
  const completed: ReportAppointment[] = [];
  let revenueMinorUnits = 0;

  for (const appointment of appointmentsSnapshot.docs) {
    const data = appointment.data();
    if (data.status !== "Completed" || !(data.startAtUtc instanceof Timestamp)) {
      continue;
    }
    const amountMinorUnits = readAppointmentAmount(data);
    const serviceSnapshot =
      typeof data.serviceSnapshot === "object" && data.serviceSnapshot !== null
        ? data.serviceSnapshot
        : {};
    const serviceName = safeName(serviceSnapshot.name, UNKNOWN_SERVICE);
    const localDate = getLocalDateKey(data.startAtUtc.toDate(), timeZone);
    const customerId =
      typeof data.customerId === "string" ? data.customerId : null;
    const professionalId =
      typeof data.professionalId === "string" ? data.professionalId : null;

    completed.push({
      customerId,
      professionalId,
      localDate,
      serviceName,
      amountMinorUnits,
    });

    if (amountMinorUnits !== null) {
      revenueMinorUnits = addMinorUnits(revenueMinorUnits, amountMinorUnits);
      dailyTotals.set(
        localDate,
        addMinorUnits(dailyTotals.get(localDate) ?? 0, amountMinorUnits),
      );
    }

    const service = serviceTotals.get(serviceName) ?? {
      count: 0,
      revenueMinorUnits: 0,
    };
    service.count += 1;
    if (amountMinorUnits !== null) {
      service.revenueMinorUnits = addMinorUnits(
        service.revenueMinorUnits,
        amountMinorUnits,
      );
    }
    serviceTotals.set(serviceName, service);

    if (membership.role === "owner" && !selectedProfessionalId && professionalId) {
      const professional = professionalTotals.get(professionalId) ?? {
        count: 0,
        revenueMinorUnits: 0,
      };
      professional.count += 1;
      if (amountMinorUnits !== null) {
        professional.revenueMinorUnits = addMinorUnits(
          professional.revenueMinorUnits,
          amountMinorUnits,
        );
      }
      professionalTotals.set(professionalId, professional);
    }
  }

  const customerIds = [...new Set(
    completed
      .map((appointment) => appointment.customerId)
      .filter((id): id is string => id !== null),
  )];
  const customers = await getDocumentsByIds(
    `tenants/${tenantId}/customers`,
    customerIds,
  );
  const customersServed = customers.filter((customer) =>
    customer.exists &&
    customer.get("isArchived") !== true &&
    customer.get("archivedAt") === undefined,
  ).length;

  const numberOfDays = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const dailyRevenue = Array.from({ length: numberOfDays }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    const date = `${month}-${day}`;
    return { date, revenueMinorUnits: dailyTotals.get(date) ?? 0 };
  });
  const bestRevenueDay =
    dailyRevenue.reduce<{ date: string; revenueMinorUnits: number } | null>(
      (best, day) =>
        day.revenueMinorUnits > (best?.revenueMinorUnits ?? 0) ? day : best,
      null,
    )?.date ?? null;
  const topServices = [...serviceTotals.entries()]
    .map(([name, total]) => ({ name, ...total }))
    .sort(
      (first, second) =>
        second.count - first.count ||
        second.revenueMinorUnits - first.revenueMinorUnits ||
        first.name.localeCompare(second.name),
    )
    .slice(0, 4);

  let professionalBreakdown: WorkspaceReport["professionalBreakdown"] = [];
  if (membership.role === "owner" && !selectedProfessionalId) {
    const professionalIds = [...professionalTotals.keys()];
    const professionalDocuments = await getDocumentsByIds(
      `tenants/${tenantId}/professionals`,
      professionalIds,
    );
    const professionalNames = new Map(
      professionalDocuments.map((professional) => [
        professional.id,
        safeName(professional.get("name"), OTHER_PROFESSIONAL),
      ]),
    );
    professionalBreakdown = [...professionalTotals.entries()]
      .map(([id, total]) => ({
        id,
        name: professionalNames.get(id) ?? OTHER_PROFESSIONAL,
        ...total,
      }))
      .sort(
        (first, second) =>
          second.revenueMinorUnits - first.revenueMinorUnits ||
          first.name.localeCompare(second.name),
      );
  }

  return {
    month,
    timeZone,
    revenueMinorUnits,
    completedAppointments: completed.length,
    customersServed,
    dailyRevenue,
    bestRevenueDay,
    topServices,
    professionals: membership.role === "owner" ? activeProfessionals : [],
    selectedProfessionalId,
    professionalBreakdown,
  };
}
