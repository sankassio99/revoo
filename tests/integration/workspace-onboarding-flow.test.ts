import { afterAll, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/firebase/admin";
import {
  createProfessional,
  createService,
  listCatalog,
  updateCatalogRecord,
} from "@/features/catalog/catalog.service";
import {
  createWorkspace,
  requireWorkspaceOwner,
} from "@/lib/auth/authorization";
import {
  acceptInvitation,
  createInvitation,
  listInvitations,
  revokeInvitation,
} from "@/features/workspaces/invitation.service";
import {
  getWorkspaceOnboarding,
  updateWorkspaceOnboarding,
} from "@/features/workspaces/workspace-onboarding.service";
import type { SessionUser } from "@/lib/auth/session";

const owner: SessionUser = {
  uid: "onboarding-flow-owner",
  email: "onboarding-owner@example.test",
  displayName: "Onboarding Owner",
  emailVerified: true,
};

const staff: SessionUser = {
  uid: "onboarding-flow-staff",
  email: "onboarding-staff@example.test",
  displayName: "Onboarding Staff",
  emailVerified: true,
};

describe("workspace onboarding flow", () => {
  afterAll(async () => {
    await adminDb.terminate();
  });

  it("initializes progress only for workspaces created after onboarding is introduced", async () => {
    const tenantId = await createWorkspace(owner, {
      name: "New studio",
      currency: "EUR",
      timeZone: "UTC",
    });

    await expect(getWorkspaceOnboarding(owner, tenantId)).resolves.toEqual({
      status: "in_progress",
      currentStep: "services",
      completedSteps: ["business"],
      skippedSteps: [],
    });

    const existingTenantId = adminDb.collection("tenants").doc().id;
    await adminDb.doc(`tenants/${existingTenantId}/members/${owner.uid}`).set({
      role: "owner",
      status: "active",
    });
    await adminDb.doc(`tenants/${existingTenantId}`).set({
      name: "Existing studio",
      currency: "EUR",
      timeZone: "UTC",
    });
    await adminDb.doc(`tenants/${existingTenantId}/settings/onboarding`).set({
      status: "in_progress",
      currentStep: "business",
      completedSteps: [],
      skippedSteps: [],
    });

    await expect(getWorkspaceOnboarding(owner, existingTenantId)).resolves.toEqual({
      status: "in_progress",
      currentStep: "business",
      completedSteps: [],
      skippedSteps: [],
    });

    const workspaceWithoutSetupStateId = adminDb.collection("tenants").doc().id;
    await adminDb.doc(`tenants/${workspaceWithoutSetupStateId}/members/${owner.uid}`).set({
      role: "owner",
      status: "active",
    });
    await adminDb.doc(`tenants/${workspaceWithoutSetupStateId}`).set({
      name: "Legacy studio",
      currency: "EUR",
      timeZone: "UTC",
    });
    await expect(getWorkspaceOnboarding(owner, workspaceWithoutSetupStateId)).resolves.toBeNull();
  });

  it("requires the owner to satisfy required steps and persists optional skips", async () => {
    const tenantId = await createWorkspace(owner, {
      name: "Progress studio",
      currency: "EUR",
      timeZone: "UTC",
    });

    await expect(getWorkspaceOnboarding(owner, tenantId)).resolves.toMatchObject({
      currentStep: "services",
      completedSteps: ["business"],
    });
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "navigate",
      step: "services",
    })).rejects.toThrow("Only completed onboarding steps can be reopened.");
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "navigate",
      step: "business",
    })).resolves.toMatchObject({ currentStep: "business" });
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "advance",
      fromStep: "business",
    })).resolves.toMatchObject({ currentStep: "services" });

    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "advance",
      fromStep: "services",
    })).rejects.toThrow("Add at least one service before continuing.");

    const serviceId = await createService(owner, tenantId, {
      name: "Consultation",
      durationMinutes: 30,
      priceMinorUnits: 0,
    });
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "advance",
      fromStep: "services",
    })).resolves.toMatchObject({ currentStep: "professionals" });

    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "advance",
      fromStep: "professionals",
    })).rejects.toThrow("Add at least one professional before continuing.");

    const professionalId = await createProfessional(owner, tenantId, {
      name: "Avery",
      serviceIds: [serviceId],
    });
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "advance",
      fromStep: "professionals",
    })).resolves.toMatchObject({ currentStep: "team" });

    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "skip_optional",
    })).resolves.toMatchObject({
      currentStep: "clients",
      skippedSteps: ["team"],
    });
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "navigate",
      step: "team",
    })).resolves.toMatchObject({ currentStep: "team" });
    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "advance",
      fromStep: "team",
    })).resolves.toMatchObject({
      currentStep: "clients",
      completedSteps: ["business", "services", "professionals", "team"],
      skippedSteps: [],
    });

    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "skip_optional",
    })).resolves.toMatchObject({
      status: "completed",
      currentStep: "done",
      skippedSteps: ["team", "clients"],
    });

    await updateCatalogRecord(owner, tenantId, "service", serviceId, { status: "inactive" });
    await updateCatalogRecord(owner, tenantId, "professional", professionalId, { status: "inactive" });
    const catalogAfterDeactivation = await listCatalog(owner, tenantId);
    expect(catalogAfterDeactivation.services).toContainEqual(
      expect.objectContaining({ id: serviceId, status: "inactive" }),
    );
    expect(catalogAfterDeactivation.professionals).toContainEqual(
      expect.objectContaining({ id: professionalId, status: "inactive" }),
    );
  });

  it("rejects staff access and discards only onboarding state when skipped", async () => {
    const tenantId = await createWorkspace(owner, {
      name: "Dismissal studio",
      currency: "EUR",
      timeZone: "UTC",
    });
    await adminDb.doc(`tenants/${tenantId}/members/${staff.uid}`).set({
      role: "staff",
      status: "active",
    });

    await expect(getWorkspaceOnboarding(staff, tenantId)).rejects.toThrow(
      "Only workspace owners can perform this action.",
    );
    await expect(updateWorkspaceOnboarding(staff, tenantId, {
      action: "dismiss",
    })).rejects.toThrow("Only workspace owners can perform this action.");

    await expect(updateWorkspaceOnboarding(owner, tenantId, {
      action: "dismiss",
    })).resolves.toBeNull();
    await expect(getWorkspaceOnboarding(owner, tenantId)).resolves.toBeNull();
    await expect(requireWorkspaceOwner(owner, tenantId)).resolves.toMatchObject({
      role: "owner",
    });
    await expect(adminDb.doc(`tenants/${tenantId}`).get()).resolves.toMatchObject({
      exists: true,
    });
  });

  it("assigns an accepted invitation to its selected professional", async () => {
    const tenantId = await createWorkspace(owner, {
      name: "Assigned team studio",
      currency: "EUR",
      timeZone: "UTC",
    });
    const serviceId = await createService(owner, tenantId, {
      name: "Consultation",
      durationMinutes: 30,
      priceMinorUnits: 0,
    });
    const professionalId = await createProfessional(owner, tenantId, {
      name: "Avery",
      serviceIds: [serviceId],
    });
    const invitation = await createInvitation(owner, tenantId, {
      email: "assigned-staff@example.test",
      professionalId,
    });
    const invitationSummaries = await listInvitations(owner, tenantId);
    expect(invitationSummaries).toContainEqual(expect.objectContaining({
      id: invitation.invitationId,
      email: "assigned-staff@example.test",
      status: "pending",
      professionalId,
    }));
    const storedInvitation = await adminDb
      .doc(`tenants/${tenantId}/invitations/${invitation.invitationId}`)
      .get();
    expect(storedInvitation.get("token")).toBeUndefined();

    const invitee: SessionUser = {
      uid: "onboarding-assigned-staff",
      email: "assigned-staff@example.test",
      displayName: "Assigned Staff",
      emailVerified: true,
    };

    await expect(acceptInvitation(invitee, tenantId, invitation.token)).resolves.toMatchObject({
      accepted: true,
    });
    const membership = await adminDb
      .doc(`tenants/${tenantId}/members/${invitee.uid}`)
      .get();
    expect(membership.data()).toMatchObject({ professionalId });

    const revoked = await createInvitation(owner, tenantId, {
      email: "revoked-staff@example.test",
      professionalId,
    });
    await revokeInvitation(owner, tenantId, {
      action: "revoke",
      invitationId: revoked.invitationId,
    });
    await expect(listInvitations(owner, tenantId)).resolves.toContainEqual(
      expect.objectContaining({ id: revoked.invitationId, status: "revoked", professionalId }),
    );
  });
});
