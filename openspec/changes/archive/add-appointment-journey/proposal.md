## Why

The current workspace appointment form compresses client, service, professional, and date/time selection into one inline form, making booking difficult to scan and use on mobile. A guided, full-screen flow matching the supplied screens will let staff find a viable time first, identify the right client, validate the service duration, and review the complete booking before saving.

## What Changes

- Replace the inline new-appointment form with a five-step full-screen journey: Date, Time, Client, Service, and Confirm, with a responsive breadcrumb, tappable completed steps, and a fixed step-summary action.
- Add calendar date shortcuts and availability indicators; offer free 30-minute start slots, a next-free-slot shortcut, and a changeable professional defaulted from the logged-in staff member.
- Add live client search by name or phone, with masked phone and last-visit details; allow creating a name-only client and requesting a phone number after booking.
- Allow multiple services, show their duration and price, and revalidate the selected time against the combined service duration before confirmation.
- Add a review screen with edit links that return to Confirm, and a default-on reminder preference matching the supplied screen. Persist the preference with the appointment; actual WhatsApp delivery is not included because no delivery path currently exists.
- Hide the workspace bottom navigation while the flow is open, and preserve later selections when navigating backward unless they are no longer valid.
- Associate workspace staff with their professional record so the logged-in barber can be selected by default.
- Add contextual shortcuts from an open calendar slot, recent clients, and a client's most recent service/professional combination.

## Capabilities

### New Capabilities
- `staff-appointment-booking`: Guided appointment creation by workspace staff, including availability, client selection/creation, service fit, review, and persistence.

### Modified Capabilities
- None.

## Impact

- Reuses the authenticated appointment creation endpoint and `createAppointment` service for final validation, conflict protection, and appointment persistence.
- Extends appointment availability for the staff flow to support 30-minute slots and date-level availability across active professionals.
- Updates customer search/creation to support name-only records and post-booking phone capture.
- Adds a workspace-scoped staff-to-professional association.
- Updates the workspace appointment entry points and shell behavior to host the full-screen flow and hide bottom navigation during booking.
- Stores the reminder preference on the appointment; sending WhatsApp reminders remains outside this change.
