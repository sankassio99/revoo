## Context

Workspace creation and onboarding currently live under the `(workspace)` route layout, which wraps pages in the regular `AppFrame`. The creation page collects a business name and currency, then the persisted onboarding flow starts at Business and asks for the name again. The existing onboarding component already owns progress, optional skips, data saves, and completion; existing forms and APIs provide the authoritative validation and persistence for business, catalog, invitations, and customers.

The supplied references show a separate, responsive setup experience: a dark outer canvas, a rounded warm-neutral panel, sparse branding, colorful progress chips, focused content, and a prominent bottom action. They also show the name collected on the creation screen as the completed Business item before Services begins.

## Goals / Non-Goals

**Goals:**
- Give workspace creation and onboarding a shared, standalone visual shell inspired by the references, while keeping normal workspace pages in `AppFrame`.
- Make creation's business name and currency the single Business step for newly created workspaces; show the saved name as completed and open onboarding at Services.
- Preserve the current setup step order, owner-only access, record validation and saving, optional skips, and completion destinations.
- Keep the setup responsive, localized, keyboard-accessible, and readable at accessible contrast.
- Preserve progress for owners already partway through the existing onboarding flow.

**Non-Goals:**
- Change catalog, invitation, or customer data models or APIs.
- Add storage for raw invitation tokens or send invitations directly through WhatsApp.
- Redesign regular workspace settings, catalog, customer, or team-management pages.
- Change workspace authorization or make normal workspace use depend on completing setup.

## Decisions

### Separate setup presentation from the normal application shell

Organize the authenticated route layouts so `/workspace/new` and `/workspace/onboarding` use a shared setup shell without the sidebar, topbar, or bottom navigation from `AppFrame`. Keep session protection in place and keep all ordinary workspace routes under the existing app shell.

**Alternative considered:** Hide `AppFrame` elements conditionally based on the current URL. Route-layout separation keeps setup-specific presentation explicit and avoids coupling the shared app shell to individual paths.

### Treat creation as Business completion for new workspaces

Initialize onboarding for newly created workspaces with Business in `completedSteps` and Services as `currentStep`. Display the saved business name in the completed progress item; do not require the owner to enter it again on the normal forward path. If the owner explicitly revisits Business through progress or back navigation, keep the existing settings form available for editing.

**Alternative considered:** Keep Business as a post-creation wizard screen. This repeats data already required to create the workspace and conflicts with the reference flow.

### Preserve already-started onboarding

Do not migrate existing onboarding documents. Owners whose saved `currentStep` is Business continue to see the existing Business form; only newly created workspaces start at Services. This avoids skipping unsaved work for owners who began setup before deployment.

**Alternative considered:** Rewrite every in-progress document to Services. That could bypass an existing owner's unfinished business save.

### Preserve domain rules while adding reference entry interactions

Keep existing validation, authorization, domain endpoints, and progress operations, while changing the step presentation to support multiple records per step. Service and professional cards use existing create and status-update operations; customer removal uses the existing archive operation; pending invite removal uses the existing revoke operation. Invitation summaries expose the assigned professional so they can be rendered after reload. Each step retains its own draft form after a successful save, shows saved records, offers an add-another action, and reflects the saved count in Continue. Service duration and common service-name chips follow the references. The professional step supports service selection and a “Sou eu” shortcut that fills the current user's display name when available.

The invitation step can create multiple invitations assigned to active professionals. For each invitation created during the current page session, keep its one-time link in parent client state and show it with copy and WhatsApp actions; the WhatsApp action opens a prefilled message and does not send it. Keep raw tokens only in client memory after creation. Existing pending invitation summaries can be shown after reload, but their links cannot be reconstructed because only token hashes are persisted.

**Alternative considered:** Keep one-record-at-a-time forms. That would not reproduce the supplied references. Persisting raw tokens to make old invitation links available later was rejected because it weakens the existing one-time secret handling.

### Use existing Revoo design tokens

Use the existing brand purple, warm canvas, leaf, and sun tokens for the new setup surfaces and progress states. Keep text, form labels, focus indicators, errors, and disabled states accessible; the low-contrast heading treatment in the images is not a target where it would impair readability.

**Alternative considered:** Add a separate setup palette. Existing tokens already match the reference colors and avoid introducing a second design system.

## Risks / Trade-offs

- **A sticky action can obscure form content on short screens** → Reserve bottom space, include safe-area insets, and verify scrolling at mobile heights.
- **Changing creation's initial step could mis-handle in-progress owners** → Initialize new records at Services only and continue honoring saved legacy Business states.
- **Moving route layouts could affect authentication or normal app navigation** → Keep session checks in the shared authenticated boundary and verify regular workspace routes remain wrapped by `AppFrame`.
- **Reference typography and pale headings may reduce readability** → Preserve accessible contrast and visible keyboard focus even when approximating the reference styling.
- **A service or professional shown in onboarding may already be used elsewhere** → Removal deactivates the record rather than deleting it; preserve existing domain data and use the established status update API.
- **An invitation link is no longer available after a reload** → Show and offer sharing immediately after creation; show persisted invitation status on re-entry without storing or regenerating the secret token.

## Migration Plan

1. Add the setup shell and route-layout boundary while leaving normal workspace shell behavior intact.
2. Change only the onboarding state initialized by new workspace creation so Business is complete and Services is current.
3. Keep existing in-progress state documents unchanged; their saved step continues to determine the rendered form.
4. Verify new creation, interruption/re-entry for both new and pre-existing in-progress states, and unaffected normal workspace navigation.

Rollback can restore the prior route layout and initialize new workspaces at Business. The persisted state schema remains unchanged, and existing records need no data migration.

## Open Questions

None.
