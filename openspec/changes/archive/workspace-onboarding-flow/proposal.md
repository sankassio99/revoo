## Why

New workspace owners currently arrive in the full workspace without a guided path to configure the minimum information needed for bookings. A focused setup flow can help owners add the essentials while reusing the existing settings behavior and keeping existing workspaces unchanged.

## What Changes

- Start an owner-only onboarding flow after a workspace is created, with Business, Services, Professionals, Team, Clients, and Done steps in that order.
- Present one setup topic per screen with a breadcrumb; completed steps show their saved value and can be reopened.
- Require a business name, at least one service, and at least one professional. Team and Clients can be skipped. Disable Continue when a requirement is missing and explain what is needed.
- Reuse existing settings and management form logic and validation through shared components, rendered in a simplified onboarding mode.
- Save domain data and onboarding progress as steps are completed. If the owner is interrupted, reopen onboarding at the saved step on their next visit.
- Allow workspace use during onboarding. An explicit Skip setup action permanently dismisses onboarding while keeping the workspace and any data already saved; do not offer a resume action after skipping.
- Show the public booking link on Done with a Make the first booking action and a Go to dashboard action.
- Assign new team invitations to an active workspace professional and carry that assignment onto the member when accepted.
- Remove the time zone question from workspace creation and default new workspaces to UTC.
- Refresh service and professional lists immediately after successful creation in onboarding.
- Use the existing design-system components in `src/components/ui`. Existing workspaces are unaffected.

## Capabilities

### New Capabilities
- `workspace-onboarding`: Owner-only setup flow for newly created workspaces, including requirements, persistence, dismissal, and booking-link completion.

### Modified Capabilities

## Impact

- Workspace creation and active-workspace routing.
- Workspace settings, catalog, team, and customer forms and their existing APIs and validation.
- Workspace-scoped persistence and owner authorization for onboarding progress.
- A new onboarding route using the existing `src/components/ui` design system.
- No dependency changes expected.
