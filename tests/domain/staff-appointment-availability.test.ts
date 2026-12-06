import { describe, expect, it } from "vitest";
import { staffAvailabilityQuerySchema } from "@/features/appointments/availability.schema";

describe("staff appointment availability query", () => {
  it("accepts a calendar window of up to 42 days", () => {
    expect(staffAvailabilityQuerySchema.safeParse({
      startDate: "2026-12-01",
      endDate: "2027-01-11",
    }).success).toBe(true);
  });

  it("rejects oversized ranges and service checks without a professional", () => {
    expect(staffAvailabilityQuerySchema.safeParse({
      startDate: "2026-12-01",
      endDate: "2027-01-12",
    }).success).toBe(false);
    expect(staffAvailabilityQuerySchema.safeParse({
      startDate: "2026-12-01",
      endDate: "2026-12-01",
      serviceIds: ["service"],
    }).success).toBe(false);
  });
});
