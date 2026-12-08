"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { BottomNav, type BottomNavItem } from "@/components/ui/bottom-nav";
import { resolveWorkspaceBottomNavigation } from "@/features/navigation/navigation-match";

export function WorkspaceBottomNav({ items }: { items: BottomNavItem[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (pathname === "/workspace/appointments" && searchParams.get("new") === "1") return null;

  return (
    <BottomNav
      activeKey={resolveWorkspaceBottomNavigation(pathname, items)}
      items={items}
    />
  );
}
