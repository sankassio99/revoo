import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { getDashboardOverview } from "@/features/dashboard/dashboard.service";
import type { SessionUser } from "@/lib/auth/session";

const user: SessionUser = {
  uid: "dashboard-test-owner",
  email: "dashboard@example.test",
  displayName: "Dashboard Owner",
  emailVerified: true,
};
const staffUser: SessionUser = {
  uid: "dashboard-test-staff",
  email: "dashboard-staff@example.test",
  displayName: "Dashboard Staff",
  emailVerified: true,
};
const now = new Date("2025-06-15T12:00:00.000Z");
let tenantId = "";

describe("workspace dashboard and follow-up eligibility", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant, { name: "Dashboard studio", currency: "EUR", timeZone: "UTC" });
    batch.set(tenant.collection("members").doc(user.uid), { role: "owner", status: "active" });
    batch.set(tenant.collection("members").doc(staffUser.uid), {
      role: "staff",
      status: "active",
      professionalId: "professional-1",
    });
    batch.set(tenant.collection("professionals").doc("professional-1"), {
      name: "Professional One",
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("professional-2"), {
      name: "Professional Two",
      status: "active",
    });
    batch.set(tenant.collection("settings").doc("general"), {
      timeZone: "UTC",
      reactivationIntervalDays: 30,
    });
    batch.set(tenant.collection("customers").doc("customer-follow-up"), {
      name: "Eligible customer",
      phone: "+15551234567",
      email: null,
      isArchived: false,
      lastVisitAt: Timestamp.fromDate(new Date("2025-06-01T10:00:00.000Z")),
      lastVisitByProfessional: {
        "professional-1": Timestamp.fromDate(new Date("2025-05-01T10:00:00.000Z")),
        "professional-2": Timestamp.fromDate(new Date("2025-06-01T10:00:00.000Z")),
      },
      communicationPreferences: { whatsappMarketing: "granted" },
    });
    batch.set(tenant.collection("customers").doc("customer-no-consent"), {
      name: "No marketing permission",
      phone: "+15551234568",
      isArchived: false,
      lastVisitAt: Timestamp.fromDate(new Date("2025-05-01T10:00:00.000Z")),
      lastVisitByProfessional: {
        "professional-1": Timestamp.fromDate(new Date("2025-05-01T10:00:00.000Z")),
      },
      communicationPreferences: { whatsappMarketing: "denied" },
    });
    batch.set(tenant.collection("customers").doc("customer-recent"), {
      name: "Recent visitor",
      phone: "+15551234569",
      isArchived: false,
      lastVisitAt: Timestamp.fromDate(new Date("2025-06-01T10:00:00.000Z")),
      lastVisitByProfessional: {
        "professional-1": Timestamp.fromDate(new Date("2025-06-01T10:00:00.000Z")),
      },
      communicationPreferences: { whatsappMarketing: "granted" },
    });
    batch.set(tenant.collection("customers").doc("customer-archived"), {
      name: "Archived customer",
      isArchived: true,
    });

    const appointments = tenant.collection("appointments");
    batch.set(appointments.doc("completed-with-charge"), {
      customerId: "customer-follow-up",
      professionalId: "professional-1",
      startAtUtc: Timestamp.fromDate(new Date("2025-06-15T09:00:00.000Z")),
      endAtUtc: Timestamp.fromDate(new Date("2025-06-15T10:00:00.000Z")),
      status: "Completed",
      amountChargedMinorUnits: 3200,
      serviceSnapshot: { priceMinorUnits: 5000 },
    });
    batch.set(appointments.doc("completed-default-charge"), {
      customerId: "customer-follow-up",
      professionalId: "professional-1",
      startAtUtc: Timestamp.fromDate(new Date("2025-06-15T10:00:00.000Z")),
      endAtUtc: Timestamp.fromDate(new Date("2025-06-15T11:00:00.000Z")),
      status: "Completed",
      amountChargedMinorUnits: null,
      serviceSnapshot: { priceMinorUnits: 2200 },
    });
    batch.set(appointments.doc("scheduled"), {
      customerId: "customer-recent",
      professionalId: "professional-1",
      startAtUtc: Timestamp.fromDate(new Date("2025-06-15T11:00:00.000Z")),
      endAtUtc: Timestamp.fromDate(new Date("2025-06-15T12:00:00.000Z")),
      status: "Scheduled",
      serviceSnapshot: { priceMinorUnits: 8000 },
    });
    batch.set(appointments.doc("cancelled"), {
      customerId: "customer-no-consent",
      professionalId: "professional-1",
      startAtUtc: Timestamp.fromDate(new Date("2025-06-15T12:00:00.000Z")),
      endAtUtc: Timestamp.fromDate(new Date("2025-06-15T13:00:00.000Z")),
      status: "Cancelled",
      serviceSnapshot: { priceMinorUnits: 9000 },
    });
    batch.set(appointments.doc("other-professional"), {
      customerId: "customer-recent",
      professionalId: "professional-2",
      startAtUtc: Timestamp.fromDate(new Date("2025-06-15T13:00:00.000Z")),
      endAtUtc: Timestamp.fromDate(new Date("2025-06-15T14:00:00.000Z")),
      status: "Completed",
      amountChargedMinorUnits: 900,
      serviceSnapshot: { priceMinorUnits: 900 },
    });
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  it("counts each status and calculates revenue from completed appointments only", async () => {
    const overview = await getDashboardOverview(user, tenantId, "UTC", now);

    expect(overview.totalAppointments).toBe(5);
    expect(overview.totalCustomers).toBe(3);
    expect(overview.statusCounts).toEqual({
      Scheduled: 1,
      Confirmed: 0,
      Completed: 3,
      Cancelled: 1,
      NoShow: 0,
    });
    expect(overview.revenueMinorUnits).toBe(6300);
  });

  it("keeps owner follow-up workspace-wide and scopes staff follow-up by professional", async () => {
    const ownerOverview = await getDashboardOverview(user, tenantId, "UTC", now);
    const staffOverview = await getDashboardOverview(staffUser, tenantId, "UTC", now);

    expect(ownerOverview.followUps.map((customer) => customer.id)).not.toContain("customer-follow-up");
    expect(staffOverview.followUps.map((customer) => customer.id)).toContain("customer-follow-up");
    expect(staffOverview.followUps.map((customer) => customer.id)).not.toContain("customer-no-consent");
    expect(staffOverview.followUps.map((customer) => customer.id)).not.toContain("customer-recent");
  });

  it("scopes staff dashboard metrics and appointment previews", async () => {
    const overview = await getDashboardOverview(staffUser, tenantId, "UTC", now);

    expect(overview.totalAppointments).toBe(4);
    expect(overview.statusCounts.Completed).toBe(2);
    expect(overview.revenueMinorUnits).toBe(5400);
    expect(overview.appointments.every((appointment) =>
      appointment.professional === "Professional One",
    )).toBe(true);
  });
});
