## ADDED Requirements

### Requirement: Newly created workspaces start owner onboarding
The system SHALL initialize onboarding only when creating a new workspace and SHALL start the owner at the Business step after workspace creation. Existing workspaces without onboarding state SHALL continue using their current workspace routes. Staff members SHALL NOT see or manage onboarding.

#### Scenario: Owner creates a workspace
- **WHEN** an owner creates a new workspace successfully
- **THEN** the workspace has an in-progress onboarding state and the owner is routed to its Business step

#### Scenario: Existing workspace is opened
- **WHEN** a user opens a workspace that was not created with onboarding state
- **THEN** the user follows the existing workspace flow without being enrolled in onboarding

#### Scenario: Staff member opens onboarding
- **WHEN** a staff member requests the onboarding route or its progress operations
- **THEN** the system denies access to onboarding and does not expose onboarding state

### Requirement: Onboarding presents ordered, focused steps
The system SHALL present the steps in this order: Business, Services, Professionals, Team, Clients, and Done. Each setup screen SHALL focus on one topic, show a breadcrumb, and show the saved value for completed steps as a control that returns to that step. A fixed bottom Continue control SHALL advance only when the current step is valid; if a required value is missing, Continue SHALL be disabled and the missing requirement SHALL be explained.

#### Scenario: Owner navigates completed and current steps
- **WHEN** the owner has completed one or more steps and opens a later step
- **THEN** completed steps show their saved values in the breadcrumb and are tappable to return to the corresponding step

#### Scenario: Required setup data is missing
- **WHEN** the current step is missing a required value
- **THEN** Continue is disabled and the screen identifies what is required

#### Scenario: Owner completes the required setup steps
- **WHEN** the workspace has a business name, at least one active service, and at least one active professional
- **THEN** the owner can advance through the required steps to Team and Clients

### Requirement: Onboarding reuses existing forms and validation
The system SHALL reuse the existing workspace settings, catalog, invitation, and customer save behavior and validation in onboarding. Onboarding SHALL NOT introduce duplicate business rules or bypass the existing server-side validation and authorization for those records.

#### Scenario: Owner saves business details in onboarding
- **WHEN** the owner saves the Business step
- **THEN** workspace settings are saved through the existing settings behavior and validation

#### Scenario: Owner adds a service or professional in onboarding
- **WHEN** the owner saves a service or professional
- **THEN** the catalog uses the existing save behavior and validation, including the requirement that a professional has at least one workspace service
- **AND** the newly saved record appears in the onboarding list without leaving the step

#### Scenario: Owner uses optional management steps
- **WHEN** the owner adds a team invitation or customer from onboarding
- **THEN** the invitation or customer is saved through the existing management behavior and validation

### Requirement: Team invitations are assigned to active professionals
The system SHALL let the owner assign a team invitation to an active professional in the workspace. When the invitation is accepted, the new member SHALL inherit that professional assignment.

#### Scenario: Owner creates an invitation
- **WHEN** the owner creates an invitation from onboarding or team settings
- **THEN** the invitation records the selected active workspace professional

#### Scenario: Invitee accepts an assigned invitation
- **WHEN** an invitee accepts an invitation with a professional assignment
- **THEN** the new workspace membership contains that professional assignment

### Requirement: Onboarding progress is durable and owner-scoped
The system SHALL save onboarding progress for each step in workspace-scoped storage. An interrupted in-progress flow SHALL reopen at its saved step on the owner's next visit. Workspace use SHALL remain available without requiring onboarding completion.

#### Scenario: Owner returns after an interruption
- **WHEN** the owner leaves an in-progress flow without choosing Skip setup and later visits again
- **THEN** onboarding opens at the saved step with previously saved workspace data

#### Scenario: Non-owner attempts to change progress
- **WHEN** a non-owner submits an onboarding progress mutation
- **THEN** the mutation is rejected and the persisted progress is unchanged

### Requirement: Optional steps may be skipped and onboarding may be dismissed
The Team and Clients steps SHALL be individually skippable. The owner SHALL also have an explicit Skip setup action that permanently discards onboarding state without deleting the workspace or any business, service, professional, team, or customer data already saved. After Skip setup, the system SHALL NOT offer a resume action or automatically re-enroll that workspace.

#### Scenario: Owner skips Team or Clients
- **WHEN** the owner chooses to skip Team or Clients
- **THEN** the step is marked skipped and the flow advances to the next step

#### Scenario: Owner explicitly skips onboarding
- **WHEN** the owner chooses Skip setup
- **THEN** onboarding state is removed, the owner returns to the workspace, and all workspace data already saved remains available

#### Scenario: Owner opens a skipped workspace later
- **WHEN** the owner opens a workspace after explicitly skipping onboarding
- **THEN** the normal workspace experience appears without an onboarding or resume prompt

### Requirement: Completion presents the public booking link
The Done screen SHALL present the workspace's public booking URL and a Make the first booking action that opens that URL. It SHALL also provide a Go to dashboard action that opens the workspace dashboard.

#### Scenario: Owner completes onboarding
- **WHEN** the owner reaches Done after satisfying the required setup
- **THEN** the screen displays the public booking link and Make the first booking opens the workspace's public booking page
- **AND** choosing Go to dashboard opens the workspace dashboard

### Requirement: Workspace creation defaults to UTC
The workspace creation form SHALL NOT ask for a time zone. When the time zone is omitted from a valid workspace creation request, the system SHALL save UTC.

#### Scenario: Owner creates a workspace without choosing a time zone
- **WHEN** the owner creates a workspace with a valid name and currency
- **THEN** the workspace is created with the UTC time zone
