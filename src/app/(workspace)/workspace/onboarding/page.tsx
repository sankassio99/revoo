import { redirect } from "next/navigation";
import { listCatalog } from "@/features/catalog/catalog.service";
import { listCustomers } from "@/features/customers/customer.service";
import { WorkspaceOnboarding } from "@/features/workspaces/workspace-onboarding";
import { listInvitations } from "@/features/workspaces/invitation.service";
import { getWorkspaceOnboarding } from "@/features/workspaces/workspace-onboarding.service";
import { getWorkspaceSettings } from "@/features/workspaces/workspace-settings.service";
import { getCurrentWorkspace } from "@/lib/auth/current-workspace";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function WorkspaceOnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { workspace } = await getCurrentWorkspace(user);
  if (!workspace) redirect("/workspace/new");
  if (workspace.role !== "owner") redirect("/workspace");

  const [state, settings, catalog, invitations, customers] = await Promise.all([
    getWorkspaceOnboarding(user, workspace.tenantId),
    getWorkspaceSettings(user, workspace.tenantId),
    listCatalog(user, workspace.tenantId),
    listInvitations(user, workspace.tenantId),
    listCustomers(user, workspace.tenantId),
  ]);
  if (!state) redirect("/workspace");

  return (
    <WorkspaceOnboarding
      initialCatalog={catalog}
      initialClientValue={customers[0]?.name ?? ""}
      initialSettings={settings}
      initialState={state}
      initialTeamValue={invitations[0]?.email ?? ""}
      tenantId={workspace.tenantId}
      workspaceName={workspace.name}
    />
  );
}
