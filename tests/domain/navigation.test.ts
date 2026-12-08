import { describe, expect, it } from "vitest";
import { getNavigationItems } from "@/features/navigation/navigation-items";
import {
  resolveNavigation,
  resolveWorkspaceBottomNavigation,
} from "@/features/navigation/navigation-match";

const bottomNavigationItems = [
  { key: "home", href: "/workspace" },
  { key: "calendar", href: "/workspace/appointments" },
  { key: "settings", href: "/workspace/settings" },
  { key: "reports", href: "/workspace/reports" },
];

describe("resolveNavigation", () => {
  it("matches Overview only at the workspace root", () => {
    expect(resolveNavigation("/workspace")).toEqual({
      activeHref: "/workspace",
      activeGroup: null,
    });

    describe("resolveWorkspaceBottomNavigation", () => {
      it.each([
        ["/workspace", "home"],
        ["/workspace/appointments", "calendar"],
        ["/workspace/settings/team", "settings"],
        ["/workspace/reports", "reports"],
        ["/workspace/unknown", ""],
      ])("selects %s as the active mobile destination", (pathname, activeKey) => {
        expect(
          resolveWorkspaceBottomNavigation(pathname, bottomNavigationItems),
        ).toBe(activeKey);
      });
    });
    expect(resolveNavigation("/workspace/unknown")).toEqual({
      activeHref: null,
      activeGroup: null,
    });
  });

  it("does not expose Customers as a primary navigation destination", () => {
    expect(resolveNavigation("/workspace/customers/customer-123")).toEqual({
      activeHref: null,
      activeGroup: null,
    });
  });

  it("normalizes trailing slashes before matching", () => {
    expect(resolveNavigation("/workspace/settings/")).toEqual({
      activeHref: "/workspace/settings",
      activeGroup: "settings",
    });
  });

  it.each([
    ["/workspace/settings", "/workspace/settings"],
    ["/workspace/reports", "/workspace/reports"],
    ["/workspace/settings/business", "/workspace/settings/business"],
    ["/workspace/settings/catalog", "/workspace/settings/catalog"],
    ["/workspace/settings/team", "/workspace/settings/team"],
  ])("marks the matching Settings destination active at %s", (pathname, activeHref) => {
    expect(resolveNavigation(pathname)).toEqual({
      activeHref,
      activeGroup: "settings",
    });
  });

  it("does not mark Settings active for an unknown child route", () => {
    expect(resolveNavigation("/workspace/settings/unknown")).toEqual({
      activeHref: null,
      activeGroup: null,
    });
  });

  it("shows Settings to staff while hiding owner-only destinations", () => {
    const settingsGroup = getNavigationItems("staff").find(
      (item) => item.type === "group",
    );

    expect(settingsGroup?.type).toBe("group");
    if (settingsGroup?.type !== "group") return;
    expect(settingsGroup.items.map(({ label }) => label)).toEqual([
      "Settings overview",
      "Reports",
      "Catalog",
    ]);
  });
});
