import { describe, expect, it } from "vitest";
import {
  getPublicBookingPath,
  onboardingSteps,
} from "@/features/workspaces/workspace-onboarding.schema";
import { workspaceInputSchema } from "@/lib/validation/common";

describe("workspace onboarding", () => {
  it("uses the required onboarding step order", () => {
    expect(onboardingSteps).toEqual([
      "business",
      "services",
      "professionals",
      "team",
      "clients",
      "done",
    ]);
  });

  it("builds an encoded public booking path", () => {
    expect(getPublicBookingPath("studio id")).toBe("/book/studio%20id");
  });

  it("defaults newly created workspaces to UTC", () => {
    expect(workspaceInputSchema.parse({
      name: "Studio",
      currency: "EUR",
    }).timeZone).toBe("UTC");
  });
});
