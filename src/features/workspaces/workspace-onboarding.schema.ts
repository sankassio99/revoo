import { z } from "zod";

export const onboardingSteps = [
  "business",
  "services",
  "professionals",
  "team",
  "clients",
  "done",
] as const;

export function getPublicBookingPath(tenantId: string): string {
  return `/book/${encodeURIComponent(tenantId)}`;
}

export const onboardingStepSchema = z.enum(onboardingSteps);
export const optionalOnboardingStepSchema = z.enum(["team", "clients"]);

export const workspaceOnboardingStateSchema = z.object({
  status: z.enum(["in_progress", "completed"]),
  currentStep: onboardingStepSchema,
  completedSteps: z.array(onboardingStepSchema),
  skippedSteps: z.array(optionalOnboardingStepSchema),
});

export const workspaceOnboardingActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("advance"),
    fromStep: onboardingStepSchema,
  }),
  z.object({
    action: z.literal("navigate"),
    step: onboardingStepSchema,
  }),
  z.object({ action: z.literal("skip_optional") }),
  z.object({ action: z.literal("dismiss") }),
]);

export type OnboardingStep = z.infer<typeof onboardingStepSchema>;
export type OptionalOnboardingStep = z.infer<typeof optionalOnboardingStepSchema>;
export type WorkspaceOnboardingState = z.infer<typeof workspaceOnboardingStateSchema>;
export type WorkspaceOnboardingAction = z.infer<typeof workspaceOnboardingActionSchema>;
