## Why

The public portal can book appointments, but its selection screen is dense and does not use the guided interaction pattern already established in the staff appointment flow. A focused sequence, styled with the existing Revoo palette, will make it clearer for clients to move from choosing a professional to confirming an appointment, particularly on mobile.

## What Changes

- Reshape the public journey into the requested order: professional, date, time, service, client email and conditional name entry, then summary and confirmation.
- Reuse the step navigation, progress, fixed action, and review patterns from `src/features/appointments`, along with the existing UI components and current color palette.
- Adapt the public availability experience to handle time selection before service selection, then recheck the selected time against the chosen service duration before confirmation.
- For an email not already associated with a public client record, collect the client's name; do not require a phone number to complete public booking.
- Preserve existing public workspace scoping, final availability validation, client matching, and confirmation behavior.

## Capabilities

### New Capabilities

- `public-appointment-journey`: A guided public appointment booking flow with ordered steps, client identification, review, and confirmation.

### Modified Capabilities

<!-- There are no existing capability specs in openspec/specs. -->

## Impact

- Public booking UI in `src/features/public-booking/` and reusable presentation patterns in `src/features/appointments/`.
- Public availability and client registration contracts, validation, and server-side services.
- Existing public booking endpoints remain workspace-scoped; no staff-only appointment endpoint is exposed to anonymous users.
- English and Portuguese translations, public booking integration tests, and browser-level booking coverage.
