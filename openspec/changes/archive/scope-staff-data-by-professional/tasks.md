## 1. Reconcile the Appointment Journey Contract

- [x] 1.1 Update the active `add-appointment-journey` spec and design to remove staff switching to other professionals and require the associated professional for staff booking.
- [x] 1.2 Update appointment-flow implementation tasks and tests in `add-appointment-journey` to reflect owner-wide selection and staff-locked selection.

## 2. Enforce Workspace Professional Scope

- [x] 2.1 Extend workspace authorization context to expose role and professional association while keeping shared customer operations available without an association.
- [x] 2.2 Add a reusable server-side authorization helper that grants owners all active professionals and staff only their active associated professional.
- [x] 2.3 Add authorization tests for owners, valid staff associations, missing associations, inactive professionals, and forged professional IDs.
- [x] 2.4 Apply professional-scope checks to appointment listing, creation, availability, rescheduling, status changes, and appointment-history reads.
- [x] 2.5 Verify staff requests for another professional's appointment or availability are rejected without returning data or mutating records.

## 3. Scope Dashboard, Follow-Up, and Customer History

- [x] 3.1 Filter staff dashboard appointments, counts, status totals, and revenue by the associated professional while preserving owner-wide results.
- [x] 3.2 Maintain per-professional last-completed-visit timestamps when appointments are completed without changing the workspace-level last-visit value.
- [x] 3.3 Add an idempotent backfill for per-professional last-completed-visit timestamps from existing completed appointments.
- [x] 3.4 Filter staff follow-up by their professional-specific visit timestamps and workspace communication permissions; preserve owner-wide follow-up.
- [x] 3.5 Filter staff customer appointment history to the associated professional while keeping the customer directory and customer management shared.
- [x] 3.6 Add focused integration tests for dashboard aggregates, follow-up, customer history, and preservation of shared customer records.

## 4. Align Workspace Navigation and Views

- [x] 4.1 Lock the staff appointment flow to the associated professional and retain the all-professional selector for owners.
- [x] 4.2 Restrict team and business administration views and mutations to owners while keeping staff service-catalog access read-only.
- [x] 4.3 Show staff without a valid professional association an actionable assignment message in professional-scoped views.
- [x] 4.4 Add end-to-end coverage proving staff cannot see colleagues' appointments and owners retain workspace-wide access.

## 5. Validate the Change

- [ ] 5.1 Run focused authorization, appointment, dashboard, customer, and follow-up tests.
- [ ] 5.2 Verify the responsive owner and staff views and confirm server-side boundaries remain effective when requests bypass the UI.
