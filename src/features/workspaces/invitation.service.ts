import "server-only";

import { createHash, randomBytes } from "node:crypto";
import {
  FieldValue,
  Timestamp,
  type DocumentReference,
  type DocumentSnapshot,
  type Transaction,
} from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import {
  requireWorkspaceOwner,
} from "@/lib/auth/authorization";
import {
  invitationActionSchema,
  invitationInputSchema,
  memberProfessionalAssignmentSchema,
  memberRoleChangeSchema,
} from "@/features/workspaces/invitation.schema";
import { tenantIdSchema } from "@/lib/validation/common";

const expirationMilliseconds = 7 * 24 * 60 * 60 * 1000;
export const lastActiveOwnerErrorMessage =
  "The workspace must have at least one active owner.";

type MembershipRoleGuardState = {
  ref: DocumentReference;
  snapshot: DocumentSnapshot;
  activeOwnerCount: number;
};

function normalizeEmail(email: string) {
  return email.trim().toLocaleLowerCase("en");
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function readMembershipRoleGuard(
  transaction: Transaction,
  tenantId: string,
): Promise<MembershipRoleGuardState> {
  const ref = adminDb.doc(`tenants/${tenantId}/settings/member-role-guard`);
  const activeOwnersQuery = adminDb
    .collection(`tenants/${tenantId}/members`)
    .where("status", "==", "active")
    .where("role", "==", "owner");
  const [snapshot, activeOwners] = await Promise.all([
    transaction.get(ref),
    transaction.get(activeOwnersQuery),
  ]);
  return { ref, snapshot, activeOwnerCount: activeOwners.size };
}

function advanceMembershipRoleGuard(
  transaction: Transaction,
  guard: MembershipRoleGuardState,
) {
  const revision = guard.snapshot.get("revision");
  transaction.set(guard.ref, {
    revision: typeof revision === "number" ? revision + 1 : 1,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function listInvitations(user: SessionUser, tenantId: string) {
  await requireWorkspaceOwner(user, tenantId);
  const invitations = await adminDb
    .collection(`tenants/${tenantId}/invitations`)
    .orderBy("createdAt", "desc")
    .limit(100)
    .get();
  return invitations.docs.map((invitation) => {
    const data = invitation.data();
    const expired =
      data.status === "pending" &&
      data.expiresAt instanceof Timestamp &&
      data.expiresAt.toMillis() <= Date.now();
    return {
      id: invitation.id,
      email: String(data.emailNormalized ?? ""),
      status: expired ? "expired" : String(data.status ?? "pending"),
      expiresAt: data.expiresAt instanceof Timestamp ? data.expiresAt.toDate().toISOString() : null,
      professionalId:
        typeof data.professionalId === "string" ? data.professionalId : null,
    };
  });
}

export async function listWorkspaceMembers(user: SessionUser, tenantId: string) {
  await requireWorkspaceOwner(user, tenantId);
  const members = await adminDb
    .collection(`tenants/${tenantId}/members`)
    .orderBy("createdAt", "desc")
    .get();
  const profiles =
    members.docs.length > 0
      ? await adminDb.getAll(...members.docs.map((member) => adminDb.doc(`users/${member.id}`)))
      : [];
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile.data()]));
  return members.docs.map((member) => {
    const profile = profilesById.get(member.id);
    const role: "owner" | "staff" =
      member.get("role") === "owner" ? "owner" : "staff";
    const status: "active" | "revoked" =
      member.get("status") === "active" ? "active" : "revoked";
    return {
      userId: member.id,
      displayName: typeof profile?.displayName === "string" ? profile.displayName : "",
      email: typeof profile?.email === "string" ? profile.email : "",
      role,
      status,
      professionalId:
        typeof member.get("professionalId") === "string"
          ? member.get("professionalId") as string
          : null,
    };
  });
}

export async function assignWorkspaceMemberProfessional(
  owner: SessionUser,
  tenantId: string,
  input: unknown,
) {
  await requireWorkspaceOwner(owner, tenantId);
  const parsed = memberProfessionalAssignmentSchema.safeParse(input);
  if (!parsed.success) throw new Error("Provide a valid professional assignment.");

  const memberRef = adminDb.doc(
    `tenants/${tenantId}/members/${parsed.data.userId}`,
  );
  const professionalRef = parsed.data.professionalId
    ? adminDb.doc(
        `tenants/${tenantId}/professionals/${parsed.data.professionalId}`,
      )
    : null;

  await adminDb.runTransaction(async (transaction) => {
    const member = await transaction.get(memberRef);
    if (!member.exists || member.get("status") !== "active") {
      throw new Error("Active workspace member not found.");
    }

    if (professionalRef) {
      const professional = await transaction.get(professionalRef);
      if (!professional.exists || professional.get("status") !== "active") {
        throw new Error("Choose an active professional in this workspace.");
      }
    }

    transaction.update(memberRef, {
      professionalId: parsed.data.professionalId,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function changeWorkspaceMemberRole(
  owner: SessionUser,
  tenantId: string,
  input: unknown,
) {
  await requireWorkspaceOwner(owner, tenantId);
  const parsed = memberRoleChangeSchema.safeParse(input);
  if (!parsed.success) throw new Error("Provide a valid workspace member role.");

  const actorRef = adminDb.doc(`tenants/${tenantId}/members/${owner.uid}`);
  const memberRef = adminDb.doc(
    `tenants/${tenantId}/members/${parsed.data.userId}`,
  );

  await adminDb.runTransaction(async (transaction) => {
    const [actor, member, guard] = await Promise.all([
      transaction.get(actorRef),
      transaction.get(memberRef),
      readMembershipRoleGuard(transaction, tenantId),
    ]);

    if (
      !actor.exists ||
      actor.get("status") !== "active" ||
      actor.get("role") !== "owner"
    ) {
      throw new Error("Only workspace owners can perform this action.");
    }
    if (
      !member.exists ||
      member.get("status") !== "active" ||
      (member.get("role") !== "owner" && member.get("role") !== "staff")
    ) {
      throw new Error("Active workspace member not found.");
    }
    if (owner.uid === parsed.data.userId && parsed.data.role === "staff") {
      throw new Error("You cannot change your own role.");
    }
    if (
      member.get("role") === "owner" &&
      parsed.data.role === "staff" &&
      guard.activeOwnerCount <= 1
    ) {
      throw new Error(lastActiveOwnerErrorMessage);
    }

    transaction.update(memberRef, {
      role: parsed.data.role,
      updatedAt: FieldValue.serverTimestamp(),
    });
    advanceMembershipRoleGuard(transaction, guard);
  });
}

export async function createInvitation(
  user: SessionUser,
  tenantId: string,
  input: unknown,
) {
  await requireWorkspaceOwner(user, tenantId);
  const parsed = invitationInputSchema.safeParse(input);
  if (!parsed.success) throw new Error("Enter a valid email address for the invite.");

  let professionalId = parsed.data.professionalId;
  if (professionalId) {
    const professional = await adminDb
      .doc(`tenants/${tenantId}/professionals/${professionalId}`)
      .get();
    if (!professional.exists || professional.get("status") !== "active") {
      throw new Error("Choose an active professional in this workspace.");
    }
  } else {
    const professionals = await adminDb
      .collection(`tenants/${tenantId}/professionals`)
      .where("status", "==", "active")
      .limit(1)
      .get();
    professionalId = professionals.docs[0]?.id;
  }

  const token = randomBytes(32).toString("base64url");
  const invitationId = hashToken(token);
  const invitationRef = adminDb.doc(
    `tenants/${tenantId}/invitations/${invitationId}`,
  );
  const expiresAt = Timestamp.fromMillis(Date.now() + expirationMilliseconds);
  await invitationRef.create({
    emailNormalized: normalizeEmail(parsed.data.email),
    professionalId: professionalId ?? null,
    role: "staff",
    status: "pending",
    expiresAt,
    createdBy: user.uid,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { invitationId, token, expiresAt: expiresAt.toDate().toISOString() };
}

export async function revokeInvitation(
  user: SessionUser,
  tenantId: string,
  input: unknown,
) {
  await requireWorkspaceOwner(user, tenantId);
  const parsed = invitationActionSchema.safeParse(input);
  if (!parsed.success) throw new Error("Choose a valid invitation to revoke.");
  const invitation = adminDb.doc(
    `tenants/${tenantId}/invitations/${parsed.data.invitationId}`,
  );
  await adminDb.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(invitation);
    if (!snapshot.exists) throw new Error("Invitation not found.");
    if (snapshot.get("status") !== "pending") {
      throw new Error("Only pending invitations can be revoked.");
    }
    transaction.update(invitation, {
      status: "revoked",
      revokedBy: user.uid,
      revokedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function acceptInvitation(
  user: SessionUser,
  tenantId: string,
  token: string,
) {
  if (!user.email || !user.emailVerified) {
    throw new Error("Verify your account email before accepting this invitation.");
  }
  if (!tenantIdSchema.safeParse(tenantId).success) {
    throw new Error("This invitation link is invalid or expired.");
  }
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    throw new Error("This invitation link is invalid or expired.");
  }

  const invitationRef = adminDb.doc(
    `tenants/${tenantId}/invitations/${hashToken(token)}`,
  );
  const memberRef = adminDb.doc(`tenants/${tenantId}/members/${user.uid}`);
  const userMembershipRef = adminDb.doc(`users/${user.uid}/memberships/${tenantId}`);
  const email = user.email;

  return adminDb.runTransaction(async (transaction) => {
    const [invitation, workspace, member] = await Promise.all([
      transaction.get(invitationRef),
      transaction.get(adminDb.doc(`tenants/${tenantId}`)),
      transaction.get(memberRef),
    ]);
    if (!invitation.exists || !workspace.exists) {
      throw new Error("This invitation link is invalid or expired.");
    }
    if (invitation.get("status") !== "pending") {
      throw new Error("This invitation is no longer available.");
    }
    const expiresAt = invitation.get("expiresAt");
    if (!(expiresAt instanceof Timestamp) || expiresAt.toMillis() <= Date.now()) {
      transaction.update(invitationRef, {
        status: "expired",
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { accepted: false, reason: "This invitation has expired." };
    }
    if (normalizeEmail(email) !== invitation.get("emailNormalized")) {
      throw new Error("Sign in with the email address this invitation was sent to.");
    }
    if (member.exists && member.get("status") === "active") {
      throw new Error("You already belong to this workspace.");
    }

    const professionalId = invitation.get("professionalId");
    if (typeof professionalId === "string") {
      const professional = await transaction.get(
        adminDb.doc(`tenants/${tenantId}/professionals/${professionalId}`),
      );
      if (!professional.exists || professional.get("status") !== "active") {
        throw new Error("The assigned professional is no longer active.");
      }
    }

    transaction.set(memberRef, {
      userId: user.uid,
      role: "staff",
      status: "active",
      ...(typeof professionalId === "string" ? { professionalId } : {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    transaction.set(userMembershipRef, {
      tenantId,
      status: "active",
      createdAt: FieldValue.serverTimestamp(),
    });
    transaction.update(invitationRef, {
      status: "accepted",
      acceptedBy: user.uid,
      acceptedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { accepted: true };
  });
}

export async function revokeMembership(
  owner: SessionUser,
  tenantId: string,
  memberUserId: string,
) {
  await requireWorkspaceOwner(owner, tenantId);
  if (!memberUserId || memberUserId === owner.uid) {
    throw new Error("The workspace owner cannot revoke their own membership.");
  }
  const member = adminDb.doc(`tenants/${tenantId}/members/${memberUserId}`);
  const userMembership = adminDb.doc(`users/${memberUserId}/memberships/${tenantId}`);
  const actor = adminDb.doc(`tenants/${tenantId}/members/${owner.uid}`);
  await adminDb.runTransaction(async (transaction) => {
    const [actorSnapshot, snapshot, userSnapshot, guardState] = await Promise.all([
      transaction.get(actor),
      transaction.get(member),
      transaction.get(userMembership),
      readMembershipRoleGuard(transaction, tenantId),
    ]);
    if (
      !actorSnapshot.exists ||
      actorSnapshot.get("status") !== "active" ||
      actorSnapshot.get("role") !== "owner"
    ) {
      throw new Error("Only workspace owners can perform this action.");
    }
    if (!snapshot.exists || snapshot.get("status") !== "active") {
      throw new Error("Active workspace membership not found.");
    }
    if (
      snapshot.get("role") === "owner" &&
      guardState.activeOwnerCount <= 1
    ) {
      throw new Error(lastActiveOwnerErrorMessage);
    }

    transaction.update(member, {
      status: "revoked",
      revokedBy: owner.uid,
      revokedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (userSnapshot.exists) transaction.update(userMembership, { status: "revoked" });
    advanceMembershipRoleGuard(transaction, guardState);
  });
}
