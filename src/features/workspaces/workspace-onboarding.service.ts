import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import { requireWorkspaceOwner } from "@/lib/auth/authorization";
import {
  onboardingSteps,
  workspaceOnboardingActionSchema,
  workspaceOnboardingStateSchema,
  type OnboardingStep,
  type WorkspaceOnboardingState,
} from "@/features/workspaces/workspace-onboarding.schema";

function onboardingRef(tenantId: string) {
  return adminDb.doc(`tenants/${tenantId}/settings/onboarding`);
}

function parseState(data: unknown): WorkspaceOnboardingState {
  const parsed = workspaceOnboardingStateSchema.safeParse(data);
  if (!parsed.success) throw new Error("Workspace onboarding state is invalid.");
  return parsed.data;
}

export async function getWorkspaceOnboarding(
  user: SessionUser,
  tenantId: string,
): Promise<WorkspaceOnboardingState | null> {
  await requireWorkspaceOwner(user, tenantId);
  const snapshot = await onboardingRef(tenantId).get();
  return snapshot.exists ? parseState(snapshot.data()) : null;
}

async function assertStepReady(tenantId: string, step: OnboardingStep) {
  if (step === "business") {
    const workspace = await adminDb.doc(`tenants/${tenantId}`).get();
    const name: unknown = workspace.get("name");
    if (!workspace.exists || typeof name !== "string" || name.trim().length < 2) {
      throw new Error("Add a business name before continuing.");
    }
    return;
  }

  if (step === "services") {
    const services = await adminDb
      .collection(`tenants/${tenantId}/services`)
      .where("status", "==", "active")
      .limit(1)
      .get();
    if (services.empty) throw new Error("Add at least one service before continuing.");
    return;
  }

  if (step === "professionals") {
    const professionals = await adminDb
      .collection(`tenants/${tenantId}/professionals`)
      .where("status", "==", "active")
      .limit(1)
      .get();
    if (professionals.empty) {
      throw new Error("Add at least one professional before continuing.");
    }
  }
}

function nextStep(step: OnboardingStep): OnboardingStep {
  const nextIndex = onboardingSteps.indexOf(step) + 1;
  return onboardingSteps[nextIndex] ?? "done";
}

export async function updateWorkspaceOnboarding(
  user: SessionUser,
  tenantId: string,
  input: unknown,
): Promise<WorkspaceOnboardingState | null> {
  await requireWorkspaceOwner(user, tenantId);
  const parsed = workspaceOnboardingActionSchema.safeParse(input);
  if (!parsed.success) throw new Error("Provide a valid onboarding action.");

  const ref = onboardingRef(tenantId);
  const initialSnapshot = await ref.get();
  if (!initialSnapshot.exists) throw new Error("Workspace onboarding is not available.");
  const initialState = parseState(initialSnapshot.data());

  if (parsed.data.action === "dismiss") {
    await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) return;
      const state = parseState(snapshot.data());
      if (state.status !== "in_progress") {
        throw new Error("Completed onboarding cannot be skipped.");
      }
      transaction.delete(ref);
    });
    return null;
  }

  if (parsed.data.action === "advance") {
    if (parsed.data.fromStep !== initialState.currentStep) {
      throw new Error("Onboarding step changed. Refresh and try again.");
    }
    await assertStepReady(tenantId, initialState.currentStep);
  }

  return adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) throw new Error("Workspace onboarding is not available.");
    const state = parseState(snapshot.data());
    if (state.status !== "in_progress") {
      throw new Error("Workspace onboarding is already complete.");
    }

    let updatedState: WorkspaceOnboardingState;
    switch (parsed.data.action) {
      case "advance": {
        if (parsed.data.fromStep !== state.currentStep) {
          throw new Error("Onboarding step changed. Refresh and try again.");
        }
        const currentStep = nextStep(state.currentStep);
        updatedState = {
          ...state,
          currentStep,
          skippedSteps: state.skippedSteps.filter((step) => step !== state.currentStep),
          completedSteps: state.completedSteps.includes(state.currentStep)
            ? state.completedSteps
            : [...state.completedSteps, state.currentStep],
          status: currentStep === "done" ? "completed" : "in_progress",
        };
        break;
      }
      case "navigate": {
        const requestedIndex = onboardingSteps.indexOf(parsed.data.step);
        const currentIndex = onboardingSteps.indexOf(state.currentStep);
        const canReopen = state.completedSteps.includes(parsed.data.step) ||
          ((parsed.data.step === "team" || parsed.data.step === "clients") &&
            state.skippedSteps.includes(parsed.data.step));
        if (requestedIndex < 0 || requestedIndex >= currentIndex || !canReopen) {
          throw new Error("Only completed onboarding steps can be reopened.");
        }
        updatedState = { ...state, currentStep: parsed.data.step };
        break;
      }
      case "skip_optional": {
        if (state.currentStep !== "team" && state.currentStep !== "clients") {
          throw new Error("Only Team and Clients can be skipped.");
        }
        const currentStep = nextStep(state.currentStep);
        updatedState = {
          ...state,
          currentStep,
          completedSteps: state.completedSteps.filter((step) => step !== state.currentStep),
          skippedSteps: state.skippedSteps.includes(state.currentStep)
            ? state.skippedSteps
            : [...state.skippedSteps, state.currentStep],
          status: currentStep === "done" ? "completed" : "in_progress",
        };
        break;
      }
      default:
        throw new Error("Provide a valid onboarding action.");
    }

    transaction.update(ref, {
      ...updatedState,
      updatedAt: FieldValue.serverTimestamp(),
    });
    return updatedState;
  });
}
