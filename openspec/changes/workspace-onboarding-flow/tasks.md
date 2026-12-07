## 1. Add workspace-scoped onboarding state

- [x] 1.1 Define the onboarding state shape and server-side service for reading, advancing, skipping optional steps, completing, and explicitly discarding progress with owner authorization.
- [x] 1.2 Initialize onboarding state in the workspace creation transaction and add integration coverage proving new workspaces get state while existing workspaces are unaffected.
- [x] 1.3 Add and test owner-authorized progress operations, including interrupted-flow reads, optional-step skips, permanent Skip setup, and rejection of staff mutations.

## 2. Extract reusable management forms

- [x] 2.1 Extract the business settings fields into a shared form section usable by both the existing settings route and onboarding without duplicating schema validation or save behavior.
- [x] 2.2 Extract service and professional forms from CatalogManager for independent onboarding screens while preserving the existing catalog page and API behavior.
- [x] 2.3 Extract the invitation creation and customer creation form sections for onboarding reuse while preserving their existing settings/customer pages and validations.

## 3. Build the onboarding experience

- [x] 3.1 Add the owner-only onboarding route and single-topic screens in the required Business, Services, Professionals, Team, Clients, Done order.
- [x] 3.2 Add the breadcrumb with tappable completed steps, saved-value summaries, and fixed bottom Continue control with required-field disablement and missing-requirement messaging.
- [x] 3.3 Add optional Team and Clients skip actions and an explicit Skip setup action that discards only onboarding state and returns to the workspace.
- [x] 3.4 Persist successful step transitions and restore an interrupted owner's saved step without adding a resume prompt after Skip setup.
- [x] 3.5 Add the Done screen with the public booking URL and Make the first booking link.

## 4. Integrate and verify the flow

- [x] 4.1 Route successful workspace creation into onboarding and preserve normal workspace access and existing-workspace behavior.
- [x] 4.2 Add focused tests for step order, readiness rules, owner-only access, step persistence, optional skips, permanent dismissal, and public booking-link output.
- [x] 4.3 Add the Go to dashboard completion action, assign invitations to active professionals, refresh onboarding catalog lists after saves, and default workspace creation to UTC.
- [ ] 4.4 Run the targeted test suite and verify onboarding and regular management pages remain functional.
