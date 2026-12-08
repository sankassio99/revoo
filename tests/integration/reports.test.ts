import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { getWorkspaceReport } from "@/features/reports/reports.service";
import { normalizeReportMonth } from "@/features/reports/reports.domain";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";

const owner: SessionUser = {
  uid: "reports-test-owner",
  email: "reports-owner@example.test",
  displayName: "Reports Owner",
  emailVerified: true,
};
const staff: SessionUser = {
  uid: "reports-test-staff",
  email: "reports-staff@example.test",
  displayName: "Reports Staff",
  emailVerified: true,
};
const unassignedStaff: SessionUser = {
  uid: "reports-test-unassigned",
  email: "reports-unassigned@example.test",
  displayName: "Reports Unassigned",
  emailVerified: true,
};
const now = new Date("2025-03-15T12:00:00.000Z");
let tenantId = "";

describe("workspace reports", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant, {
      name: "Reports studio",
      timeZone: "Europe/Lisbon",
    });
    batch.set(tenant.collection("members").doc(owner.uid), {
      role: "owner",
      status: "active",
    });
    batch.set(tenant.collection("members").doc(staff.uid), {
      role: "staff",
      status: "active",
      professionalId: "professional-one",
    });
    batch.set(tenant.collection("members").doc(unassignedStaff.uid), {
      role: "staff",
      status: "active",
      professionalId: "professional-inactive",
    });
    batch.set(tenant.collection("professionals").doc("professional-one"), {
      name: "Professional One",
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("professional-two"), {
      name: "Professional Two",
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("professional-inactive"), {
      name: "Former Professional",
      status: "inactive",
    });
    batch.set(tenant.collection("customers").doc("customer-one"), {
      name: "Customer One",
      isArchived: false,
    });
    batch.set(tenant.collection("customers").doc("customer-two"), {
      name: "Customer Two",
      isArchived: false,
    });
    batch.set(tenant.collection("customers").doc("customer-archived"), {
      name: "Archived Customer",
      isArchived: true,
    });

    const appointments = tenant.collection("appointments");
    const appointment = (
      id: string,
      customerId: string,
      professionalId: string,
      startAt: string,
      status: string,
      serviceName: string,
      amountChargedMinorUnits: number | null,
      priceMinorUnits: number,
    ) => batch.set(appointments.doc(id), {
      customerId,
      professionalId,
      startAtUtc: Timestamp.fromDate(new Date(startAt)),
      status,
      amountChargedMinorUnits,
      serviceSnapshot: { name: serviceName, priceMinorUnits },
    });

    appointment(
      "one-completed",
      "customer-one",
      "professional-one",
      "2025-03-01T00:30:00.000Z",
      "Completed",
      "Classic cut",
      3200,
      2500,
    );
    appointment(
      "two-completed",
      "customer-one",
      "professional-one",
      "2025-03-31T22:30:00.000Z",
      "Completed",
      "Beard trim",
      -1,
      1800,
    );
    appointment(
      "three-completed",
      "customer-two",
      "professional-two",
      "2025-03-15T12:00:00.000Z",
      "Completed",
      "Classic cut",
      null,
      900,
    );
    appointment(
      "archived-customer-completed",
      "customer-archived",
      "professional-two",
      "2025-03-20T12:00:00.000Z",
      "Completed",
      "Color",
      500,
      500,
    );
    appointment(
      "scheduled",
      "customer-two",
      "professional-one",
      "2025-03-10T12:00:00.000Z",
      "Scheduled",
      "Not completed",
      10000,
      10000,
    );
    appointment(
      "next-local-month",
      "customer-two",
      "professional-two",
      "2025-04-01T00:30:00.000Z",
      "Completed",
      "Outside month",
      600,
      600,
    );
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  it("aggregates only completed visits within the workspace-local month", async () => {
    const report = await getWorkspaceReport(
      owner,
      tenantId,
      { month: "2025-03" },
      now,
    );

    expect(report.month).toBe("2025-03");
    expect(report.completedAppointments).toBe(4);
    expect(report.revenueMinorUnits).toBe(6400);
    expect(report.customersServed).toBe(2);
    expect(report.bestRevenueDay).toBe("2025-03-01");
    expect(report.dailyRevenue).toHaveLength(31);
    expect(report.dailyRevenue[0].revenueMinorUnits).toBe(3200);
    expect(report.topServices).toEqual([
      { name: "Classic cut", count: 2, revenueMinorUnits: 4100 },
      { name: "Beard trim", count: 1, revenueMinorUnits: 1800 },
      { name: "Color", count: 1, revenueMinorUnits: 500 },
    ]);
    expect(report.professionalBreakdown).toEqual([
      {
        id: "professional-one",
        name: "Professional One",
        count: 2,
        revenueMinorUnits: 5000,
      },
      {
        id: "professional-two",
        name: "Professional Two",
        count: 2,
        revenueMinorUnits: 1400,
      },
    ]);
  });

  it("keeps staff scoped to their assigned professional despite URL filter input", async () => {
    const report = await getWorkspaceReport(
      staff,
      tenantId,
      { month: "2025-03", professionalId: "professional-two" },
      now,
    );

    expect(report.completedAppointments).toBe(2);
    expect(report.revenueMinorUnits).toBe(5000);
    expect(report.customersServed).toBe(1);
    expect(report.professionals).toEqual([]);
    expect(report.professionalBreakdown).toEqual([]);
  });

  it("falls back to workspace-wide data for an unavailable owner filter", async () => {
    const report = await getWorkspaceReport(
      owner,
      tenantId,
      { month: "2025-03", professionalId: "professional-inactive" },
      now,
    );

    expect(report.selectedProfessionalId).toBeNull();
    expect(report.completedAppointments).toBe(4);
    expect(report.professionalBreakdown).toHaveLength(2);
  });

  it("normalizes invalid and future months to the current workspace month", () => {
    expect(normalizeReportMonth("2025-13", now, "Europe/Lisbon")).toBe("2025-03");
    expect(normalizeReportMonth("2025-04", now, "Europe/Lisbon")).toBe("2025-03");
    expect(normalizeReportMonth("2025-02", now, "Europe/Lisbon")).toBe("2025-02");
  });

  it("returns zeroed metrics and no best day for an empty month", async () => {
    const report = await getWorkspaceReport(
      owner,
      tenantId,
      { month: "2025-02" },
      now,
    );

    expect(report.revenueMinorUnits).toBe(0);
    expect(report.completedAppointments).toBe(0);
    expect(report.customersServed).toBe(0);
    expect(report.bestRevenueDay).toBeNull();
    expect(report.dailyRevenue).toHaveLength(28);
    expect(report.topServices).toEqual([]);
    expect(report.professionalBreakdown).toEqual([]);
  });

  it("rejects staff whose assigned professional is not active", async () => {
    await expect(
      getWorkspaceReport(unassignedStaff, tenantId, { month: "2025-03" }, now),
    ).rejects.toThrow("Ask a workspace owner to assign an active professional");
  });
});
