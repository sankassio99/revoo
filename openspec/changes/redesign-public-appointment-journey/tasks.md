## 1. Public availability and registration contracts

- [x] 1.1 Extend public availability to return provisional candidate times for an active professional and date before service selection, using the shortest active compatible service duration.
- [x] 1.2 Preserve exact-duration public availability for selected services and use the same workspace time zone, operating hours, appointment conflicts, and slot rules in both modes.
- [x] 1.3 Update public client registration validation and persistence to require email and name but accept an omitted phone number.
- [x] 1.4 Add integration coverage for provisional availability, incompatible or inactive records, exact-duration rechecks, and name-only public registration.

## 2. Reusable appointment-flow components

- [x] 2.1 Refactor reusable appointment step presentation to receive availability data and callbacks through an injected loader or props instead of hard-coding staff API requests.
- [x] 2.2 Keep the staff appointment flow wired to its authenticated availability and customer APIs after the component refactor.
- [x] 2.3 Reuse the appointment flow's progress, fixed action, calendar, time, service, and review UI patterns and existing UI primitives with the current Revoo palette.

## 3. Public guided journey

- [x] 3.1 Replace the combined public selection screen with ordered professional, date, time, service, client, and review stages plus progress and back navigation.
- [x] 3.2 Implement public professional and date selection and load workspace-scoped provisional times for the selected professional and date.
- [x] 3.3 After service selection, reload exact availability and return to time selection with a clear message if the provisional time cannot fit the selected services.
- [x] 3.4 Implement email lookup for existing clients and name-only registration for unmatched emails without losing booking selections.
- [x] 3.5 Add an editable appointment summary with workspace, professional, date, time, services, duration, and total; submit the existing public appointment request and retain final server-side conflict handling.
- [x] 3.6 Preserve booking selections safely across back navigation and namespace any session-resumed selection by workspace without persisting client identity data.
- [x] 3.7 Add English and Portuguese translations and accessible focus, progress, live status, responsive layout, and mobile safe-area behavior.

## 4. Public booking coverage

- [x] 4.1 Update public booking integration coverage for the requested stage order, existing-client and new-client paths, and preserved selections during back navigation.
- [x] 4.2 Update public booking browser coverage for mobile and desktop presentation, stage navigation, summary edits, and successful confirmation.
- [x] 4.3 Cover a service selection that invalidates a provisional time and a final booking conflict; verify no appointment is created until a valid time is confirmed.
- [x] 4.4 Verify public booking uses only public workspace-scoped endpoints and the staff appointment flow retains its authenticated behavior.
