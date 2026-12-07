import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import {
  changeWorkspaceMemberRole,
  createInvitation,
  revokeMembership,
} from "@/features/workspaces/invitation.service";
import { requireWorkspaceOwner } from "@/lib/auth/authorization";

const owner: SessionUser = {
  uid: "member-roles-owner",
  email: "owner@example.test",
  displayName: "Owner",
  emailVerified: true,
};

const secondOwner: SessionUser = {
  uid: "member-roles-second-owner",
  email: "second-owner@example.test",
  displayName: "Second Owner",
  emailVerified: true,
};

const staff: SessionUser = {
  uid: "member-roles-staff",
  email: "staff@example.test",
  displayName: "Staff",
  emailVerified: true,
};

const revokedMemberId = "member-roles-revoked";
let tenantId = "";

describe("workspace member role management", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant, { name: "Member role studio" });
    batch.set(tenant.collection("members").doc(owner.uid), {
      userId: owner.uid,
      role: "owner",
      status: "active",
    });
    batch.set(tenant.collection("members").doc(secondOwner.uid), {
      userId: secondOwner.uid,
      role: "owner",
      status: "active",
    });
    batch.set(tenant.collection("members").doc(staff.uid), {
      userId: staff.uid,
      role: "staff",
      status: "active",
    });
    batch.set(tenant.collection("members").doc(revokedMemberId), {
      userId: revokedMemberId,
      role: "staff",
      status: "revoked",
    });
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  beforeEach(async () => {
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant.collection("members").doc(owner.uid), {
      userId: owner.uid,
      role: "owner",
      status: "active",
    }, { merge: true });
    batch.set(tenant.collection("members").doc(secondOwner.uid), {
      userId: secondOwner.uid,
      role: "owner",
      status: "active",
    }, { merge: true });
    batch.set(tenant.collection("members").doc(staff.uid), {
      userId: staff.uid,
      role: "staff",
      status: "active",
    }, { merge: true });
    batch.set(tenant.collection("members").doc(revokedMemberId), {
      userId: revokedMemberId,
      role: "staff",
      status: "revoked",
    }, { merge: true });
    await batch.commit();
  });

  it("promotes and demotes active members without requiring a professional", async () => {
    const memberRef = adminDb.doc(`tenants/${tenantId}/members/${staff.uid}`);

    await changeWorkspaceMemberRole(owner, tenantId, {
      action: "change-role",
      userId: staff.uid,
      role: "owner",
    });
    await expect(requireWorkspaceOwner(staff, tenantId)).resolves.toMatchObject({
      role: "owner",
    });

    await changeWorkspaceMemberRole(owner, tenantId, {
      action: "change-role",
      userId: staff.uid,
      role: "staff",
    });
    const demotedMember = await memberRef.get();
    expect(demotedMember.get("role")).toBe("staff");
    expect(demotedMember.get("professionalId")).toBeUndefined();
    await expect(requireWorkspaceOwner(staff, tenantId)).rejects.toThrow(
      "Only workspace owners",
    );
  });

  it("rejects self-demotion, revoked targets, malformed roles, and staff requests", async () => {
    await expect(changeWorkspaceMemberRole(owner, tenantId, {
      action: "change-role",
      userId: owner.uid,
      role: "staff",
    })).rejects.toThrow("You cannot change your own role.");

    await expect(changeWorkspaceMemberRole(owner, tenantId, {
      action: "change-role",
      userId: revokedMemberId,
      role: "owner",
    })).rejects.toThrow("Active workspace member not found.");

    await expect(changeWorkspaceMemberRole(owner, tenantId, {
      action: "change-role",
      userId: staff.uid,
      role: "invalid",
    })).rejects.toThrow("Provide a valid workspace member role.");

    await expect(changeWorkspaceMemberRole(staff, tenantId, {
      action: "change-role",
      userId: owner.uid,
      role: "staff",
    })).rejects.toThrow("Only workspace owners");

    await expect(revokeMembership(owner, tenantId, owner.uid)).rejects.toThrow(
      "cannot revoke their own membership",
    );
    expect((await adminDb.doc(`tenants/${tenantId}/members/${owner.uid}`).get()).get("status"))
      .toBe("active");
  });

  it("serializes concurrent owner demotions so an active owner remains", async () => {
    const results = await Promise.allSettled([
      changeWorkspaceMemberRole(owner, tenantId, {
        action: "change-role",
        userId: secondOwner.uid,
        role: "staff",
      }),
      changeWorkspaceMemberRole(secondOwner, tenantId, {
        action: "change-role",
        userId: owner.uid,
        role: "staff",
      }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const activeOwners = await adminDb
      .collection(`tenants/${tenantId}/members`)
      .where("role", "==", "owner")
      .where("status", "==", "active")
      .get();
    expect(activeOwners.size).toBeGreaterThanOrEqual(1);
  });

  it("serializes concurrent owner revocations so an active owner remains", async () => {
    const results = await Promise.allSettled([
      revokeMembership(owner, tenantId, secondOwner.uid),
      revokeMembership(secondOwner, tenantId, owner.uid),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const activeOwners = await adminDb
      .collection(`tenants/${tenantId}/members`)
      .where("role", "==", "owner")
      .where("status", "==", "active")
      .get();
    expect(activeOwners.size).toBe(1);
  });

  it("keeps invitations staff-only", async () => {
    const invitation = await createInvitation(owner, tenantId, {
      email: "invitee@example.test",
    });
    const snapshot = await adminDb
      .doc(`tenants/${tenantId}/invitations/${invitation.invitationId}`)
      .get();

    expect(snapshot.get("role")).toBe("staff");
  });
});
