## Why

Workspace access currently distinguishes owners from staff, but the role is fixed when a member accepts an invitation. Owners cannot delegate administrative responsibility to an existing member or adjust it later, and the team UI does not provide a safe way to change roles.

## What Changes

- Allow owners to promote active staff members to owner and demote other active owners to staff from team management.
- Keep invitations staff-only; role changes apply to active workspace members.
- Prevent self-demotion and prevent demoting or revoking the last active owner.
- Allow demotion when no professional is assigned; existing staff access limitations remain until an active professional is assigned.
- Enforce role changes and owner-count invariants server-side, not only through UI visibility.

## Capabilities

### New Capabilities
- `workspace-member-roles`: Manage roles for active workspace members while preserving at least one active owner.

### Modified Capabilities

## Impact

- Workspace team settings UI and member API.
- Workspace membership authorization and persistence in Firestore.
- Invitation service member-management logic and focused integration tests.
