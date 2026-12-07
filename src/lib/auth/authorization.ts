import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import { tenantIdSchema } from "@/lib/validation/common";
import { getDefaultOperatingHours } from "@/features/workspaces/workspace-settings.schema";

export type WorkspaceRole = "owner" | "staff";

export type AuthorizedWorkspace = {
  tenantId: string;
  role: WorkspaceRole;
  professionalId: string | null;
};

export type AuthorizedWorkspaceProfessional =
  | { tenantId: string; role: "owner"; professionalId: string | null }
  | { tenantId: string; role: "staff"; professionalId: string };

export type ActiveWorkspaceProfessional = {
  id: string;
  name: string;
};

export class WorkspaceProfessionalAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceProfessionalAccessError";
  }
}

async function loadActiveAssignedProfessional(
  membership: AuthorizedWorkspace,
): Promise<ActiveWorkspaceProfessional | null> {
  if (!membership.professionalId) return null;
  const professional = await adminDb
    .doc(`tenants/${membership.tenantId}/professionals/${membership.professionalId}`)
    .get();
  if (!professional.exists || professional.get("status") !== "active") return null;
  return {
    id: professional.id,
    name: typeof professional.get("name") === "string"
      ? professional.get("name") as string
      : "Professional",
  };
}

export async function getWorkspaceMembership(
  user: SessionUser,
  tenantId: string,
): Promise<AuthorizedWorkspace | null> {
  if (!tenantIdSchema.safeParse(tenantId).success) {
    return null;
  }

  const membership = await adminDb
    .doc(`tenants/${tenantId}/members/${user.uid}`)
    .get();

  if (!membership.exists) {
    return null;
  }

  const data = membership.data();
  if (data?.status !== "active" || (data.role !== "owner" && data.role !== "staff")) {
    return null;
  }

  return {
    tenantId,
    role: data.role,
    professionalId:
      typeof data.professionalId === "string" ? data.professionalId : null,
  };
}

export async function requireWorkspaceMember(
  user: SessionUser,
  tenantId: string,
): Promise<AuthorizedWorkspace> {
  const membership = await getWorkspaceMembership(user, tenantId);
  if (!membership) {
    throw new Error("You do not have access to this workspace.");
  }
  return membership;
}

export async function requireWorkspaceOwner(
  user: SessionUser,
  tenantId: string,
): Promise<AuthorizedWorkspace> {
  const membership = await requireWorkspaceMember(user, tenantId);
  if (membership.role !== "owner") {
    throw new Error("Only workspace owners can perform this action.");
  }
  return membership;
}

export async function requireWorkspaceProfessional(
  user: SessionUser,
  tenantId: string,
  requestedProfessionalId?: string,
): Promise<AuthorizedWorkspaceProfessional> {
  const membership = await requireWorkspaceMember(user, tenantId);
  if (membership.role === "owner") {
    return {
      tenantId: membership.tenantId,
      role: "owner",
      professionalId: membership.professionalId,
    };
  }

  const professional = await loadActiveAssignedProfessional(membership);
  if (!professional) {
    throw new WorkspaceProfessionalAccessError(
      "Ask a workspace owner to assign an active professional before using this feature.",
    );
  }

  if (
    requestedProfessionalId &&
    requestedProfessionalId !== professional.id
  ) {
    throw new WorkspaceProfessionalAccessError(
      "You can only manage appointments for your assigned professional.",
    );
  }

  return {
    tenantId: membership.tenantId,
    role: "staff",
    professionalId: professional.id,
  };
}

export async function getActiveWorkspaceProfessional(
  user: SessionUser,
  tenantId: string,
) {
  const membership = await requireWorkspaceMember(user, tenantId);
  return membership.role === "staff"
    ? loadActiveAssignedProfessional(membership)
    : null;
}

export async function listUserWorkspaces(user: SessionUser) {
  const memberships = await adminDb
    .collection(`users/${user.uid}/memberships`)
    .where("status", "==", "active")
    .get();

  return Promise.all(
    memberships.docs.map(async (membership) => {
      const tenantId = membership.id;
      const [workspace, activeMembership] = await Promise.all([
        adminDb.doc(`tenants/${tenantId}`).get(),
        adminDb.doc(`tenants/${tenantId}/members/${user.uid}`).get(),
      ]);

      if (!workspace.exists || activeMembership.data()?.status !== "active") {
        return null;
      }

      const data = workspace.data();
      return {
        tenantId,
        name: typeof data?.name === "string" ? data.name : "Untitled workspace",
        role: activeMembership.data()?.role as WorkspaceRole,
        professionalId:
          typeof activeMembership.get("professionalId") === "string"
            ? activeMembership.get("professionalId") as string
            : null,
      };
    }),
  ).then((workspaces) => workspaces.filter((workspace) => workspace !== null));
}

export async function createWorkspace(
  user: SessionUser,
  input: {
    name: string;
    currency: string;
    timeZone: string;
  },
) {
  const tenantRef = adminDb.collection("tenants").doc();
  const memberRef = tenantRef.collection("members").doc(user.uid);
  const userMembershipRef = adminDb.doc(`users/${user.uid}/memberships/${tenantRef.id}`);

  await adminDb.runTransaction(async (transaction) => {
    transaction.create(tenantRef, {
      name: input.name,
      currency: input.currency,
      timeZone: input.timeZone,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(memberRef, {
      userId: user.uid,
      role: "owner" satisfies WorkspaceRole,
      status: "active",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(userMembershipRef, {
      tenantId: tenantRef.id,
      status: "active",
      createdAt: FieldValue.serverTimestamp(),
    });
    transaction.create(tenantRef.collection("settings").doc("general"), {
      currency: input.currency,
      timeZone: input.timeZone,
      operatingHours: getDefaultOperatingHours(),
      reminderSettings: { enabled: false, intervalsMinutes: [] },
      reactivationIntervalDays: 90,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.create(tenantRef.collection("settings").doc("onboarding"), {
      status: "in_progress",
      currentStep: "services",
      completedSteps: ["business"],
      skippedSteps: [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return tenantRef.id;
}
