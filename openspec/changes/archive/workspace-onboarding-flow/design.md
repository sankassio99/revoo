## Context

Workspace creation currently creates the tenant, owner membership, user membership, and general settings in one transaction, then routes to `/workspace`. Business settings are edited through `WorkspaceSettingsForm`; services and professionals are managed by `CatalogManager`; team access uses `InvitationManager`; and customer creation uses `CustomerForm`. These forms already call owner-checked APIs and server-side validation.

The onboarding experience must reuse those behaviors while presenting one setup topic at a time. It applies only to newly created workspaces, must not prevent ordinary workspace use, and must distinguish an interrupted flow from an explicit permanent skip.

## Goals / Non-Goals

**Goals:**
- Start onboarding after workspace creation and preserve its current step between visits until completion or explicit skip.
- Keep workspace data and existing form validation authoritative; onboarding changes presentation and sequencing, not business rules.
- Restrict the flow and onboarding-state mutations to the workspace owner.
- Leave existing workspaces and their normal routes unchanged.

**Non-Goals:**
- Require owners to complete onboarding before using the workspace.
- Delete workspace or business data when onboarding is skipped.
- Add new catalog, customer, team, or booking APIs that duplicate existing operations.
- Redesign the normal settings and management pages.

## Decisions

### Persist onboarding state per new workspace

Create a small onboarding-state document under the tenant settings during the existing workspace-creation transaction. Store the flow status, current step, and which optional steps were skipped. The creation transaction is the only initializer, so older workspaces without this state are not enrolled. Progress mutations must require workspace-owner authorization.

**Alternative considered:** Infer onboarding eligibility from missing services or professionals. This would incorrectly enroll existing workspaces and could restart setup after an owner intentionally skipped a step.

### Keep domain data in existing stores and use existing APIs

Business, service, professional, invitation, and customer data continue to be saved by their existing forms and APIs. Advance the onboarding checkpoint only after a step's save succeeds; mark Team and Clients skipped when the owner chooses their skip action. Required readiness is based on a non-empty business name and at least one active service and professional. Professional creation continues to require an associated service under the existing catalog schema.

**Alternative considered:** Copy form rules into onboarding-specific validation or store temporary duplicate records. This risks inconsistent validation and divergent data.

### Assign invitations to active professionals

The invitation form offers active workspace professionals and submits the selected professional ID with the invitation. The invitation stores that assignment, and accepting it writes the professional ID to the new member record. Existing invitations without an assignment remain acceptable for compatibility.

**Alternative considered:** Assign a member only after acceptance from the team settings page. This leaves newly accepted staff unassigned and requires a separate owner action.

### Refresh catalog data after onboarding saves

After a service or professional mutation succeeds, onboarding reloads the authorized catalog endpoint and updates its client-side lists. The normal catalog page continues to refresh through its existing route refresh behavior.

### Extract shared form sections, not onboarding copies

Factor the existing business, service, professional, invitation, and customer form content into reusable components. Regular settings pages continue to compose these components in their current full-management layouts; onboarding composes only the relevant section in a simplified single-topic screen. Preserve the existing endpoints, schema validation, and error reporting.

**Alternative considered:** Render whole management pages inside the wizard. This would expose unrelated management lists and controls and would not provide the requested focused step experience.

### Route based on persisted onboarding lifecycle

After workspace creation, route the owner into onboarding. An interrupted, in-progress flow reopens at its saved step on the owner's next visit without a separate resume CTA. On explicit Skip setup, remove the onboarding-state document and return the owner to the workspace; already-saved workspace data remains. Completed onboarding is not re-entered.

Only owners may enter or mutate the onboarding flow. Staff and existing workspaces follow their current routes. Workspace access is not conditioned on completing the flow; an owner may continue into the workspace, while the in-progress state remains available for automatic continuation after interruption.

**Alternative considered:** Treat any navigation away as a skip. This can discard setup after an accidental navigation or refresh, contrary to the explicit Skip setup choice.

The Done screen keeps the public booking link and Make the first booking action, and also offers an explicit Go to dashboard action to finish onboarding and open the dashboard.

### Use the existing booking route for completion

Build the public URL from the current origin and `/book/<tenantId>`, matching the application's existing link-generation pattern. The final screen presents the URL and links Make the first booking directly to it.

**Alternative considered:** Add a separate booking-link or slug system. The current public booking page already uses the tenant ID and requires no new routing model.

### Default new workspaces to UTC

Remove the time-zone prompt from workspace creation and default the API input to UTC. Owners may change the time zone later in workspace settings.

## Risks / Trade-offs

- **A save may succeed while checkpoint persistence fails** → Keep domain writes authoritative, surface checkpoint errors, and derive required readiness from saved domain data so a retry does not lose completed work.
- **Owners can change catalog data after onboarding** → Use current active records to determine readiness while the flow is open; do not make onboarding a permanent booking-availability guarantee.
- **Automatic continuation must not become a workspace-wide gate** → Keep the onboarding route and active-session navigation behavior separate from ordinary authorization and workspace pages.
- **Public booking may still be unavailable if later settings make the workspace invalid** → Link to the existing public route and preserve its existing validation and not-found behavior.

## Migration Plan

1. Add onboarding state only in the workspace-creation transaction; no backfill is required.
2. Deploy the owner-checked state operations and onboarding route alongside the reusable form components.
3. Route newly created workspaces into onboarding and verify existing workspaces without state remain on their current pages.
4. Verify interruption re-entry, explicit skip, completion, and booking-link navigation.

Rollback can remove the onboarding route and stop creating onboarding state. Existing workspace data remains valid; state documents can be ignored without a data migration.

## Open Questions

None.
