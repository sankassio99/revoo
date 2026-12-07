## 1. Link Workspace Members to Professionals

- [x] 1.1 Extend workspace membership data and APIs to store and validate an optional workspace-scoped professional association.
- [x] 1.2 Add owner-managed professional assignment to the workspace team interface, including active-professional validation and tests.

## 2. Support Client Search and Name-Only Creation

- [x] 2.1 Allow customer creation with a name and no phone while preserving phone validation when one is provided and avoiding empty-phone duplicate matching.
- [x] 2.2 Extend authenticated customer search results with last-visit metadata and add focused tests for name/phone matching and name-only records.
- [x] 2.3 Add the optional post-booking phone capture path using the existing customer update service and validate its behavior.

## 3. Add Staff Availability

- [x] 3.1 Extend or extract the availability domain to calculate 30-minute-grid starts, full-duration fits, date-level availability across active professionals, and the next free start within 30 days.
- [x] 3.2 Add an authenticated workspace availability endpoint that returns only the data needed by the staff flow.
- [x] 3.3 Add domain and service integration tests for past dates, operating-hour boundaries, existing appointments, DST wall times, professional compatibility, and next-slot search.

## 4. Extend Appointment Persistence

- [x] 4.1 Extend appointment input validation and `createAppointment` persistence for the reminder preference while keeping the existing transactional conflict checks authoritative.
- [x] 4.2 Add integration coverage for appointment creation, stale-slot conflicts, and persisted reminder preference without message delivery.

## 5. Build the Five-Step Appointment Flow

- [x] 5.1 Replace the inline form with a full-screen sheet wizard, responsive breadcrumb, back/edit behavior, fixed step action, and workspace bottom-navigation suppression.
- [x] 5.2 Implement the month calendar, quick date chips, disabled past/full dates, and date-level availability states.
- [x] 5.3 Implement owner-wide professional selection and lock staff to their active associated professional, with an actionable missing-assignment state.
- [x] 5.4 Implement live client search with masked phone/last visit, recent clients, create-new-at-end, name-only selection, and repeat-last-booking shortcut.
- [x] 5.5 Implement multi-service selection, running duration/price summary, full-duration fit validation, and nearby-time suggestions that retain valid selections.
- [x] 5.6 Implement the Confirm summary, pencil edits returning to Confirm, default-on reminder toggle, successful completion state, and optional post-booking phone prompt.
- [x] 5.7 Add locale-aware copy and date/time/money formatting for the new flow.

## 6. Verify the Complete Journey

- [x] 6.1 Add owner/staff coverage for role-specific professional selection, the five-step path, backward navigation, preserved selections, and unavailable-slot recovery.
- [ ] 6.2 Verify the responsive screens, accessibility states, existing appointment entry points, and that final booking still persists through the authenticated appointment service.

Browser verification for 6.2 remains pending at the user's request. The Playwright test could not launch because its Chromium binary is unavailable.
