import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { getCustomerAppointmentHistory, getCustomer, listCustomers, updateCustomer } from "@/features/customers/customer.service";
import { listCatalog, createService } from "@/features/catalog/catalog.service";
import { getWorkspaceSettings } from "@/features/workspaces/workspace-settings.service";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";

const owner: SessionUser = {
  uid: "workspace-scope-owner",
  email: "scope-owner@example.test",
  displayName: "Scope Owner",
  emailVerified: true,
};
const staff: SessionUser = {
  uid: "workspace-scope-staff",
  email: "scope-staff@example.test",
  displayName: "Scope Staff",
  emailVerified: true,
};

let tenantId = "";

describe("workspace data scope", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant, { name: "Scope studio" });
    batch.set(tenant.collection("members").doc(owner.uid), {
      role: "owner",
      status: "active",
    });
    batch.set(tenant.collection("members").doc(staff.uid), {
      role: "staff",
      status: "active",
      professionalId: "professional-one",
    });
    batch.set(tenant.collection("professionals").doc("professional-one"), {
      name: "Professional One",
      status: "active",
      serviceIds: ["service-active"],
    });
    batch.set(tenant.collection("professionals").doc("professional-two"), {
      name: "Professional Two",
      status: "active",
      serviceIds: ["service-active"],
    });
    batch.set(tenant.collection("services").doc("service-active"), {
      name: "Active service",
      durationMinutes: 30,
      priceMinorUnits: 2000,
      status: "active",
    });
    batch.set(tenant.collection("services").doc("service-inactive"), {
      name: "Inactive service",
      durationMinutes: 30,
      priceMinorUnits: 2000,
      status: "inactive",
    });
    batch.set(tenant.collection("customers").doc("shared-customer"), {
      name: "Shared customer",
      phone: "+15551234567",
      isArchived: false,
    });
    batch.set(tenant.collection("appointments").doc("staff-appointment"), {
      customerId: "shared-customer",
      professionalId: "professional-one",
      serviceIds: ["service-active"],
      startAtUtc: Timestamp.fromDate(new Date("2026-06-01T10:00:00.000Z")),
      status: "Completed",
      serviceSnapshot: { name: "Active service" },
    });
    batch.set(tenant.collection("appointments").doc("colleague-appointment"), {
      customerId: "shared-customer",
      professionalId: "professional-two",
      serviceIds: ["service-active"],
      startAtUtc: Timestamp.fromDate(new Date("2026-06-02T10:00:00.000Z")),
      status: "Completed",
      serviceSnapshot: { name: "Active service" },
    });
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  it("shares customer records but scopes appointment history by professional", async () => {
    const [staffHistory, ownerHistory, staffCustomers, customer] = await Promise.all([
      getCustomerAppointmentHistory(staff, tenantId, "shared-customer"),
      getCustomerAppointmentHistory(owner, tenantId, "shared-customer"),
      listCustomers(staff, tenantId),
      getCustomer(staff, tenantId, "shared-customer"),
    ]);

    expect(staffCustomers.map((record) => record.id)).toContain("shared-customer");
    expect(staffHistory?.map((appointment) => appointment.id)).toEqual([
      "staff-appointment",
    ]);
    expect(ownerHistory?.map((appointment) => appointment.id)).toEqual([
      "colleague-appointment",
      "staff-appointment",
    ]);
    expect(customer).not.toHaveProperty("lastVisitByProfessional");
  });

  it("allows staff to manage shared customers and read only active services and their professional", async () => {
    await updateCustomer(staff, tenantId, "shared-customer", {
      phone: "+15557654321",
    });
    const catalog = await listCatalog(staff, tenantId);

    expect((await getCustomer(staff, tenantId, "shared-customer"))?.phone).toBe(
      "+15557654321",
    );
    expect(catalog.services.map((service) => service.id)).toEqual(["service-active"]);
    expect(catalog.professionals.map((professional) => professional.id)).toEqual([
      "professional-one",
    ]);
    await expect(createService(staff, tenantId, {
      name: "Unauthorized service",
      durationMinutes: 30,
      priceMinorUnits: 1000,
    })).rejects.toThrow("Only workspace owners");
    await expect(getWorkspaceSettings(staff, tenantId)).rejects.toThrow(
      "Only workspace owners",
    );
  });

  it("keeps all catalog records available to owners", async () => {
    const catalog = await listCatalog(owner, tenantId);
    expect(catalog.services.map((service) => service.id)).toEqual([
      "service-active",
      "service-inactive",
    ]);
    expect(catalog.professionals.map((professional) => professional.id)).toEqual([
      "professional-one",
      "professional-two",
    ]);
  });
});
