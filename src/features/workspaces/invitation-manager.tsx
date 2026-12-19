"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useLanguage } from "@/features/i18n/language-provider";
import { translate } from "@/lib/i18n/messages";
import { WorkspaceInvitationForm } from "@/features/workspaces/workspace-invitation-form";

type Invitation = {
  id: string;
  email: string;
  status: string;
  expiresAt: string | null;
};

type TeamMember = {
  userId: string;
  displayName: string;
  email: string;
  role: "owner" | "staff";
  status: "active" | "revoked";
  professionalId: string | null;
};

type Professional = { id: string; name: string };

export function InvitationManager({
  tenantId,
  currentUserId,
  invitations,
  members,
  professionals,
}: {
  tenantId: string;
  currentUserId: string;
  invitations: Invitation[];
  members: TeamMember[];
  professionals: Professional[];
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [createInviteOpen, setCreateInviteOpen] = useState(false);
  const [recentInvitationsOpen, setRecentInvitationsOpen] = useState(false);

  async function revoke(invitationId: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/invitations`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke", invitationId }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(translate(locale, result.error ?? "Invitation could not be revoked."));
      setMessage(translate(locale, "Invitation revoked."));
      router.refresh();
    } catch (revokeError) {
      setError(revokeError instanceof Error ? translate(locale, revokeError.message) : translate(locale, "Invitation could not be revoked."));
    } finally {
      setBusy(false);
    }
  }

  async function revokeMember(userId: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/workspaces/${tenantId}/members?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" },
      );
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(translate(locale, result.error ?? "Team member access could not be revoked."));
      setMessage(translate(locale, "Team member access revoked."));
      router.refresh();
    } catch (revokeError) {
      setError(revokeError instanceof Error ? translate(locale, revokeError.message) : translate(locale, "Team member access could not be revoked."));
    } finally {
      setBusy(false);
    }
  }

  async function assignProfessional(userId: string, professionalId: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, professionalId: professionalId || null }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Professional assignment could not be saved."));
      }
      setMessage(translate(locale, "Professional assignment saved."));
      router.refresh();
    } catch (assignmentError) {
      setError(
        assignmentError instanceof Error
          ? assignmentError.message
          : translate(locale, "Professional assignment could not be saved."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function changeMemberRole(userId: string, role: TeamMember["role"]) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/workspaces/${tenantId}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "change-role", userId, role }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(translate(locale, result.error ?? "Member role could not be changed."));
      }
      setMessage(translate(locale, "Member role updated."));
      router.refresh();
    } catch (roleError) {
      setError(
        roleError instanceof Error
          ? translate(locale, roleError.message)
          : translate(locale, "Member role could not be changed."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-9">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Dialog onOpenChange={setCreateInviteOpen} open={createInviteOpen}>
          <DialogTrigger render={<Button className="w-full sm:w-auto" leftIcon={<span aria-hidden="true">+</span>} type="button" variant="accent" />}>
            {translate(locale, "Create Invite")}
          </DialogTrigger>
          {createInviteOpen && (
            <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle id="invite-heading">{translate(locale, "Create Invite")}</DialogTitle>
              </DialogHeader>
              <WorkspaceInvitationForm
                onCancel={() => setCreateInviteOpen(false)}
                professionals={professionals}
                tenantId={tenantId}
              />
            </DialogContent>
          )}
        </Dialog>

        <Dialog onOpenChange={setRecentInvitationsOpen} open={recentInvitationsOpen}>
          <DialogTrigger render={<Button className="w-full sm:w-auto" type="button" variant="outline" />}>
            {translate(locale, "Recent invitations")}
          </DialogTrigger>
          {recentInvitationsOpen && (
            <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle id="invitations-heading">{translate(locale, "Recent invitations")}</DialogTitle>
              </DialogHeader>
              <section aria-labelledby="invitations-heading">
                {invitations.length ? (
                  <ul className="mt-4 divide-y divide-line border-y border-line">
                    {invitations.map((invitation) => (
                      <li className="flex flex-wrap items-center gap-3 py-4" key={invitation.id}>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{invitation.email}</p>
                          <p className="mt-1 text-[11px] capitalize text-muted">
                            {translate(locale, invitation.status)}{invitation.expiresAt && invitation.status === "pending" ? ` · ${translate(locale, "expires")} ${new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(invitation.expiresAt))}` : ""}
                          </p>
                        </div>
                        {invitation.status === "pending" && (
                          <button className="text-xs font-medium text-muted hover:text-red-700 disabled:opacity-60" disabled={busy} onClick={() => void revoke(invitation.id)} type="button">{translate(locale, "Revoke")}</button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 border-y border-line py-7 text-xs text-muted">{translate(locale, "No invitations have been created for this workspace.")}</p>
                )}
              </section>
              {(error || message) && <p aria-live={error ? "assertive" : "polite"} className={`mt-3 text-xs ${error ? "text-red-700" : "text-forest"}`}>{error || message}</p>}
            </DialogContent>
          )}
        </Dialog>
      </div>

      <section aria-labelledby="members-heading" className="lg:col-span-2">
        <h2 className="text-sm font-medium text-ink" id="members-heading">{translate(locale, "Workspace members")}</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {members.map((member) => (
            <li className="flex flex-wrap items-center gap-3 py-4" key={member.userId}>
              <div className="flex-1">
                <p className="truncate text-sm font-medium text-ink">
                  {member.displayName || member.email || translate(locale, "Team member")}
                </p>
                <p className="mt-1 text-[11px] capitalize text-muted">{translate(locale, member.role)} · {translate(locale, member.status)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
              {member.status === "active" && member.userId !== currentUserId && (
                <label className="grid gap-1 text-[10px] font-medium text-muted">
                  {translate(locale, "Workspace role")}
                  <select
                    aria-label={`${translate(locale, "Workspace role")} · ${member.displayName || member.email || translate(locale, "Team member")}`}
                    className="min-h-10 rounded-lg border border-line bg-white px-3 text-xs text-ink"
                    disabled={busy}
                    onChange={(event) => {
                      const role = event.target.value;
                      if (role === "owner" || role === "staff") {
                        void changeMemberRole(member.userId, role);
                      }
                    }}
                    value={member.role}
                  >
                    <option value="staff">{translate(locale, "staff")}</option>
                    <option value="owner">{translate(locale, "owner")}</option>
                  </select>
                </label>
              )}
              <label className="grid gap-1 text-[10px] font-medium text-muted">
                {translate(locale, "Professional")}
                <select
                  aria-label={`${translate(locale, "Professional")} · ${member.displayName || member.email || translate(locale, "Team member")}`}
                  className="min-h-10 rounded-lg border border-line bg-white px-3 text-xs text-ink"
                  disabled={busy || member.status !== "active"}
                  onChange={(event) => void assignProfessional(member.userId, event.target.value)}
                  value={member.professionalId ?? ""}
                >
                  <option value="">{translate(locale, "No professional assigned")}</option>
                  {member.professionalId && !professionals.some((professional) => professional.id === member.professionalId) && (
                    <option disabled value={member.professionalId}>{translate(locale, "Inactive professional assignment")}</option>
                  )}
                  {professionals.map((professional) => (
                    <option key={professional.id} value={professional.id}>{professional.name}</option>
                  ))}
                </select>
              </label>
              {member.role === "staff" && member.status === "active" && (
                <button className="text-xs font-medium text-muted hover:text-red-700 disabled:opacity-60" disabled={busy} onClick={() => void revokeMember(member.userId)} type="button">{translate(locale, "Revoke access")}</button>
              )}
              </div>
            </li>
          ))}
          {!members.length && <li className="py-5 text-xs text-muted">{translate(locale, "No team members yet.")}</li>}
        </ul>
      </section>
      {!recentInvitationsOpen && (error || message) && <p aria-live={error ? "assertive" : "polite"} className={`text-xs ${error ? "text-red-700" : "text-forest"}`}>{error || message}</p>}
    </div>
  );
}
