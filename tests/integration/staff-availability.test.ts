import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import { calculateStaffAvailability } from "@/features/appointments/staff-availability.service";

const user: SessionUser = {
  uid: "staff-availability-owner",
  email: "availability@example.test",
  displayName: "Availability Owner",
  emailVerified: true,
};
const staffUser: SessionUser = {
  uid: "staff-availability-member",
  email: "staff-availability@example.test",
  displayName: "Assigned Staff",
  emailVerified: true,
};

const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
let tenantId = "";

describe("staff appointment availability", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant, { name: "Availability studio" });
    batch.set(tenant.collection("members").doc(user.uid), {
      userId: user.uid,
      role: "owner",
      status: "active",
      professionalId: "professional-one",
    });
    batch.set(tenant.collection("members").doc(staffUser.uid), {
      userId: staffUser.uid,
      role: "staff",
      status: "active",
      professionalId: "professional-one",
    });
    batch.set(tenant.collection("settings").doc("general"), {
      timeZone: "UTC",
      operatingHours: Object.fromEntries(
        weekdays.map((day) => [day, { open: "09:00", close: "12:00", closed: false }]),
      ),
    });
    batch.set(tenant.collection("professionals").doc("professional-one"), {
      name: "Professional One",
      serviceIds: ["service-one"],
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("professional-two"), {
      name: "Professional Two",
      serviceIds: [],
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("inactive-professional"), {
      name: "Inactive Professional",
      serviceIds: ["service-one"],
      status: "inactive",
    });
    batch.set(tenant.collection("services").doc("service-one"), {
      name: "Long service",
      durationMinutes: 60,
      priceMinorUnits: 5000,
      status: "active",
    });
    batch.set(tenant.collection("appointments").doc("existing"), {
      professionalId: "professional-one",
      startAtUtc: Timestamp.fromDate(new Date("2026-12-07T09:00:00.000Z")),
      endAtUtc: Timestamp.fromDate(new Date("2026-12-07T09:30:00.000Z")),
      status: "Scheduled",
    });
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  it("returns available 30-minute starts and defaults from the workspace member", async () => {
    const result = await calculateStaffAvailability(user, tenantId, {
      startDate: "2026-12-07",
      endDate: "2026-12-07",
      professionalId: "professional-one",
      serviceIds: ["service-one"],
    });

    expect(result.defaultProfessionalId).toBe("professional-one");
    expect(result.durationMinutes).toBe(60);
    expect(result.days[0]).toMatchObject({
      date: "2026-12-07",
      fullyBooked: false,
      availableProfessionalIds: ["professional-one"],
      availableTimes: ["09:30", "10:00", "10:30", "11:00"],
    });
  });

  it("marks the date available when any active professional has a free 30-minute slot", async () => {
    const result = await calculateStaffAvailability(user, tenantId, {
      startDate: "2026-12-07",
      endDate: "2026-12-07",
    });

    expect(result.days[0]).toMatchObject({
      fullyBooked: false,
      availableProfessionalIds: ["professional-one", "professional-two"],
      availableTimes: [],
    });
  });

  it("rejects inactive professionals and services the professional cannot provide", async () => {
    await expect(calculateStaffAvailability(user, tenantId, {
      startDate: "2026-12-07",
      endDate: "2026-12-07",
      professionalId: "inactive-professional",
    })).rejects.toThrow("Choose an active professional");
    await expect(calculateStaffAvailability(user, tenantId, {
      startDate: "2026-12-07",
      endDate: "2026-12-07",
      professionalId: "professional-two",
      serviceIds: ["service-one"],
    })).rejects.toThrow("not assigned to every selected service");
  });

  it("limits staff availability to their assigned professional", async () => {
    const result = await calculateStaffAvailability(staffUser, tenantId, {
      startDate: "2026-12-07",
      endDate: "2026-12-07",
    });
    expect(result.defaultProfessionalId).toBe("professional-one");
    expect(result.days[0].availableProfessionalIds).toEqual(["professional-one"]);

    await expect(calculateStaffAvailability(staffUser, tenantId, {
      startDate: "2026-12-07",
      endDate: "2026-12-07",
      professionalId: "professional-two",
    })).rejects.toThrow("assigned professional");
  });
});
