## Context

Workspace memberships already use the `owner` and `staff` roles. Owners can manage workspace settings and team access, while staff access to professional-scoped features depends on an active professional assignment. Invitations intentionally create staff memberships. Team settings list active and revoked members, but only expose professional assignment and staff revocation; role changes are not currently supported.

The change applies only to existing active members. It must preserve at least one active owner even when separate owners attempt role changes or revocations concurrently. Self-demotion is disallowed. Demotion does not require or create a professional assignment; the existing staff authorization behavior remains in effect.

## Goals / Non-Goals

**Goals:**
- Let an owner promote an active staff member to owner or demote another active owner to staff.
- Make role changes owner-authorized and enforce owner-count invariants on the server.
- Prevent self-demotion and demotion or revocation of the last active owner.
- Keep invitations staff-only and retain current professional assignments without making assignment a precondition for demotion.

**Non-Goals:**
- Add roles or granular permissions beyond owner and staff.
- Change invitation role selection or acceptance behavior.
- Automatically assign a professional when an owner is demoted.
- Change staff access restrictions for features that require a professional assignment.

## Decisions

### Change roles on active memberships only

Expose role management from the existing team-members list. Accept only `owner` or `staff` as the target role, and reject missing, revoked, or unsupported memberships. Invitations continue to store and create `staff` memberships.

**Alternative considered:** Add a role selector to invitation creation. This expands the change to pending invitation policy and risks granting owner access before the intended member has joined; it is outside the agreed scope.

### Validate authorization and role invariants in the membership service

The server-side operation must verify that the acting user is still an active owner and that the target is an active member. It must reject self-demotion. When a role change or revocation would remove an owner, it must verify that another active owner remains. UI restrictions are for usability only and are not an authorization boundary.

**Alternative considered:** Rely on hiding role controls for the current user or last owner in the UI. Direct API requests could bypass those controls.

### Serialize owner-affecting membership operations

Perform role changes and membership revocations in Firestore transactions. Use a workspace-scoped membership-role guard document as a shared transaction read/write point for operations that can change the active owner set. Initialize the guard on first use, then update its revision in each transaction. Count active owner memberships and update the target membership in that same transaction. This serializes concurrent promotions, demotions, and revocations so two owners cannot both pass a stale “another owner remains” check.

**Alternative considered:** Count owners in a transaction without a shared guard. Concurrent operations on different membership documents could both observe another owner and leave the workspace without one.

### Keep professional assignment independent from role changes

Changing the role updates only the membership role and update timestamp. Do not invent or select a professional assignment. A demoted member keeps any existing assignment; if they have none, existing staff authorization continues to require an active assignment for professional-scoped features.

**Alternative considered:** Require an active professional before demotion. This would block the requested role change for valid members and unnecessarily couple role administration to staff scheduling configuration.

## Risks / Trade-offs

- **A membership guard document can become a contention point** → Only role changes and membership revocations need to serialize around owner-count invariants; ordinary reads and invitation acceptance remain unchanged.
- **Demoted owners without an assignment may lose access to professional-scoped actions** → Keep the existing staff error and assignment flow explicit; the role change itself remains valid.
- **Concurrent role changes and revocations can invalidate a previously displayed member list** → Recheck current actor and target membership state inside the transaction and return a clear conflict/error for stale requests.

## Migration Plan

No role-data migration is needed because existing memberships already store `owner` or `staff`. Create the guard document lazily on the first role change or membership revocation. Deploy the server-side invariants before exposing role controls; rollback can remove the controls and role-change operation without changing existing membership records. The guard document is inert if the feature is rolled back.

## Open Questions

None. Scope and edge-case behavior were confirmed during exploration.
