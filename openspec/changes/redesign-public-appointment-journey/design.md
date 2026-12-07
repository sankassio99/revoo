## Context

The public portal currently has a studio profile followed by a dense booking form that combines professional, service, date, and time selection. Client identification and confirmation are layered into the same selection component. The staff appointment flow in `src/features/appointments/` already provides a focused full-screen journey with progress, one step at a time, a fixed primary action, back navigation, and a review screen.

The public flow has different security and data requirements from the staff flow. Its APIs are anonymous but workspace-scoped. Public availability currently requires a professional, one or more services, and a date; actual available times depend on the selected services' duration. Public registration currently requires email, name, and phone. The requested order puts time before service and asks for name only for a new email, so availability and registration contracts need small, explicit changes.

## Goals / Non-Goals

**Goals:**

- Guide the client in this order: professional → date → time → service → email and conditional name → summary and confirmation.
- Reuse the staff flow's visual components and interaction patterns, and retain the current Revoo colors and design tokens.
- Keep public booking requests anonymous and scoped to the requested workspace.
- Revalidate a provisional time after service selection and again during final appointment creation.
- Require a name for a new client while making a phone number unnecessary for public booking.

**Non-Goals:**

- Change the staff appointment journey, staff permissions, or staff API behavior.
- Add payment, reminders, cancellation, rescheduling, or account authentication to public booking.
- Reserve a time while the client is moving through the public steps.
- Redesign the public studio profile itself.

## Decisions

### Keep the requested order and treat pre-service times as provisional

The time step occurs before the service step as requested. Before a service is selected, the public availability layer will offer candidate start times for the selected professional and date using the shortest active service duration compatible with that professional. This keeps the initial choice grounded in a bookable option instead of an arbitrary 30-minute default. Candidate times are preferences, not reservations.

After the client chooses one or more services, availability is recalculated with their combined duration. If the chosen time cannot fit, keep the professional, date, and services, clear the time, and return the client to the time step with an explanation. The final create operation continues to recheck the complete selection inside the existing server-side booking path. Moving service before time would avoid this recheck but would change the explicitly requested order.

### Reuse staff flow presentation through a data-source boundary

Reuse the step navigation, progress chips, fixed bottom action, calendar/time/service/review presentation, and existing `src/components/ui` primitives from the staff flow. Refactor reusable appointment step components where needed so they receive data and callbacks rather than hard-coding staff API calls. The staff journey continues to supply its authenticated availability loader; the public journey supplies a loader backed only by `/api/public/workspaces/{tenantId}/...` endpoints.

Do not embed the staff `AppointmentCreationFlow` wholesale in the public route. It carries role-based professional behavior, staff customer search, and requests to authenticated workspace APIs. Shared presentation must not grant an anonymous visitor access to staff data or routes.

### Add a public pre-service availability query

Extend the public availability operation to return candidate start times for a professional and date when no service IDs have been selected. In this mode, derive the candidate duration on the server from active services assigned to the active professional. Keep the existing service-specific mode for rechecking the exact selection after the service step. Both modes use workspace time zone, working hours, existing appointments, and the same slot calculation rules; all booking data remains server-derived.

The date step can use the shared calendar interaction. It may let the client select a valid future date and show actual availability on the following time step; it must not claim that a date has a reservable slot before the service duration is known.

### Make public registration name-only for new clients

Keep the current email lookup to distinguish an existing client from a new one. Existing clients continue with the resolved public client projection. For an unmatched email, ask for the client's name and register without requiring a phone number. Update request validation and persistence to accept an absent phone while preserving the existing customer model's safe representation for clients without a phone. Do not store client email or name in session storage; only booking choices may be retained, and those choices must be namespaced to the workspace.

### Confirm from a review step

The summary step shows workspace, professional, date, time, services, duration, and total price, with edit actions that return to the relevant step while preserving valid choices. Confirmation submits the existing public appointment selection shape. The server remains authoritative for client resolution, service data, duration, price, and slot availability. A conflict clears the time and routes back to time selection; a successful request displays the existing public confirmation details.

### Preserve the existing visual system and localization

Use the existing Revoo palette, spacing, typography, and `src/components/ui` components. Match the staff flow's full-screen responsive surface and fixed bottom action while retaining public-portal context, language controls, and the workspace time zone. Add English and Portuguese translations for all step labels, prompts, validation messages, and status text. Keep keyboard navigation, focus visibility, semantic current-step indication, and live status announcements.

## Risks / Trade-offs

- **A provisional time may not fit the selected combination of services** → Recalculate after service selection, clearly explain conflicts, and require a valid time before identity or confirmation.
- **The shortest compatible service may produce a broad candidate list** → Label times as provisional until service selection and use exact-duration availability as soon as services are known.
- **Sharing step components could couple public and staff flows** → Inject data loaders and callbacks; keep authentication, role checks, and endpoint selection in their respective flow owners.
- **Removing the phone requirement could affect assumptions in customer persistence** → Preserve the existing optional/empty phone representation and cover both new registration and existing client matching.
- **A fixed bottom action can cover content on small screens** → Include safe-area padding and enough scroll clearance, following the staff flow pattern.

## Migration Plan

No bulk data migration is expected. Update public client registration to allow a missing phone while continuing to read existing customer records with phone numbers. Keep existing appointment records and the final public appointment request compatible. Rollback can restore the old public UI and registration requirement; the new availability mode is additive and can remain unused.

## Open Questions

None. The requested stage order is retained, and a provisional-time policy addresses the service-duration dependency.
