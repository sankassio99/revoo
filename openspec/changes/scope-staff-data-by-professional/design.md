## Context

The workspace membership already stores a role and may store a workspace-scoped `professionalId`. However, authenticated workspace services currently authorize by membership only: staff appointment queries and mutations can span the whole workspace, availability can include every active professional, and dashboard/follow-up data is workspace-wide. Customer records are intentionally shared, while customer appointment history is currently unfiltered.

The active `add-appointment-journey` change also permits staff to switch from their associated professional to another active professional. This change establishes the access policy that the booking journey and its server-side endpoints must follow.

## Goals / Non-Goals

**Goals:**
- Owners retain access to all active professionals and workspace-wide appointment data.
- Staff have professional-scoped access to appointments, availability, dashboard metrics, follow-up, and customer appointment history.
- Staff can still view and manage the shared workspace customer directory and read the service catalog.
- Enforce authorization in server-side services, including mutations, rather than relying on hidden UI controls.
- Provide a safe and understandable outcome when a staff member has no valid professional association.

**Non-Goals:**
- Add arbitrary per-screen permissions or configurable roles.
- Partition customer records or customer contact details by professional.
- Change public booking or workspace appointment ownership.
- Change how owners calculate workspace-wide follow-up.

## Decisions

### Resolve role and professional scope from the workspace membership

Extend the authorized membership context to include the membership's role and, for staff, its associated professional ID. Keep general workspace membership authorization separate from professional-scoped authorization: shared customer operations remain available to staff without requiring a professional association, while appointment, availability, dashboard, and follow-up operations require an active associated professional.

Owners do not need a professional association and may access any active professional. Staff with a missing, inactive, or invalid association receive a clear authorization response for professional-scoped workflows until an owner assigns a valid professional.

**Alternative considered:** Put authorization only in page components. This would leave authenticated APIs callable with another professional's ID and would not protect server-rendered data.

### Enforce a single-professional scope in every staff appointment operation

Use the authenticated membership context in appointment reads, availability, creation, rescheduling, status changes, and related appointment-history queries. For staff, constrain reads to the associated `professionalId` and reject requests that target another professional. For owners, preserve the current all-professional behavior. Keep the association workspace-scoped and revalidate the associated professional as active when granting access.

The staff booking UI must not offer a professional switcher; its selected professional is fixed to the association. The owner flow continues to offer all active professionals. Server checks remain authoritative if a client submits a forged professional ID or appointment ID.

**Alternative considered:** Filter only the calendar and lock the booking selector. That does not protect direct API requests or action endpoints.

### Keep customer and service data shared, but scope customer history

Leave customer search, listing, creation, and update at workspace scope for both roles, matching the selected shared-client workflow. When a staff member opens a customer record, return only appointments for their associated professional; owners retain complete history. Keep active service-catalog access available to staff for booking, while catalog and team/business administration mutations remain owner-only.

**Alternative considered:** Restrict customer records to the staff member who created them or to clients with their own visits. This would duplicate workspace customer records and conflicts with the chosen shared customer directory.

### Derive staff follow-up from professional-specific visit history

Preserve the existing workspace-level `lastVisitAt` used for owner follow-up. Maintain an additional per-professional last-completed-visit timestamp on the customer record when an appointment is completed, and use only the authenticated staff member's professional entry to build their follow-up list. Backfill this derived field from existing completed appointments before relying on staff follow-up. Do not expose the per-professional map through general customer DTOs.

**Alternative considered:** Query and aggregate all historical appointments on every staff follow-up request. That avoids a migration but scales with appointment history and complicates selecting the latest completed visit per customer.

### Shape dashboard and follow-up data before returning it

Apply the professional constraint to source queries and derived totals, not only to visible appointment rows. A staff dashboard's counts, revenue, statuses, and appointment list must all use the same professional scope. Staff follow-up must use the scoped visit timestamps and workspace marketing permissions; owner results remain workspace-wide.

**Alternative considered:** Fetch workspace-wide totals and filter only rendered items. Aggregate values would still reveal other professionals' activity.

## Risks / Trade-offs

- [Existing staff memberships may not have a professional association] → Keep shared customer access available, block professional-scoped workflows with an actionable message, and let owners assign a professional in Team settings.
- [A professional may be deactivated after assignment] → Revalidate active status for each professional-scoped request and deny access until reassigned.
- [Historical customer visit data lacks a per-professional last-visit value] → Backfill from completed appointments and preserve the existing global timestamp for owners.
- [A missed query or mutation could expose another professional's records] → Centralize scope resolution, test forged IDs and cross-professional reads/writes at service/API boundaries, and avoid UI-only controls.
- [Shared customer management still exposes customer contact and notes to all staff] → This is intentional under the selected policy; keep appointment history separately scoped.

## Migration Plan

1. Deploy membership scope resolution and server-side authorization while preserving owner behavior.
2. Backfill per-professional completed-visit timestamps from existing appointment records; keep existing workspace `lastVisitAt` unchanged.
3. Update appointment, availability, dashboard, follow-up, and customer-history services to apply role-specific scopes.
4. Update navigation and booking controls to match server permissions, and show staff without an association how to request owner assignment.
5. Reconcile the active `add-appointment-journey` spec and design to remove staff selection of other professionals.

Rollback can disable professional-specific filters and ignore the derived customer field; the field is additive and does not alter existing appointment or customer records.

## Open Questions

- None. The staff customer directory is shared, while customer appointment history and follow-up are professional-scoped.
