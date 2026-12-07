## 1. Server-side role and owner invariants

- [x] 1.1 Add a validated role-change operation for active workspace members that verifies the acting owner in the transaction, rejects self-demotion, and updates only the target role and timestamp.
- [x] 1.2 Serialize role changes and membership revocations with a workspace-scoped guard; reject demotion or revocation of the last active owner.
- [x] 1.3 Extend the members API with the role-change operation and explicit validation, authorization, stale-membership, and last-owner error responses while preserving professional-assignment behavior.

## 2. Team role management

- [x] 2.1 Add owner-facing controls for changing another active member between owner and staff; omit role-changing controls for the current user's own membership and revoked members.
- [x] 2.2 Show successful role changes in the refreshed member list and surface server errors using the existing team-management feedback pattern.
- [x] 2.3 Add and localize the role-management labels and relevant errors in supported workspace languages.

## 3. Verification

- [x] 3.1 Add focused integration tests for promotion, demotion, authorization, self-demotion rejection, inactive targets, and demotion without professional assignment.
- [x] 3.2 Add tests proving the last active owner cannot be demoted or revoked and concurrent owner-affecting operations preserve at least one active owner.
- [ ] 3.3 Verify invitations still create staff memberships and run the focused workspace member tests and applicable checks.
