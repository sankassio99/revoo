## ADDED Requirements

### Requirement: Staff can create an appointment in a guided full-screen flow
The system MUST provide a full-screen five-step appointment flow in this order: Date, Time, Client, Service, and Confirm. The flow MUST show a responsive breadcrumb whose current step is emphasized, future steps are muted, and completed steps show their selected value and a completion mark. On small screens the breadcrumb MAY wrap or collapse earlier steps into an ellipsis. Completed steps MUST be tappable without discarding later selections that remain valid. The flow MUST hide the workspace bottom navigation while open. Each selection step MUST have a fixed bottom action that summarizes the current choice; Confirm MUST have only one primary action.

#### Scenario: Open a new appointment
- **WHEN** workspace staff opens New appointment
- **THEN** the system shows the Date step in a full-screen sheet with the five-step breadcrumb, a fixed action summarizing the selected date, and no workspace bottom navigation

#### Scenario: Return to a completed step
- **WHEN** staff taps a completed breadcrumb step
- **THEN** the system returns to that step and retains later selections that remain valid

#### Scenario: Edit details from Confirm
- **WHEN** staff taps a pencil action for Client, Service, or Professional on Confirm and completes the edit
- **THEN** the system returns directly to Confirm with the updated summary

### Requirement: Staff can select an available date
The Date step MUST show a month calendar, preselect the workspace-local current date, provide Today, Tomorrow, and Saturday shortcuts, disable past dates, and visually mark fully booked dates as unavailable. For an owner, a date is fully booked only when no active professional has an available 30-minute start slot. For staff, availability MUST be calculated only for the active professional associated with the staff member's workspace membership.

#### Scenario: Select a valid date
- **WHEN** a workspace member selects a future date with an available 30-minute start for at least one professional they are authorized to book
- **THEN** the system records that date and enables continuation to Time

#### Scenario: Prevent a past or fully booked date
- **WHEN** a date is in the past or no authorized professional has a free 30-minute start slot on it
- **THEN** the calendar presents the date as disabled and staff cannot select it

#### Scenario: Use a quick date
- **WHEN** staff selects Today, Tomorrow, or Saturday
- **THEN** the calendar selects that workspace-local date and refreshes its availability state

### Requirement: Workspace members can select an authorized professional and free start time
The Time step MUST show only free start times on a 30-minute grid for the selected professional, grouped into Morning and Afternoon, and MUST provide a Next free slot shortcut. Owners MUST be able to select any active professional. Staff MUST be locked to the active professional associated with their workspace membership and MUST NOT see or select another professional.

#### Scenario: Use the associated professional
- **WHEN** the logged-in member has an association to an active professional in the workspace
- **THEN** the Time step selects that professional by default

#### Scenario: Owner selects any active professional
- **WHEN** an owner opens the Time step
- **THEN** the owner can select any active professional in the workspace

#### Scenario: Require owner assignment when staff has no valid association
- **WHEN** staff has no professional association or its associated professional is inactive
- **THEN** the system blocks professional-scoped booking and explains that an owner must assign an active professional

#### Scenario: Show free 30-minute starts
- **WHEN** a workspace member selects a date and an authorized professional
- **THEN** the system shows only 30-minute-grid start times with at least 30 minutes free within workspace operating hours

#### Scenario: Find the next free slot
- **WHEN** a workspace member activates Next free slot
- **THEN** the system selects the earliest available 30-minute start for that professional within the next 30 calendar days

### Requirement: Staff can find and select an existing client or create a new one
The Client step MUST provide one live search field for client name or phone. Matches MUST show the client's name, masked phone, and last visit when available. A create-new option MUST appear after matches, require only a name, and preserve the selected client during subsequent steps. After a successful booking for a client without a phone, the system MUST offer optional phone capture without blocking the booking.

#### Scenario: Distinguish matching clients
- **WHEN** a search returns clients with similar names
- **THEN** each result shows its masked phone and last-visit date when available

#### Scenario: Create a name-only client
- **WHEN** staff selects Create as new client for the typed name
- **THEN** the system creates or selects a client record using the name without requiring a phone number

#### Scenario: Add a phone after booking
- **WHEN** an appointment is successfully created for a client with no phone
- **THEN** the system offers an optional phone-entry action and does not undo or block the appointment if staff skips it

### Requirement: Staff can select services and verify that they fit the chosen time
The Service step MUST list active services compatible with the selected professional, allow multiple selections, and show each service's duration and price. The fixed bottom action MUST show the cumulative duration and total price. The system MUST validate the combined service duration against the selected start time and offer nearby valid starts when it does not fit.

#### Scenario: Select multiple services
- **WHEN** staff selects one or more services
- **THEN** the system shows the combined duration and price in the fixed bottom action

#### Scenario: Service duration does not fit
- **WHEN** the selected services do not fit from the chosen start time to workspace closing or the next appointment
- **THEN** the system explains the duration conflict and offers nearby 30-minute starts that fit the full duration

#### Scenario: Preserve booking choices when changing time
- **WHEN** staff chooses a suggested start after a service-fit warning
- **THEN** the system retains the selected client and services and continues with the updated time

### Requirement: Staff can review and confirm the appointment
The Confirm step MUST be a separate page titled "Is everything right?" and summarize the local date, time range, and total price in a dark prominent card. It MUST show Client, Service, and Professional rows with pencil actions. It MUST show a default-on reminder preference labelled for WhatsApp two hours before and provide only one primary action: Confirm appointment.

#### Scenario: Review the complete booking
- **WHEN** staff reaches Confirm with valid selections
- **THEN** the system shows the date, time range, total, client, selected services, professional, and enabled reminder preference

#### Scenario: Change a reviewed detail
- **WHEN** staff uses a pencil action and changes the corresponding selection
- **THEN** the system returns to Confirm and displays the revised booking

### Requirement: Appointment creation uses authenticated server-side validation
The system MUST persist appointments through the authenticated workspace appointment service. The server MUST validate workspace membership, active client/service/professional records, professional-service assignments, operating hours, service duration, and schedule conflicts at confirmation time. A stale or conflicting slot MUST NOT create an appointment. The system MUST persist the reminder preference on the appointment without sending a message as part of this capability.

#### Scenario: Confirm an available appointment
- **WHEN** an authorized workspace member confirms a valid booking whose selected interval remains available
- **THEN** the system creates one appointment using the existing appointment record shape and stores the reminder preference

#### Scenario: Slot becomes unavailable before confirmation
- **WHEN** another appointment conflicts with the selected interval before the final save
- **THEN** the system creates no conflicting appointment and prompts staff to choose another available time

#### Scenario: Reject invalid or unauthorized booking
- **WHEN** the request uses an inactive or incompatible record, an out-of-hours interval, a professional outside the member's allowed scope, or a workspace the user cannot access
- **THEN** the server rejects the request and does not create an appointment

#### Scenario: Reminder preference is selected
- **WHEN** staff confirms with the reminder toggle enabled or disabled
- **THEN** the appointment stores that preference and the system sends no WhatsApp message

### Requirement: The flow supports contextual appointment shortcuts
The system MUST support opening the flow from a free calendar slot with its date and time preselected, showing recent clients before a search query is entered, and offering the selected client's most recently used service/professional combination as a shortcut.

#### Scenario: Start from an open calendar slot
- **WHEN** staff opens New appointment from a free calendar slot
- **THEN** the flow preselects that date and time and starts at Client

#### Scenario: Select a recent client
- **WHEN** the Client step opens before staff enters a query
- **THEN** the system shows recent clients as selectable results

#### Scenario: Repeat a client's recent booking
- **WHEN** staff selects a client with a prior appointment and chooses the repeat shortcut
- **THEN** the flow preselects that client's most recent service and professional and advances to Service
