import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { backfillProfessionalLastVisits } from "../../scripts/backfill-professional-last-visits";

let tenantId = "";

describe("professional last-visit backfill", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant.collection("customers").doc("customer-one"), {
      name: "Customer One",
      lastVisitAt: Timestamp.fromDate(new Date("2026-06-05T10:00:00.000Z")),
    });
    batch.set(tenant.collection("appointments").doc("first-pro-visit"), {
      customerId: "customer-one",
      professionalId: "professional-one",
      startAtUtc: Timestamp.fromDate(new Date("2026-05-01T10:00:00.000Z")),
      status: "Completed",
    });
    batch.set(tenant.collection("appointments").doc("latest-first-pro-visit"), {
      customerId: "customer-one",
      professionalId: "professional-one",
      startAtUtc: Timestamp.fromDate(new Date("2026-06-01T10:00:00.000Z")),
      status: "Completed",
    });
    batch.set(tenant.collection("appointments").doc("second-pro-visit"), {
      customerId: "customer-one",
      professionalId: "professional-two",
      startAtUtc: Timestamp.fromDate(new Date("2026-06-03T10:00:00.000Z")),
      status: "Completed",
    });
    batch.set(tenant.collection("appointments").doc("scheduled-visit"), {
      customerId: "customer-one",
      professionalId: "professional-one",
      startAtUtc: Timestamp.fromDate(new Date("2026-06-06T10:00:00.000Z")),
      status: "Scheduled",
    });
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  it("backfills latest completed visit per professional idempotently", async () => {
    const firstRun = await backfillProfessionalLastVisits(adminDb, [tenantId]);
    const customer = await adminDb
      .doc(`tenants/${tenantId}/customers/customer-one`)
      .get();

    expect(firstRun.customersUpdated).toBe(1);
    expect(customer.get("lastVisitByProfessional")).toMatchObject({
      "professional-one": Timestamp.fromDate(new Date("2026-06-01T10:00:00.000Z")),
      "professional-two": Timestamp.fromDate(new Date("2026-06-03T10:00:00.000Z")),
    });
    expect(customer.get("lastVisitAt").toDate()).toEqual(
      new Date("2026-06-05T10:00:00.000Z"),
    );

    const secondRun = await backfillProfessionalLastVisits(adminDb, [tenantId]);
    expect(secondRun.customersUpdated).toBe(0);
  });
});
