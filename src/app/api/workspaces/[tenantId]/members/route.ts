import { NextResponse } from "next/server";
import {
  assignWorkspaceMemberProfessional,
  changeWorkspaceMemberRole,
  lastActiveOwnerErrorMessage,
  listWorkspaceMembers,
  revokeMembership,
} from "@/features/workspaces/invitation.service";
import { getSessionUser } from "@/lib/auth/session";
import { logger } from "@/lib/observability/logger";

type RouteContext = { params: Promise<{ tenantId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to view team members." }, { status: 401 });
  const { tenantId } = await params;
  try {
    return NextResponse.json({ members: await listWorkspaceMembers(user, tenantId) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure";
    const forbidden = message.includes("do not have access") || message.includes("Only workspace owners");
    if (!forbidden) logger.error("workspace.members_list_failed", { tenantId, userId: user.uid, message });
    return NextResponse.json(
      { error: forbidden ? message : "Team members could not be loaded." },
      { status: forbidden ? 403 : 500 },
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage team members." }, { status: 401 });
  const memberUserId = new URL(request.url).searchParams.get("userId");
  if (!memberUserId) {
    return NextResponse.json({ error: "Choose a team member." }, { status: 400 });
  }
  const { tenantId } = await params;
  try {
    await revokeMembership(user, tenantId, memberUserId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure";
    const forbidden = message.includes("do not have access") || message.includes("Only workspace owners");
    const invalid = message.includes("cannot revoke their own");
    const missing = message.includes("membership not found");
    const conflict = message === lastActiveOwnerErrorMessage;
    const status = forbidden ? 403 : conflict ? 409 : missing ? 404 : invalid ? 400 : 500;
    if (status === 500) logger.error("workspace.member_revoke_failed", { tenantId, userId: user.uid, message });
    return NextResponse.json(
      { error: status === 500 ? "Team member access could not be revoked." : message },
      { status },
    );
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage team members." }, { status: 401 });

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { tenantId } = await params;
  try {
    const action =
      typeof input === "object" && input !== null && "action" in input
        ? input.action
        : null;
    if (action === "change-role") {
      await changeWorkspaceMemberRole(user, tenantId, input);
    } else if (action === null) {
      await assignWorkspaceMemberProfessional(user, tenantId, input);
    } else {
      throw new Error("Provide a valid workspace member role.");
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure";
    const forbidden = message.includes("do not have access") || message.includes("Only workspace owners");
    const invalid = message.startsWith("Provide a valid") ||
      message.startsWith("Choose an active") ||
      message === "You cannot change your own role.";
    const missing = message === "Active workspace member not found.";
    const conflict = message === lastActiveOwnerErrorMessage;
    const status = forbidden ? 403 : conflict ? 409 : missing ? 404 : invalid ? 400 : 500;
    if (status === 500) logger.error("workspace.member_professional_assignment_failed", { tenantId, userId: user.uid, message });
    return NextResponse.json(
      { error: status === 500 ? "Professional assignment could not be saved." : message },
      { status },
    );
  }
}
