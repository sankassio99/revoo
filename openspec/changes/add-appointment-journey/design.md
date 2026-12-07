## Context

The workspace appointment page currently renders `AppointmentForm` inline. Its authenticated POST route calls `createAppointment`, which validates active records, verifies service/professional assignments and operating hours, checks schedule conflicts transactionally, and stores the appointment. Keep this final write path as the source of truth.

The public-booking availability service already calculates free starts from workspace operating hours and existing appointments, but it requires a service selection and returns a 15-minute grid. The new staff flow starts with a date, then a professional and a 30-minute start slot, and only later selects services. Availability therefore needs an authenticated staff-facing contract and a 30-minute provisional-slot calculation, followed by full-duration validation when services are chosen and again when the appointment is saved.

Customer search is available through the workspace customer API. Customer creation currently requires a phone, and search results do not include last-visit details. Workspace membership documents are keyed by user ID and currently carry role/status, making them the natural place for a workspace-scoped professional association. Reminder configuration exists, but there is no message delivery path.

## Goals / Non-Goals

**Goals:**
- Match the supplied five screens, including responsive breadcrumbs, full-screen presentation, fixed step action, review/edit behavior, and hidden bottom navigation.
- Use the existing authenticated appointment service for final validation and persistence.
- Add the data and API support needed for a professional default, searchable clients, name-only new clients, 30-minute availability, and the reminder preference.
- Preserve choices when moving backward and invalidate only choices that are no longer available or compatible.

**Non-Goals:**
- Send WhatsApp or other reminder messages, configure providers, or schedule delivery.
- Change public appointment booking.
- Add professional-specific operating hours; availability continues to use workspace hours and existing appointments.
- Add payment, cancellation, or rescheduling behavior to the creation flow.

## Decisions

### Host the flow as a full-screen sheet on the workspace appointments page

Open the flow from existing appointment entry points using the current new-appointment URL state, and render it as a viewport-sized sheet over the appointments page. The shared workspace shell must hide its bottom navigation while this state is active. Keep wizard state in the client flow component; closing the sheet returns to the calendar.

**Alternative considered:** Replace the appointments route with a dedicated wizard page. A full-screen sheet better preserves the user's calendar context and fits the existing sheet and `?new=1` patterns.

### Keep one ordered wizard state and retain valid downstream choices

Represent the selections (local date, professional, local start, client, services, reminder preference) separately from the active step. Breadcrumb taps and Confirm-page pencil actions update the active step without discarding later values automatically. Recheck availability and compatibility whenever date, time, professional, or services change; clear or request a new choice only when the old value is invalid. Pencil edits from Confirm return to Confirm after the edit.

**Alternative considered:** Reset every later step whenever an earlier step changes. That is simpler but loses valid work and conflicts with the supplied flow notes.

### Separate provisional slot discovery from final duration validation

For Date, owners see a day as available if any active professional has an available 30-minute start slot; staff availability is calculated only for the active professional associated with their workspace membership. For Time, show only 30-minute-grid starts with at least 30 minutes free for the selected professional. Owners can switch among active professionals, while staff are locked to their associated professional and cannot discover availability for colleagues. Staff without a valid association are directed to ask an owner to assign one. "Next free slot" searches forward for the earliest authorized start within the next 30 calendar days. When services are selected, calculate their combined duration and price; if the chosen start cannot fit the full duration, explain the mismatch and offer nearby starts that can fit it, preserving the client and service selections.

Provide an authenticated staff availability endpoint and reuse/extract the public availability domain's time-zone, operating-hours, and overlap logic where possible. Do not call the public endpoint from this authenticated workflow. The final `createAppointment` transaction remains authoritative and rechecks the full selected interval to handle races.

**Alternative considered:** Move Service before Time so every visible slot already fits the final duration. The screenshots specify the opposite order; provisional 30-minute slots plus a later explicit fit check preserves that order.

### Store the professional association on workspace membership

Store the workspace-scoped `professionalId` on `tenants/{tenantId}/members/{userId}` and manage its assignment in the owner-managed team experience. Resolve the staff member's only permitted professional from that membership and validate that the associated professional is active. If the association is missing, inactive, or invalid, block staff professional-scoped booking and show an actionable message instead of falling back to another professional. Owners do not require an association and may select any active professional.

**Alternative considered:** Add a global user-to-professional relation or put a user ID on the professional record. The membership document is already workspace-scoped and keyed by user, so it avoids cross-workspace ambiguity. Letting staff manually choose any professional was rejected because it exposes colleagues' availability and appointments.

### Use the existing customer and appointment services, extending their inputs

Use the authenticated customer search/create/update APIs for Client. Extend customer creation to accept an empty phone while preserving name normalization and search indexing; avoid treating an empty phone as a meaningful duplicate key. Return last-visit metadata for matches and mask phone numbers in the flow UI. Create a selected new client with only its name, then offer phone capture after a successful booking without making phone entry a precondition for the appointment.

Pass the chosen client and booking data to the existing appointment endpoint. Extend its validated input and persisted appointment record with the reminder preference, defaulting to true for this flow. Show the supplied WhatsApp/two-hours-before description, but do not attempt delivery. If a new client has no phone, the post-booking phone prompt lets staff provide one for future use.

**Alternative considered:** Create appointments directly from the UI or bypass the existing service with a new Firestore write. Reusing the authenticated service preserves authorization, transactional conflict checks, schedule guards, snapshots, and audit history.

### Make the Confirm action the only final primary action

The final screen summarizes date/time range and total, then shows Client, Service, and Professional rows with pencil actions. The reminder preference is on by default and persisted with the appointment. The final action creates one appointment; on success, show a completion state and, for name-only clients, an optional phone-capture prompt.

## Risks / Trade-offs

- [A slot with 30 minutes free may not fit the later-selected services] → Revalidate as soon as services are chosen, suggest nearby full-duration starts, and revalidate transactionally at submit.
- [A professional association can become stale when a staff member or professional is deactivated] → Validate it against active workspace membership and active catalog records; fall back to manual selection.
- [Creating a name-only client before booking can leave an unused customer if the flow is abandoned] → Create only after the user explicitly chooses the final "Create as new client" result, and preserve that ID during the flow. Do not create another record on retries.
- [A default-on reminder may be requested when no client phone exists] → Persist the preference without sending messages and offer phone capture after booking; delivery remains a separate capability.
- [Search result metadata adds sensitive client data to an authenticated response] → Keep the endpoint workspace-authorized, return only fields needed by this flow, and mask phone values in the UI.

## Migration Plan

1. Add optional professional association data to workspace member records; existing records remain valid and unassigned members choose a professional manually.
2. Extend customer schemas/services to support name-only records and last-visit search metadata without rewriting existing customers.
3. Add authenticated availability and appointment-flow inputs while retaining server-side validation in `createAppointment`.
4. Deploy the flow and team assignment UI. Existing appointments without a reminder preference remain valid and are not retroactively messaged.
5. Roll back by restoring the existing inline form and ignoring the new optional member/appointment fields; no destructive migration is required.

## Open Questions

- The 30-day "Next free slot" search horizon is a proposed default; confirm whether it should match a workspace booking horizon if one is introduced.
- The supplied screens localize Portuguese labels. The implementation should use the existing locale system; final copy for the optional post-booking phone prompt should be localized with the flow.
