## Why

Workspace owners and staff currently have no way to review historical business performance: the Reports page is only a placeholder, while the dashboard covers today's activity. A role-aware monthly report will make revenue, completed visits, customer reach, and service performance visible without exposing other professionals' data to staff.

## What Changes

- Replace the Reports placeholder with a responsive monthly analytics view based on the provided admin/staff reference.
- Add month navigation and an owner-only professional filter; staff reports are restricted to their assigned active professional.
- Show monthly summary metrics, daily revenue, popular services, and an owner-facing per-professional breakdown.
- Aggregate report data from workspace appointments and related customer/professional records, with localized labels, dates, and currency.

## Capabilities

### New Capabilities
- `workspace-reports`: Monthly, role-scoped workspace reporting and analytics.

### Modified Capabilities
- None.

## Impact

- Affects `src/app/(workspace)/workspace/reports/page.tsx` and introduces server-side report aggregation under `src/features`.
- Uses existing workspace authorization, appointment snapshots, customer/professional records, locale and currency formatting; no new external dependency or public API is required.
