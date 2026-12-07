## ADDED Requirements

### Requirement: Workspace owners retain workspace-wide professional access
The system MUST allow an active workspace owner to view and manage appointment-related data for every active professional in that workspace without requiring a professional association on the owner's membership.

#### Scenario: Owner views the workspace calendar
- **WHEN** an owner opens the appointment calendar for a valid date range
- **THEN** the system returns appointments for all professionals in that workspace

#### Scenario: Owner books for another professional
- **WHEN** an owner creates an appointment for any active professional in the workspace
- **THEN** the system accepts the professional selection if all other booking validations pass

### Requirement: Staff professional workflows are limited to the associated professional
The system MUST resolve the active staff member's professional association from that member's workspace membership and MUST restrict appointment and availability reads and writes to that associated professional. A staff request targeting a different professional MUST be rejected by the server.

#### Scenario: Staff views appointments
- **WHEN** an active staff member with an active professional association requests appointments
- **THEN** the system returns only appointments assigned to that associated professional

#### Scenario: Staff requests availability
- **WHEN** an active staff member requests availability for a date range
- **THEN** the system calculates availability only for the associated professional and MUST NOT reveal other professionals' availability

#### Scenario: Staff attempts to book for a colleague
- **WHEN** staff submits an appointment request with another professional's ID
- **THEN** the system rejects the request and creates no appointment

#### Scenario: Staff attempts to mutate a colleague's appointment
- **WHEN** staff attempts to reschedule, cancel, complete, or otherwise update an appointment assigned to another professional
- **THEN** the system rejects the request and leaves the appointment unchanged

#### Scenario: Staff has no valid professional association
- **WHEN** staff requests a professional-scoped workflow and has no association or the associated professional is inactive
- **THEN** the system denies the request with an actionable authorization error and returns no professional-specific data

### Requirement: Staff appointment summaries are professionally scoped
The system MUST calculate staff dashboard appointment counts, status totals, revenue, appointment previews, and follow-up results only from the associated professional's records. Workspace-wide totals and follow-up MUST remain available to owners.

#### Scenario: Staff views dashboard totals
- **WHEN** staff opens the workspace dashboard
- **THEN** all appointment-based totals and previews represent only appointments for the associated professional

#### Scenario: Staff views follow-up customers
- **WHEN** staff opens follow-up
- **THEN** the system returns only customers whose last completed visit with the associated professional is beyond the configured workspace reactivation interval and whose communication permissions allow follow-up

#### Scenario: Owner views follow-up customers
- **WHEN** an owner opens follow-up
- **THEN** the system retains workspace-wide follow-up behavior based on each customer's last completed workspace visit

### Requirement: Customer directory is shared but appointment history is scoped
The system MUST allow active workspace staff to view, search, create, and update workspace customer records and to read the service catalog. For staff, customer appointment history MUST include only appointments assigned to the associated professional. Owners MUST retain complete customer appointment history and catalog management access.

#### Scenario: Staff searches shared customers
- **WHEN** staff searches or lists workspace customers
- **THEN** the system returns the shared active customer records for the workspace

#### Scenario: Staff views a customer's appointment history
- **WHEN** staff opens a customer record with appointments across multiple professionals
- **THEN** the system returns only appointments assigned to staff's associated professional

#### Scenario: Staff accesses service catalog
- **WHEN** staff opens the service catalog for booking
- **THEN** the system allows read-only access to active workspace services and rejects catalog mutations

### Requirement: Workspace administration remains owner-only
The system MUST restrict team membership and professional assignments, business settings, and service-catalog mutations to workspace owners. Staff MUST NOT gain access to another member's professional assignment through workspace APIs.

#### Scenario: Staff attempts team administration
- **WHEN** staff requests team membership or assignment data or attempts to change it
- **THEN** the system denies the request without exposing other members' private account details

#### Scenario: Owner assigns a staff professional
- **WHEN** an owner assigns an active workspace staff member to an active professional in the same workspace
- **THEN** the system stores the association on that workspace membership
