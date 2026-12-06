## ADDED Requirements

### Requirement: Workspace settings hub provides management destinations

The workspace settings entry point SHALL present five navigable options for Customers, Services, Professionals, Business, and Team. Customers SHALL link to `/workspace/customers`; Services and Professionals SHALL both link to `/workspace/settings/catalog`; Business SHALL link to `/workspace/settings/business`; and Team SHALL link to `/workspace/settings/team`. The displayed labels SHALL use the active application locale.

#### Scenario: User opens the settings hub
- **WHEN** a signed-in user opens `/workspace/settings` with an active workspace
- **THEN** the page presents the five management options with the specified destinations and localized labels

#### Scenario: User selects a management option
- **WHEN** a user activates any option in the hub
- **THEN** the user navigates to that option's specified destination

### Requirement: Settings hub follows the dashboard mobile shell

The settings hub SHALL use the dashboard's workspace identity header and page shell, SHALL NOT display the shared app topbar in addition to that header, and SHALL retain the existing responsive workspace navigation.

#### Scenario: User opens the hub on mobile
- **WHEN** a user views `/workspace/settings` on a mobile viewport
- **THEN** the dashboard-style workspace header and hub content are visible without a duplicate shared topbar, and the shared bottom navigation remains available

#### Scenario: User opens the hub on desktop
- **WHEN** a user views `/workspace/settings` on a desktop viewport
- **THEN** the hub remains usable within the workspace shell and the shared desktop navigation remains available

### Requirement: Business settings remain available at a dedicated route

The existing business settings form SHALL be available at `/workspace/settings/business` and SHALL preserve its current save behavior, workspace data, and role-based permissions.

#### Scenario: Workspace owner edits business settings
- **WHEN** an owner opens `/workspace/settings/business` and saves valid changes
- **THEN** the settings are saved through the existing behavior and the updated values are shown

#### Scenario: Non-owner views business settings
- **WHEN** a non-owner opens `/workspace/settings/business`
- **THEN** the current configuration remains viewable and editing controls remain disabled
