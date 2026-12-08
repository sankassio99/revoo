## ADDED Requirements

### Requirement: Monthly report period
The workspace reports view MUST show one workspace-local calendar month at a time, default to the current month, and allow navigation to earlier months. It MUST NOT allow navigation beyond the current month. An invalid or unsupported month parameter MUST resolve to the current workspace-local month.

#### Scenario: Open reports for the current month
- **WHEN** an owner or assigned staff member opens Reports without a valid month parameter
- **THEN** the report shows the current month according to the workspace time zone

#### Scenario: Navigate between months
- **WHEN** a user selects a previous month or an available next month
- **THEN** all report sections update to that selected month and the selected month remains represented in the URL

#### Scenario: Attempt to select a future month
- **WHEN** the current month is selected
- **THEN** next-month navigation is unavailable and a future month parameter does not produce a future report

### Requirement: Role-scoped monthly summary
The system MUST calculate monthly revenue and completed-appointment count from completed appointments in the selected workspace-local month. Revenue MUST use a valid nonnegative `amountChargedMinorUnits`, falling back to a valid nonnegative snapshot price when no valid charged amount exists. The summary MUST show the average ticket (monthly revenue divided by completed appointments, or zero when there are none) and distinct non-archived customers with at least one completed appointment in that month. Currency and values MUST use the workspace currency and request locale.

#### Scenario: Owner views all-professional summary
- **WHEN** an owner opens the report with all professionals selected
- **THEN** the summary includes completed appointments and qualifying customers across the workspace, and revenue is the sum of their valid charged or fallback amounts

#### Scenario: Staff views their summary
- **WHEN** assigned staff opens the report
- **THEN** the summary includes only completed appointments and qualifying customers for their assigned active professional

#### Scenario: No completed appointments in the month
- **WHEN** the selected month has no completed appointments in the user's authorized scope
- **THEN** the summary displays zero revenue, zero completed appointments, zero average ticket, and zero customers served with an appropriate empty state

### Requirement: Daily revenue visualization
The report MUST display completed-appointment revenue by workspace-local day for every day in the selected month. Days without qualifying revenue MUST be represented as zero. The chart MUST identify the highest-revenue day when revenue exists, provide an equivalent accessible text summary, and show that day's date and formatted revenue in a tooltip when a bar is clicked.

#### Scenario: Month includes completed revenue
- **WHEN** the selected month has one or more completed appointments with valid revenue
- **THEN** each calendar day is represented, the highest-revenue day is identified, and assistive technology can access the daily values

#### Scenario: Month has no completed revenue
- **WHEN** the selected month has no valid completed-appointment revenue
- **THEN** every day has a zero value and no misleading best-day result is shown

#### Scenario: View a day's revenue
- **WHEN** a user clicks a daily bar
- **THEN** a tooltip shows the workspace-local date and currency-formatted revenue for that day

### Requirement: Popular services
The report MUST rank service snapshot names by completed-appointment count for the selected month and show each service's count and revenue. It MUST show up to the four highest-ranked services and MUST NOT include non-completed appointments.

#### Scenario: Services have completed appointments
- **WHEN** the selected month includes completed appointments with service snapshot names
- **THEN** the report lists up to four services ordered by descending completed-appointment count with count and revenue for each

#### Scenario: No completed service activity
- **WHEN** no completed appointments with service snapshots exist in the authorized scope for the month
- **THEN** the report shows an empty state instead of fabricated service rankings

### Requirement: Owner professional filtering and breakdown
Owners MUST be able to view all professionals or filter the report to one active professional. When viewing all professionals, the report MUST include a per-professional breakdown of completed-appointment count and revenue. Selecting a professional MUST scope every report section to that professional and MUST omit the all-professional breakdown.

#### Scenario: Owner filters by one professional
- **WHEN** an owner selects an active professional
- **THEN** summary, daily revenue, and popular services include only that professional's completed appointments

#### Scenario: Owner views the whole workspace
- **WHEN** an owner selects all professionals
- **THEN** the report includes workspace-wide metrics and the per-professional breakdown

#### Scenario: Owner selects an unavailable professional
- **WHEN** an owner requests a professional who is not active in the workspace
- **THEN** the request does not reveal other data and the report falls back to the all-professional view with a safe filter state

### Requirement: Staff report isolation
Staff MUST only receive report data for their assigned active professional. Staff MUST NOT be able to broaden scope by changing URL parameters, and MUST NOT see the owner professional selector or per-professional breakdown. If staff do not have an assigned active professional, the report MUST show the existing professional-assignment notice and MUST NOT return report data.

#### Scenario: Staff attempts to request another professional
- **WHEN** staff modifies the report URL to include another professional ID or an all-professionals scope
- **THEN** the server still returns only the assigned professional's report data

#### Scenario: Staff has no active professional assignment
- **WHEN** staff opens Reports without an active assigned professional
- **THEN** the page shows the assignment notice and does not query or display workspace-wide report metrics

### Requirement: Localized responsive report interface
The report MUST remain usable on mobile and desktop, and all visible report labels, month/day names, values, and empty states MUST follow the existing request-locale and workspace-currency formatting conventions.

#### Scenario: View report on a narrow screen
- **WHEN** the report is rendered on a mobile viewport
- **THEN** its controls and report sections remain readable and operable without horizontal page overflow

#### Scenario: View report in a supported locale
- **WHEN** the request uses a supported locale and workspace currency
- **THEN** dates, labels, and monetary values use the existing localization and formatting utilities

### Requirement: Reports mobile navigation and workspace header
The mobile bottom navigation MUST expose Reports as a distinct destination and mark it active only while the Reports route is open. The Reports page MUST use the same workspace header as the Settings hub, including workspace name, studio subtitle, and notification state.

#### Scenario: Open Reports from mobile bottom navigation
- **WHEN** a user opens the workspace on a mobile viewport
- **THEN** Reports is available as its own bottom navigation destination and is marked current on `/workspace/reports`

#### Scenario: View the Reports workspace header
- **WHEN** an owner or staff member opens Reports in a workspace
- **THEN** the page shows the shared workspace header with the workspace name, studio subtitle, and applicable notifications
