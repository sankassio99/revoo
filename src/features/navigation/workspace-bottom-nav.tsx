"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { BottomNav, type BottomNavItem } from "@/components/ui/bottom-nav";

export function WorkspaceBottomNav({ items }: { items: BottomNavItem[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  if (pathname === "/workspace/appointments" && searchParams.get("new") === "1") return null;
  const isSettingsRoute =
    pathname.startsWith("/workspace/settings") || pathname === "/workspace/reports";
  const match = items
    .filter(({ key, href }) =>
      key === "settings"
        ? isSettingsRoute
        : href === "/workspace"
          ? pathname === href
          : pathname.startsWith(href),
    )
    .sort((a, b) => b.href.length - a.href.length)[0];

  return <BottomNav activeKey={match?.key ?? ""} items={items} />;
}
