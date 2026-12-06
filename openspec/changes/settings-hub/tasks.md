## 1. Preserve and relocate business settings

- [ ] 1.1 Move the existing business settings page to `/workspace/settings/business` without changing its data loading, save behavior, or owner/read-only permissions.
- [ ] 1.2 Confirm existing links to the settings entry point now intentionally lead to the hub, and add the hub's Business link to the relocated form.

## 2. Build the settings hub

- [ ] 2.1 Replace `/workspace/settings` with a localized hub containing the five destinations and titles defined in the spec.
- [ ] 2.2 Reuse the dashboard `AppHeader` and page-panel pattern, and suppress the shared topbar for the hub route without changing other routes.
- [ ] 2.3 Retain the shared bottom navigation and verify the settings item remains active on the hub and nested settings routes.

## 3. Verify behavior and responsive layout

- [ ] 3.1 Add or update focused tests for hub destination links and business settings owner/read-only behavior.
- [ ] 3.2 Run relevant tests and verify the hub and moved form at mobile and desktop breakpoints.
