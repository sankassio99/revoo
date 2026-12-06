## Why

The current settings entry point opens a detailed business form, making it harder to discover the separate areas owners manage. A focused, mobile-first hub gives users a clear starting point for customers, services, professionals, business details, and team access.

## What Changes

- Replace `/workspace/settings` with a settings hub containing five navigable rows for customers, services, professionals, the business, and the team.
- Move the existing business settings form to `/workspace/settings/business`, preserving its current save behavior and owner/read-only permissions.
- Link Services and Professionals to the existing combined catalog page.
- Follow the dashboard’s mobile shell and header pattern, without showing a duplicate shared mobile topbar; retain the shared bottom navigation.

## Capabilities

### New Capabilities
- `workspace-settings-hub`: Mobile-first settings landing page and navigation to existing workspace management areas.

### Modified Capabilities

## Impact

- Affects the workspace settings route, its business form route, and navigation to existing customer, catalog, and team pages.
- Reuses the dashboard header and existing list-row and bottom-navigation components.
- No API, persistence, or dependency changes are expected.
