## Context

The current `/workspace/settings` route renders the business details form. Services and professionals are managed together at `/workspace/settings/catalog`, team access is at `/workspace/settings/team`, and customer management is at `/workspace/customers`.

The dashboard already establishes the desired mobile shell: it renders the workspace identity with `AppHeader`, uses a rounded canvas panel, hides the shared app topbar for that route, and retains the shared bottom navigation. The settings hub should follow that pattern rather than introduce a second header system.

## Goals / Non-Goals

**Goals:**
- Make `/workspace/settings` a clear entry point to the five workspace management areas in the reference.
- Preserve the current business form and its owner/read-only behavior at `/workspace/settings/business`.
- Keep mobile navigation consistent with the dashboard and existing bottom navigation.

**Non-Goals:**
- Split the combined services and professionals catalog into separate management pages.
- Add notification functionality or change the existing notification indicator behavior.
- Change workspace data, APIs, or persistence.

## Decisions

### Use the existing settings route as the hub

Move the current form page to `/workspace/settings/business` and use `/workspace/settings` for the hub. This preserves the business form while making the existing Settings navigation entry land on the new overview. The business row links directly to the moved form.

**Alternative considered:** Add a separate hub URL and leave the form at `/workspace/settings`. This would not make the existing Settings entry match the reference and would create two competing settings entry points.

### Link to existing management destinations

Map Customers to `/workspace/customers`; Services and Professionals to `/workspace/settings/catalog`; Business to `/workspace/settings/business`; and Team to `/workspace/settings/team`. The two catalog rows remain distinct choices in the hub while reusing the existing combined destination.

**Alternative considered:** Create separate services and professionals routes. This is outside the requested hub and would duplicate or split existing catalog behavior.

### Reuse the dashboard shell and header

Use the dashboard's page-panel and `AppHeader` pattern for the hub. Hide the shared app topbar on `/workspace/settings` as it is hidden on `/workspace`; retain the shared sidebar on desktop and bottom navigation on mobile. Use the existing workspace identity and notification indicator behavior rather than introducing a new header or notification flow.

**Alternative considered:** Add a new header below the shared topbar. This would duplicate workspace identity and diverge from the dashboard layout.

### Preserve business form permissions and saving

The moved form continues to use the existing settings service and API, with the same owner edit permissions and non-owner read-only view. No data migration is needed because only the route changes.

## Risks / Trade-offs

- Existing direct links or bookmarks to `/workspace/settings` will now open the hub instead of the form. The Business row provides a direct path to the preserved form.
- Both Services and Professionals lead to the combined catalog page. Their distinct labels support discovery, but the destination does not open a category-specific view.
- The notification control remains as implemented on the dashboard; wiring a notification destination is not part of this change.

## Migration Plan

1. Move the current settings page implementation to `/workspace/settings/business`.
2. Make `/workspace/settings` render the new hub and link each row to its existing destination.
3. Keep the existing API and data model unchanged; no migration is required.
4. Verify nested settings navigation, role-based form behavior, and mobile/desktop shell behavior.

Rollback consists of restoring the existing form as `/workspace/settings` and removing the hub route; no persisted data needs reverting.

## Open Questions

None for this change. Notification interaction remains unchanged and out of scope.
