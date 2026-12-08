import { describe, expect, it } from "vitest";
import { normalizeReportMonth } from "@/features/reports/reports.domain";

describe("normalizeReportMonth", () => {
  const now = new Date("2025-03-15T12:00:00.000Z");

  it("uses the current month for invalid or future periods", () => {
    expect(normalizeReportMonth(undefined, now, "Europe/Lisbon")).toBe("2025-03");
    expect(normalizeReportMonth("2025-13", now, "Europe/Lisbon")).toBe("2025-03");
    expect(normalizeReportMonth("2025-04", now, "Europe/Lisbon")).toBe("2025-03");
    expect(normalizeReportMonth("0999-12", now, "Europe/Lisbon")).toBe("2025-03");
  });

  it("preserves valid historical months in the workspace time zone", () => {
    expect(normalizeReportMonth("2025-02", now, "Europe/Lisbon")).toBe("2025-02");
    expect(
      normalizeReportMonth("2025-03", new Date("2025-03-01T00:30:00Z"), "America/Los_Angeles"),
    ).toBe("2025-02");
  });
});
