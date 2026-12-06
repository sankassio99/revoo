import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import {
  archiveCustomer,
  createCustomer,
  listCustomerPage,
  listCustomers,
  updateCustomer,
} from "@/features/customers/customer.service";
import { backfillCustomerEmailIndex } from "../../scripts/backfill-customer-email-index";
import type { SessionUser } from "@/lib/auth/session";

const staff: SessionUser = {
  uid: "customer-email-index-staff",
  email: "staff@example.test",
  displayName: "Staff",
  emailVerified: true,
};

const tenantIds: string[] = [];
let tenantId = "";

describe("customer email index maintenance", () => {
  beforeEach(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    tenantIds.push(tenantId);
    const batch = adminDb.batch();
    batch.set(adminDb.doc(`tenants/${tenantId}`), { name: "Index test workspace" });
    batch.set(adminDb.doc(`tenants/${tenantId}/members/${staff.uid}`), {
      role: "owner",
      status: "active",
    });
    await batch.commit();
  });

  afterAll(async () => {
    await Promise.all(tenantIds.map((id) => adminDb.recursiveDelete(adminDb.doc(`tenants/${id}`))));
    await adminDb.terminate();
  });

  async function customerIndexRows() {
    const snapshot = await adminDb.collection(`tenants/${tenantId}/customerEmailIndex`).get();
    return snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
  }

  it("creates an index entry, replaces it on email change, and removes it on archive", async () => {
    const created = await createCustomer(staff, tenantId, {
      name: "Jordan Reed",
      phone: "+1 555 222 3333",
      email: "  Jordan@Example.test ",
    });

    let rows = await customerIndexRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ customerId: created.id });
    expect(JSON.stringify(rows[0])).not.toContain("jordan@example.test");

    await updateCustomer(staff, tenantId, created.id, { email: "next@example.test" });
    rows = await customerIndexRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ customerId: created.id });
    expect(JSON.stringify(rows[0])).not.toContain("next@example.test");

    await expect(archiveCustomer(staff, tenantId, created.id)).resolves.toBe(true);
    expect(await customerIndexRows()).toHaveLength(0);
  });

  it("does not create an email index entry for customers without email", async () => {
    await createCustomer(staff, tenantId, {
      name: "No Email",
      phone: "555 222 3333",
    });

    expect(await customerIndexRows()).toHaveLength(0);
  });

  it("supports name-only clients, avoids empty-phone duplicates, and returns last visit", async () => {
    const first = await createCustomer(staff, tenantId, { name: "Name Only" });
    const second = await createCustomer(staff, tenantId, { name: "Another Name" });
    expect(second.possibleDuplicate).toBe(false);

    const lastVisitAt = new Date("2026-10-12T10:00:00.000Z");
    await adminDb.doc(`tenants/${tenantId}/customers/${first.id}`).update({
      lastVisitAt: Timestamp.fromDate(lastVisitAt),
    });
    const matches = await listCustomers(staff, tenantId, "Name Only");
    expect(matches).toEqual([
      expect.objectContaining({
        id: first.id,
        name: "Name Only",
        phone: "",
        lastVisitAt,
      }),
    ]);

    await updateCustomer(staff, tenantId, first.id, { phone: "+1 555 123 4567" });
    expect((await adminDb.doc(`tenants/${tenantId}/customers/${first.id}`).get()).get("phoneNormalized"))
      .toBe("15551234567");
  });

  it("paginates through all active clients without duplicates", async () => {
    const customers = adminDb.collection(`tenants/${tenantId}/customers`);
    const batch = adminDb.batch();
    for (let index = 0; index < 25; index += 1) {
      batch.set(customers.doc(`client-${String(index).padStart(2, "0")}`), {
        name: "Repeated name",
        isArchived: index === 24,
        phone: "",
      });
    }
    await batch.commit();

    const firstPage = await listCustomerPage(staff, tenantId);
    expect(firstPage.customers).toHaveLength(20);
    expect(firstPage.nextCursor).not.toBeNull();

    const secondPage = await listCustomerPage(staff, tenantId, firstPage.nextCursor ?? undefined);
    const allCustomers = [...firstPage.customers, ...secondPage.customers];
    expect(secondPage.customers).toHaveLength(4);
    expect(secondPage.nextCursor).toBeNull();
    expect(allCustomers.map((customer) => customer.id)).toEqual(
      Array.from({ length: 24 }, (_, index) => `client-${String(index).padStart(2, "0")}`),
    );
  });

  it("reports duplicate normalized emails and leaves an ambiguous index without choosing a customer", async () => {
    const customers = adminDb.collection(`tenants/${tenantId}/customers`);
    const first = customers.doc("duplicate-one");
    const second = customers.doc("duplicate-two");
    await Promise.all([
      first.set({ name: "First", email: "same@example.test", isArchived: false }),
      second.set({ name: "Second", email: " Same@Example.Test ", isArchived: false }),
    ]);

    const result = await backfillCustomerEmailIndex(adminDb);
    const duplicate = result.duplicates.find((item) => item.tenantId === tenantId);
    expect(duplicate).toMatchObject({
      tenantId,
      customerIds: expect.arrayContaining(["duplicate-one", "duplicate-two"]),
    });
    expect(duplicate?.customerIds).toHaveLength(2);

    const index = await adminDb.doc(`tenants/${tenantId}/customerEmailIndex/${duplicate?.emailKey}`).get();
    expect(index.data()).toMatchObject({ status: "ambiguous" });
    expect(index.get("customerId")).toBeUndefined();
    expect(JSON.stringify(index.data())).not.toContain("same@example.test");
  });
});
