import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/firebase/admin";
import type { SessionUser } from "@/lib/auth/session";
import { assignWorkspaceMemberProfessional } from "@/features/workspaces/invitation.service";
import {
  getActiveWorkspaceProfessional,
  requireWorkspaceProfessional,
} from "@/lib/auth/authorization";

const owner: SessionUser = {
  uid: "member-professional-owner",
  email: "owner@example.test",
  displayName: "Owner",
  emailVerified: true,
};

const staff: SessionUser = {
  uid: "member-professional-staff",
  email: "staff@example.test",
  displayName: "Staff",
  emailVerified: true,
};

let tenantId = "";

describe("workspace member professional assignment", () => {
  beforeAll(async () => {
    tenantId = adminDb.collection("tenants").doc().id;
    const tenant = adminDb.doc(`tenants/${tenantId}`);
    const batch = adminDb.batch();
    batch.set(tenant, { name: "Assignment studio" });
    batch.set(tenant.collection("members").doc(owner.uid), {
      userId: owner.uid,
      role: "owner",
      status: "active",
    });
    batch.set(tenant.collection("members").doc(staff.uid), {
      userId: staff.uid,
      role: "staff",
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("active-pro"), {
      name: "Active professional",
      status: "active",
    });
    batch.set(tenant.collection("professionals").doc("inactive-pro"), {
      name: "Inactive professional",
      status: "inactive",
    });
    await batch.commit();
  });

  afterAll(async () => {
    if (tenantId) await adminDb.recursiveDelete(adminDb.doc(`tenants/${tenantId}`));
    await adminDb.terminate();
  });

  it("assigns and clears an active professional for an active member", async () => {
    await assignWorkspaceMemberProfessional(owner, tenantId, {
      userId: staff.uid,
      professionalId: "active-pro",
    });
    const memberRef = adminDb.doc(`tenants/${tenantId}/members/${staff.uid}`);
    expect((await memberRef.get()).get("professionalId")).toBe("active-pro");

    await assignWorkspaceMemberProfessional(owner, tenantId, {
      userId: staff.uid,
      professionalId: null,
    });
    expect((await memberRef.get()).get("professionalId")).toBeNull();
  });

  it("rejects inactive professionals, missing members, and non-owners", async () => {
    await expect(assignWorkspaceMemberProfessional(owner, tenantId, {
      userId: staff.uid,
      professionalId: "inactive-pro",
    })).rejects.toThrow("Choose an active professional");
    await expect(assignWorkspaceMemberProfessional(owner, tenantId, {
      userId: "missing-member",
      professionalId: null,
    })).rejects.toThrow("Active workspace member not found");
    await expect(assignWorkspaceMemberProfessional(staff, tenantId, {
      userId: staff.uid,
      professionalId: "active-pro",
    })).rejects.toThrow("Only workspace owners");
  });

  it("limits staff scope to its active assignment while owners remain workspace-wide", async () => {
    const memberRef = adminDb.doc(`tenants/${tenantId}/members/${staff.uid}`);
    await memberRef.update({ professionalId: "active-pro" });

    await expect(requireWorkspaceProfessional(staff, tenantId)).resolves.toMatchObject({
      role: "staff",
      professionalId: "active-pro",
    });
    await expect(getActiveWorkspaceProfessional(staff, tenantId)).resolves.toEqual({
      id: "active-pro",
      name: "Active professional",
    });
    await expect(
      requireWorkspaceProfessional(staff, tenantId, "another-professional"),
    ).rejects.toThrow("assigned professional");
    await expect(
      requireWorkspaceProfessional(owner, tenantId, "another-professional"),
    ).resolves.toMatchObject({ role: "owner" });

    await memberRef.update({ professionalId: null });
    await expect(requireWorkspaceProfessional(staff, tenantId)).rejects.toThrow(
      "assign an active professional",
    );
    await memberRef.update({ professionalId: "inactive-pro" });
    await expect(requireWorkspaceProfessional(staff, tenantId)).rejects.toThrow(
      "assign an active professional",
    );
  });
});
