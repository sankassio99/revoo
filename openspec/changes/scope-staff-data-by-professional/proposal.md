## Why

Workspace staff currently share workspace-wide access to appointments and summaries, even when each staff member is associated with a single professional. This change establishes a clear owner-versus-staff boundary so a barber can work with their own schedule without seeing colleagues' appointment data, while the owner retains the whole-workspace view.

## What Changes

- Define the workspace access policy: owners can view and manage all professionals; staff access is limited to the active professional associated with their workspace membership.
- Scope staff appointment discovery, creation, availability, updates, and dashboard data to that professional, enforcing the boundary on the server as well as in the UI.
- Scope staff follow-up results and customer appointment history to visits with their associated professional.
- Keep the customer directory and customer management shared across the workspace, as well as read-only access to the service catalog.
- Keep team and business administration owner-only; require staff to have a valid active professional association before accessing professional-scoped workflows.
- Reconcile the active `add-appointment-journey` contract, which currently allows staff to switch to any active professional.

## Capabilities

### New Capabilities
- `workspace-role-data-scope`: Owner-wide versus staff-professional access across workspace views and operations, including staff appointment limits.

### Modified Capabilities
None. The active `add-appointment-journey` change defines staff appointment booking but has not yet been archived as a baseline capability spec; its conflicting professional-selection behavior must be reconciled as part of this change.

## Impact

- Extends workspace authorization to resolve and enforce a member's professional association.
- Updates appointment list, create, update, and availability services and their authenticated routes.
- Scopes dashboard, follow-up, and customer appointment history while retaining shared customer records and read-only catalog access for staff.
- Updates navigation and workspace pages to reflect owner-only administration and staff-available views.
- Requires reconciliation with the in-progress `add-appointment-journey` change before implementation.
