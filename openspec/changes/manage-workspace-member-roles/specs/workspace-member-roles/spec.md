## ADDED Requirements

### Requirement: Owners can change active member roles
The system SHALL allow an active workspace owner to change another active workspace member's role between `staff` and `owner`. The system SHALL NOT allow a member to change their own role from owner to staff. Role changes SHALL apply only to active memberships; revoked memberships and pending invitations SHALL NOT be changed by this operation. Invitations SHALL continue to create staff memberships.

#### Scenario: Owner promotes an active staff member
- **WHEN** an active owner changes an active staff member's role to owner
- **THEN** the member is an owner for subsequent workspace authorization checks

#### Scenario: Owner demotes another active owner
- **WHEN** an active owner changes another active owner's role to staff and at least one active owner will remain
- **THEN** the member becomes staff and existing staff authorization rules apply

#### Scenario: Owner attempts self-demotion
- **WHEN** an owner attempts to change their own role to staff
- **THEN** the role change is rejected and their membership remains owner

#### Scenario: Role change targets a non-active membership
- **WHEN** an owner attempts to change the role of a revoked member or pending invitation
- **THEN** the role change is rejected and the membership or invitation remains unchanged

#### Scenario: Staff attempts to change a role
- **WHEN** a staff member submits a role-change request, including a direct API request
- **THEN** the request is rejected and no membership role changes

### Requirement: A workspace always retains an active owner
The system SHALL prevent a role change or membership revocation from leaving a workspace without at least one active owner. The system SHALL evaluate this invariant using current membership state as part of the server-side operation and SHALL preserve it when role changes or revocations occur concurrently.

#### Scenario: Last owner is demoted
- **WHEN** an owner attempts to demote the only active owner in a workspace
- **THEN** the request is rejected and the owner remains active with the owner role

#### Scenario: Last owner is revoked
- **WHEN** an owner attempts to revoke the only active owner in a workspace
- **THEN** the request is rejected and the owner membership remains active

#### Scenario: Concurrent operations would remove all owners
- **WHEN** concurrent role changes or revocations would otherwise leave no active owner
- **THEN** the system serializes or rejects the conflicting operation so at least one active owner remains

### Requirement: Role changes do not require professional assignment
The system SHALL allow an owner to demote another active owner to staff when that member has no active professional assigned. A role change SHALL NOT create or select a professional assignment. After demotion, staff authorization SHALL continue to enforce existing professional-assignment requirements for professional-scoped features.

#### Scenario: Owner without an assignment is demoted
- **WHEN** an owner demotes another active owner who has no professional assigned
- **THEN** the role changes to staff without assigning a professional
- **AND** professional-scoped staff operations continue to require an active assignment

### Requirement: Team settings expose role management to owners
The team settings experience SHALL provide active owners a way to promote or demote other active members and SHALL reflect the updated role after a successful change. The interface SHALL NOT be the sole enforcement of role authorization or the active-owner invariant.

#### Scenario: Owner changes a member role in team settings
- **WHEN** an owner successfully changes a member's role from team settings
- **THEN** the updated role is shown in the member list

#### Scenario: Owner cannot demote themselves in team settings
- **WHEN** an owner views their own membership in team settings
- **THEN** the interface does not offer a self-demotion action
