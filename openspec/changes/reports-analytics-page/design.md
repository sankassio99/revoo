## Context

The Reports route currently renders a placeholder. The dashboard already reads today's appointments and derives completed-appointment revenue from `amountChargedMinorUnits`, falling back to the booked service snapshot price. Workspace authorization distinguishes owners from staff and resolves each staff member's assigned active professional. Appointment documents include UTC start times, status, customer and professional IDs, and service snapshots.

The reference is a mobile-first monthly report: month controls, an owner professional filter, four summary cards, daily revenue, popular services, and a per-professional list. The report must use the workspace time zone for calendar boundaries and the workspace locale/currency for presentation.

## Goals / Non-Goals

**Goals:**
- Produce a consistent monthly report for owners and staff using existing Firestore records.
- Ensure staff can only query and view reports for their assigned active professional.
- Match the reference's core sections while fitting existing workspace UI and localization patterns.
- Define metric semantics so calculations are testable.

**Non-Goals:**
- Exporting or downloading reports.
- Arbitrary date ranges, cross-workspace comparisons, or custom report-builder controls.
- Introducing a charting dependency or changing appointment/customer data models.

## Decisions

- **Use a server-side report service and existing authorization.** The page obtains the signed-in user and active workspace, then calls a server-only aggregation service. The service uses `requireWorkspaceProfessional`; staff professional scope comes from membership, never from a client-supplied professional ID. Owners may request all professionals or one active professional.
- **Represent the selected period as a local calendar month.** Use a `YYYY-MM` query parameter and workspace time zone to calculate the inclusive local month start and exclusive next-month start as UTC query bounds. Invalid month values resolve to the current workspace-local month; next-month navigation is unavailable.
- **Base operational metrics on completed appointments.** Revenue sums each completed appointment's nonnegative charged amount, falling back to its snapshot price when no valid charged amount exists. Appointment count is completed visits. Customers served is the distinct set of non-archived customers with at least one completed visit in the period. Service counts and revenue are grouped by the saved service snapshot name, preserving booking-time names.
- **Aggregate from appointment records without introducing a new persistence model.** Query appointments for the month, adding the authorized professional filter when applicable. Aggregate daily revenue, service totals, and professional totals in memory; fetch only needed customer and active-professional display records. If query volume becomes a measured bottleneck, a separate rollup design can be considered.
- **Use native accessible controls and existing UI patterns.** Month navigation and the owner-only professional selector submit URL state and preserve the selected month. Render chart bars with accessible text summaries and meaningful labels, rather than adding a charting package.
- **Keep owner-only data out of staff payloads.** The service returns only the assigned professional's aggregate to staff; it does not merely hide the all-professional selector or breakdown in the UI.

Alternatives considered: client-side aggregation was rejected because it exposes raw workspace records and complicates role enforcement. Persisted monthly rollups were rejected because current data volume is unknown and they require backfill/update consistency. A charting library was rejected because a single daily bar visualization does not justify a new dependency.

## Risks / Trade-offs

- [Monthly appointment queries and in-memory aggregation may grow expensive for high-volume workspaces] → Query only the selected month, use Firestore indexes as required, and keep the service boundary suitable for later rollups.
- [Existing appointments may lack a valid charged amount or service snapshot] → Apply the same charged-amount fallback as the dashboard, skip invalid negative/non-numeric amounts, and use a safe display label for missing service names.
- [Workspace-local month boundaries can differ from UTC month boundaries] → Derive bounds through the existing time-domain utilities and test across time zones and daylight-saving transitions.
- [Appointments can contain multiple selected services represented by a combined snapshot name] → Group by the immutable snapshot label rather than re-reading mutable service catalog records.

## Migration Plan

No data migration is required. Deploy the server aggregation and reports UI together. Rollback by reverting the route/service change; appointment data remains unchanged.

## Open Questions

- None. Metric semantics are fixed in the capability specification to avoid role- and period-dependent interpretations.
