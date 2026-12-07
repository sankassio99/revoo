## ADDED Requirements

### Requirement: Workspace creation and onboarding use a dedicated setup presentation
The system SHALL present `/workspace/new` and `/workspace/onboarding` in a responsive, localized setup experience distinct from the regular workspace application shell. The setup experience SHALL use the existing Revoo design tokens, provide visible keyboard focus and readable contrast, and SHALL NOT remove or replace the normal application shell on other workspace routes.

#### Scenario: Owner opens workspace creation
- **WHEN** an authenticated user opens the workspace creation page
- **THEN** the page presents the dedicated setup shell without the regular workspace sidebar, topbar, or bottom navigation

#### Scenario: Owner opens onboarding on a mobile viewport
- **WHEN** an owner opens workspace onboarding on a narrow viewport
- **THEN** the setup content and primary actions remain usable without horizontal page overflow
- **AND** the bottom action does not obscure the final form controls

#### Scenario: User opens a regular workspace page
- **WHEN** a user opens a normal workspace route
- **THEN** the existing workspace application shell remains available

### Requirement: Workspace creation is the Business step for new workspaces
The system SHALL collect the workspace name and currency during workspace creation. After successful creation, it SHALL mark Business complete, retain the saved business name in setup progress, and route the owner directly to Services without asking for the business name again.

#### Scenario: Owner creates a new workspace
- **WHEN** an owner submits a valid business name and currency
- **THEN** the workspace is created using the existing creation behavior
- **AND** onboarding records Business as completed and Services as the current step
- **AND** the setup progress displays the saved business name as the completed Business item

#### Scenario: Owner needs to edit the business name after creation
- **WHEN** an owner wants to change the business name after creating the workspace
- **THEN** the owner can explicitly revisit the completed Business item or edit it through workspace settings
- **AND** the normal forward path does not require the business name to be entered again

### Requirement: Existing in-progress onboarding is preserved
The system SHALL continue from the saved step for workspaces with onboarding state created before this change. It SHALL NOT rewrite existing progress as part of deployment.

#### Scenario: Owner returns to a pre-existing Business step
- **WHEN** an owner returns to onboarding with an existing saved state whose current step is Business
- **THEN** the existing Business form is shown and can be saved before advancing

#### Scenario: Owner returns to a later saved step
- **WHEN** an owner returns to onboarding with an existing saved state whose current step is Services, Professionals, Team, or Clients
- **THEN** onboarding opens at that saved step with previously saved workspace data

### Requirement: Setup retains the existing onboarding sequence and business rules
The system SHALL retain the existing order of Services, Professionals, Team, Clients, and Done after Business. It SHALL require a business name, at least one active service, and at least one active professional before advancing past the required setup steps. Team and Clients SHALL remain individually skippable, and explicit setup dismissal SHALL remain available. Each setup step SHALL support its own saved-record count and SHALL keep the fixed Continue action usable without obscuring step content.

#### Scenario: Owner completes required setup
- **WHEN** the workspace has a business name, at least one active service, and at least one active professional
- **THEN** the owner can advance through Services and Professionals to Team and Clients

#### Scenario: Required setup data is missing
- **WHEN** the current required step has not been completed
- **THEN** the Continue action remains disabled and the missing requirement is explained

#### Scenario: Owner skips an optional step
- **WHEN** the owner chooses to skip Team or Clients
- **THEN** that step is marked skipped and setup advances to the next step

#### Scenario: Owner dismisses setup
- **WHEN** the owner chooses the explicit setup dismissal action
- **THEN** onboarding state is discarded without deleting saved workspace data
- **AND** the owner returns to the normal workspace experience without a resume prompt

### Requirement: Services can be added and managed repeatedly during setup
The Services step SHALL let the owner create multiple services without leaving the step. It SHALL offer the reference service-name shortcuts, duration choices, and price input; show saved services as summary cards; allow another service to be added; and allow a saved service to be removed from setup by deactivating it through the existing catalog operation. Continue SHALL reflect the active service count and remain enabled only when at least one active service exists.

#### Scenario: Owner adds multiple services
- **WHEN** the owner saves a valid service and then adds another service
- **THEN** each service appears as a separate summary card without leaving Services
- **AND** the Continue label reflects the number of active services

#### Scenario: Owner removes a service from setup
- **WHEN** the owner removes a saved service card
- **THEN** the service is deactivated through the existing catalog update behavior
- **AND** it no longer contributes to the active service count

#### Scenario: Owner has not added an active service
- **WHEN** the Services step has no active service
- **THEN** Continue is disabled and the required service message is shown

### Requirement: Professionals can be added and managed repeatedly during setup
The Professionals step SHALL let the owner create multiple professionals, associate each with one or more active services, and add another without leaving the step. When the current user's display name is available, a “Sou eu” shortcut SHALL fill that name into the professional form. Saved professionals SHALL appear as summary cards with their services, and SHALL be removable from setup by deactivating them through the existing catalog operation. Continue SHALL reflect the active professional count and SHALL require at least one active professional.

#### Scenario: Owner adds multiple professionals
- **WHEN** the owner saves valid professionals with selected active services
- **THEN** each appears as a separate summary card with its associated services
- **AND** the Continue label reflects the active professional count

#### Scenario: Owner selects the current-user shortcut
- **WHEN** the owner's display name is available and the owner selects “Sou eu”
- **THEN** the professional name field is populated with that display name

#### Scenario: Owner removes a professional from setup
- **WHEN** the owner removes a saved professional card
- **THEN** the professional is deactivated through the existing catalog update behavior
- **AND** it no longer contributes to the active professional count

### Requirement: Team invitations support multiple invites and share actions
The Team step SHALL let the owner create multiple invitations, each assigned to an active workspace professional. After creating an invitation, the system SHALL show its pending summary and one-time link with copy-link and WhatsApp actions. The WhatsApp action SHALL open a prefilled message and SHALL NOT send it automatically. Pending invitations SHALL be revocable through the existing invitation operation. Raw invitation tokens SHALL NOT be persisted or recoverable after the creation response.

#### Scenario: Owner creates and shares an invitation
- **WHEN** the owner creates an invitation assigned to an active professional
- **THEN** a pending invitation card and its one-time link are shown
- **AND** Copy link copies the URL
- **AND** WhatsApp opens a prefilled compose link containing the invitation URL without sending a message

#### Scenario: Owner creates multiple invitations
- **WHEN** the owner creates one invitation and then invites another person
- **THEN** each invitation appears as its own summary card with its assigned professional and status
- **AND** Continue reflects the number of created invitations

#### Scenario: Owner revokes a pending invitation
- **WHEN** the owner removes a pending invitation card
- **THEN** the invitation is revoked through the existing invitation operation
- **AND** it no longer contributes to the pending invitation count

#### Scenario: Owner returns after an invitation was created
- **WHEN** the owner reopens the Team step after an invitation was created in an earlier page session
- **THEN** its persisted status and assignment are shown
- **AND** the raw one-time link is not exposed or regenerated

### Requirement: Clients can be added and managed repeatedly during setup
The Clients step SHALL let the owner add multiple customers using the existing name and phone inputs, show saved customers as summary cards, and allow another customer to be added without leaving the step. Removing a saved customer SHALL use the existing archive behavior. Continue SHALL reflect the number of unarchived customers; the step SHALL remain optional and skippable.

#### Scenario: Owner adds multiple clients
- **WHEN** the owner saves a customer and then adds another
- **THEN** each customer appears as a separate summary card without leaving Clients
- **AND** Continue reflects the number of saved, unarchived customers

#### Scenario: Owner removes a client from setup
- **WHEN** the owner removes a saved customer card
- **THEN** the customer is archived through the existing customer operation
- **AND** it no longer contributes to the client count

#### Scenario: Owner has no clients to add
- **WHEN** the owner has not added a customer
- **THEN** the owner can skip Clients or continue setup through the existing optional-step behavior

### Requirement: Setup reuses existing data operations and authorization
The redesigned setup SHALL preserve existing server-side validation and authorization for workspace settings, services, professionals, team invitations, and customers. Repeatable cards SHALL use the existing create, catalog status-update, invitation revoke, and customer archive operations rather than duplicating domain persistence rules.

#### Scenario: Owner saves an onboarding record
- **WHEN** an owner saves workspace, service, professional, invitation, or customer data from onboarding
- **THEN** the existing endpoint and validation behavior are used
- **AND** the saved record and any applicable progress update are reflected in onboarding

#### Scenario: Non-owner requests onboarding
- **WHEN** a non-owner requests the onboarding route or attempts to mutate onboarding progress
- **THEN** access is denied and onboarding state is not exposed or changed

### Requirement: Completion retains booking and dashboard destinations
The Done screen SHALL retain the public booking URL, a Make the first booking action, and a Go to dashboard action.

#### Scenario: Owner completes setup
- **WHEN** an owner reaches Done
- **THEN** the screen displays the public booking URL
- **AND** Make the first booking opens that public booking page
- **AND** Go to dashboard opens the workspace dashboard
