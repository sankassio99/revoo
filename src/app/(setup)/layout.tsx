import { redirect } from "next/navigation";
import { WorkspaceSetupShell } from "@/features/workspaces/workspace-setup-shell";
import { getSessionUser } from "@/lib/auth/session";

export default async function WorkspaceSetupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return <WorkspaceSetupShell>{children}</WorkspaceSetupShell>;
}
