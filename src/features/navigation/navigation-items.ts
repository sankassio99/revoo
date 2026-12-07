import { CalendarDots } from "@phosphor-icons/react/dist/csr/CalendarDots";
import { ChartLineUp } from "@phosphor-icons/react/dist/csr/ChartLineUp";
import { GearSix } from "@phosphor-icons/react/dist/csr/GearSix";
import { House } from "@phosphor-icons/react/dist/csr/House";
import { Package } from "@phosphor-icons/react/dist/csr/Package";
import { UsersThree } from "@phosphor-icons/react/dist/csr/UsersThree";

export const navigationItems = [
  {
    type: "link",
    href: "/workspace",
    label: "Overview",
    icon: House,
    match: "exact",
  },
  {
    type: "link",
    href: "/workspace/appointments",
    label: "Appointments",
    icon: CalendarDots,
    match: "exact",
  },
  {
    type: "group",
    id: "settings",
    label: "Settings",
    icon: GearSix,
    items: [
      {
        href: "/workspace/settings",
        label: "Settings overview",
        icon: GearSix,
      },
      {
        href: "/workspace/reports",
        label: "Reports",
        icon: ChartLineUp,
      },
      {
        href: "/workspace/settings/business",
        label: "Business",
        icon: GearSix,
        ownerOnly: true,
      },
      {
        href: "/workspace/settings/catalog",
        label: "Catalog",
        icon: Package,
      },
      {
        href: "/workspace/settings/team",
        label: "Team",
        icon: UsersThree,
        ownerOnly: true,
      },
    ],
  },
] as const;

export function getNavigationItems(role: "owner" | "staff" | null) {
  return navigationItems.map((item) => {
    if (item.type !== "group") return item;
    return {
      ...item,
      items: item.items.filter(
        (destination) => !("ownerOnly" in destination) || role === "owner",
      ),
    };
  });
}

export type NavigationItem = (typeof navigationItems)[number];
export type NavigationLink = Extract<NavigationItem, { type: "link" }>;
export type NavigationGroup = Extract<NavigationItem, { type: "group" }>;
export type NavigationDestination =
  | NavigationLink
  | NavigationGroup["items"][number];
