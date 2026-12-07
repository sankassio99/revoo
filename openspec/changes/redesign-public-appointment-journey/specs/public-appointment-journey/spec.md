## ADDED Requirements

### Requirement: Ordered public appointment steps
The public booking experience MUST guide a client through professional selection, date selection, time selection, service selection, client identification, and appointment review in that order. It MUST show progress and provide clear back and continue actions for each step.

#### Scenario: Client completes each booking step
- **WHEN** a client completes the required selection or details for the current step
- **THEN** the experience advances to the next step in the specified order and marks the current progress

#### Scenario: Client returns to edit an earlier choice
- **WHEN** a client uses back navigation or an edit action from the summary
- **THEN** the requested earlier step opens with still-valid choices preserved

### Requirement: Professional and date selection
The public journey MUST let a client choose an active public professional and a valid future date before choosing a time. Public availability MUST remain scoped to the selected workspace.

#### Scenario: Client chooses a professional and date
- **WHEN** a client selects an active professional and a valid future date
- **THEN** the journey retains both choices and offers time selection for that professional and date

#### Scenario: Client changes the professional or date
- **WHEN** a client changes the selected professional or date
- **THEN** any previously selected time is cleared and availability is loaded for the updated choices

### Requirement: Provisional time selection before services
The public journey MUST show candidate start times before service selection using the active services compatible with the selected professional. It MUST label or otherwise communicate that the selected time is provisional until the service selection is checked.

#### Scenario: Candidate times are available
- **WHEN** a client opens the time step before choosing services
- **THEN** the system shows candidate times calculated from the shortest active compatible service duration, the workspace time zone and hours, and existing appointments

#### Scenario: No candidate time is available
- **WHEN** no candidate start time is available for the selected professional and date
- **THEN** the journey explains that no time is available and lets the client choose another date or professional

### Requirement: Service selection validates the selected time
The public journey MUST allow a client to select one or more active services compatible with the selected professional and MUST recalculate availability using their combined duration. A client MUST NOT proceed with a time that cannot accommodate the selected services.

#### Scenario: Selected time accommodates services
- **WHEN** the client selects services and the provisional time remains available for their combined duration
- **THEN** the exact duration and total price are shown and the client may continue to client identification

#### Scenario: Selected time does not accommodate services
- **WHEN** the selected time is unavailable for the selected services' combined duration
- **THEN** the time is cleared, the valid professional, date, and services are preserved, and the client is returned to choose another time

### Requirement: Conditional public client identification
The public journey MUST request an email address and check it only within the selected workspace. For an existing client, it MUST continue with the resolved client. For an unmatched email, it MUST require the client's name and MUST NOT require a phone number to register and proceed.

#### Scenario: Email matches an existing client
- **WHEN** the email resolves to an active client in the selected workspace
- **THEN** the client can continue without entering a name again and all booking selections remain intact

#### Scenario: Email does not match an existing client
- **WHEN** the email does not resolve to an active client in the selected workspace
- **THEN** the journey asks for the client's name, accepts registration without a phone number, and preserves the booking selections

### Requirement: Review and confirm public appointment
Before submission, the public journey MUST show a review of the workspace, professional, date, time, selected services, duration, and total price. Appointment creation MUST revalidate the selected services and time on the server before creating one appointment.

#### Scenario: Client confirms a still-available appointment
- **WHEN** the client confirms a valid reviewed appointment and the selected time remains available
- **THEN** exactly one appointment is created and the public confirmation shows its relevant details

#### Scenario: Time becomes unavailable before confirmation
- **WHEN** final appointment creation detects that the selected time is no longer available
- **THEN** no appointment is created, the client is told to choose another time, and the journey returns to time selection with other valid choices preserved

### Requirement: Reuse appointment UI patterns accessibly
The public booking journey MUST reuse the existing appointment-flow presentation and UI components, follow the current Revoo color palette, and remain responsive and operable with keyboard and assistive technology. Public data requests MUST use public workspace-scoped endpoints and MUST NOT depend on staff authentication or expose staff-only data.

#### Scenario: Client uses the flow on mobile or desktop
- **WHEN** the public booking journey is displayed at a narrow or wide viewport
- **THEN** step content and primary actions remain visible and operable without horizontal scrolling, including safe-area space for the fixed action

#### Scenario: Client navigates or receives status updates accessibly
- **WHEN** a client uses keyboard or assistive technology or an availability status changes
- **THEN** controls have accessible names and focus states, the current step is identified, and important status messages are announced
