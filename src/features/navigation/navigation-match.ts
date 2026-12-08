import { navigationItems } from "@/features/navigation/navigation-items";

export type NavigationMatch = {
  activeHref: string | null;
  activeGroup: string | null;
};

function normalizePath(pathname: string) {
  if (pathname === "/") {
    return pathname;
  }

  return pathname.replace(/\/+$/, "");
}

function matchesRoute(pathname: string, href: string, section: boolean) {
  return pathname === href || (section && pathname.startsWith(`${href}/`));
}

export function resolveNavigation(pathname: string): NavigationMatch {
  const currentPath = normalizePath(pathname);

  for (const item of navigationItems) {
    if (item.type === "link" && matchesRoute(currentPath, item.href, item.match !== "exact")) {
      return { activeHref: item.href, activeGroup: null };
    }

    if (item.type === "group") {
      const activeChild = item.items.find((child) =>
        matchesRoute(currentPath, child.href, false),
      );
      if (activeChild) {
        return { activeHref: activeChild.href, activeGroup: item.id };
      }
    }
  }

  return { activeHref: null, activeGroup: null };
}

export function resolveWorkspaceBottomNavigation(
  pathname: string,
  items: ReadonlyArray<{ key: string; href: string }>,
) {
  const currentPath = normalizePath(pathname);
  const activeItems = items.filter(({ key, href }) =>
    key === "reports"
      ? currentPath === href
      : key === "settings"
        ? currentPath.startsWith("/workspace/settings")
        : href === "/workspace"
          ? currentPath === href
          : currentPath.startsWith(href),
  );
  return activeItems.sort((first, second) => second.href.length - first.href.length)[0]?.key ?? "";
}
