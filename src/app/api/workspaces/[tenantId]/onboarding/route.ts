import { NextResponse } from "next/server";
import { updateWorkspaceOnboarding } from "@/features/workspaces/workspace-onboarding.service";
import { getSessionUser } from "@/lib/auth/session";
import { logger } from "@/lib/observability/logger";

type RouteContext = { params: Promise<{ tenantId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to update onboarding." }, { status: 401 });
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { tenantId } = await params;
  try {
    const state = await updateWorkspaceOnboarding(user, tenantId, input);
    return NextResponse.json({ state });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure";
    const forbidden =
      message.includes("do not have access") ||
      message.includes("Only workspace owners");
    const invalid = message.startsWith("Provide a valid onboarding") ||
      message.startsWith("Add ") ||
      message.startsWith("Only completed") ||
      message.startsWith("Only Team") ||
      message.startsWith("Completed onboarding");
    const missing = message === "Workspace onboarding is not available.";
    const conflict = message.startsWith("Onboarding step changed") ||
      message.startsWith("Workspace onboarding is already complete");
    const status = forbidden ? 403 : invalid ? 400 : missing ? 404 : conflict ? 409 : 500;
    if (status === 500) {
      logger.error("workspace.onboarding_update_failed", {
        tenantId,
        userId: user.uid,
        message,
      });
    }
    return NextResponse.json(
      { error: status === 500 ? "Workspace onboarding could not be updated." : message },
      { status },
    );
  }
}
