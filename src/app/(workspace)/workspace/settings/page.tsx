import Link from "next/link";
import {
  ChartLineUp,
  Globe,
  Scissors,
  Storefront,
  UserCircleCheck,
  UsersFour,
  UsersThree,
} from "@phosphor-icons/react/dist/ssr";
import { AppHeader } from "@/components/ui/app-header";
import { ListRow } from "@/components/ui/list-row";
import type { Tone } from "@/components/ui/tones";
import { getFollowUpCustomers } from "@/features/dashboard/dashboard.service";
import { getCurrentWorkspace } from "@/lib/auth/current-workspace";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getRequestLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/messages";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { getPublicBookingPath } from "@/features/workspaces/workspace-onboarding.schema";

export const dynamic = "force-dynamic";

const settingsDestinations = [
  {
    title: "Your customers",
    description: "Files, notes and history",
    href: "/workspace/customers",
    tone: "sun",
    icon: <UsersThree />,
  },
  {
    title: "Services",
    description: "Prices and durations",
    href: "/workspace/settings/catalog",
    tone: "brand",
    icon: <Scissors />,
  },
  {
    title: "Reports",
    description: "For your workspace.",
    href: "/workspace/reports",
    tone: "stone",
    icon: <ChartLineUp />,
  },
  {
    title: "Professionals",
    description: "Hours and specialties",
    href: "/workspace/settings/catalog",
    tone: "leaf",
    icon: <UserCircleCheck />,
    ownerOnly: true,
  },
  {
    title: "Your business",
    description: "Name, address and hours",
    href: "/workspace/settings/business",
    tone: "ink",
    icon: <Storefront />,
    ownerOnly: true,
  },
  {
    title: "Team",
    description: "Invites and permissions",
    href: "/workspace/settings/team",
    tone: "stone",
    icon: <UsersFour />,
    ownerOnly: true,
  },
] satisfies Array<{
  title: string;
  description: string;
  href: string;
  tone: Tone;
  icon: React.ReactNode;
  ownerOnly?: boolean;
}>;

export default async function WorkspaceSettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { workspace } = await getCurrentWorkspace(user);
  const locale = await getRequestLocale();

  if (!workspace) {
    return (
      <section className="mx-auto flex min-h-[calc(100dvh-11rem)] max-w-[700px] flex-col justify-center py-10">
        <h1 className="text-3xl font-medium tracking-[-0.06em] text-ink">
          {translate(locale, "Settings")}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {translate(locale, "Create a workspace before configuring business settings.")}
        </p>
        <Link className="mt-4 inline-block text-sm text-forest underline underline-offset-4" href="/workspace/new">
          {translate(locale, "Create a workspace")}
        </Link>
        <div className="mt-6 border-t border-line pt-4">
          <SignOutButton className="min-h-12 rounded-full text-muted hover:bg-surface hover:text-ink" />
        </div>
      </section>
    );
  }
  const notifications =
    workspace.role === "owner" &&
    (await getFollowUpCustomers(user, workspace.tenantId)).customers.length > 0;

  return (
    <div className="-mx-4 -mt-7 -mb-10 min-h-dvh p-1.5 sm:-mx-7 sm:-mt-9 lg:-mx-10">
      <section
        aria-labelledby="settings-hub-heading"
        className="page-reveal mx-auto flex min-h-[calc(100dvh-12px)] w-full flex-col rounded-[32px] bg-canvas px-3 pb-28 pt-5 text-ink"
      >
        <AppHeader
          title={workspace.name}
          subtitle={translate(locale, "Your studio")}
          notifications={notifications}
        />

        <div className="mt-6">
          <h1
            className="text-display font-medium tracking-[-0.06em] text-ink"
            id="settings-hub-heading"
          >
            {translate(locale, "Settings")}
          </h1>
          {workspace.role === "owner" && (
            <p className="mt-1 text-sm text-muted">
              {translate(locale, "Manage your studio, team and services.")}
            </p>
          )}
        </div>

        <nav
          aria-label={translate(locale, "Settings destinations")}
          className="mt-5"
        >
          <ul className="grid gap-2">
            {settingsDestinations
              .filter((destination) => !destination.ownerOnly || workspace.role === "owner")
              .map((destination) => (
                <li key={destination.title}>
                  <ListRow
                    href={destination.href}
                    icon={destination.icon}
                    subtitle={translate(locale, destination.description)}
                    title={translate(locale, destination.title)}
                    tone={destination.tone}
                  />
                </li>
              ))}
            <li>
              <ListRow
                href={getPublicBookingPath(workspace.tenantId)}
                icon={<Globe />}
                subtitle={translate(locale, "Share your booking.")}
                target="_blank"
                title={translate(locale, "Public portal")}
                tone="brand"
              />
            </li>
          </ul>
        </nav>
        <div className="mt-5 border-t border-line pt-4">
          <SignOutButton className="min-h-12 rounded-full text-muted hover:bg-surface hover:text-ink" />
        </div>
      </section>
    </div>
  );
}
