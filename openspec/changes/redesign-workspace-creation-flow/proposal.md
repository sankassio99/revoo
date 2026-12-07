## Why

The workspace creation page and the setup wizard currently feel like separate parts of the product: creation uses the regular application shell, and onboarding asks for the business name again after creation already collected it. The provided references suggest a focused, branded setup journey that uses the initial business details as the completed first step and moves directly into service setup.

## What Changes

- Replace the regular application chrome on workspace creation and onboarding with a responsive, standalone setup experience inspired by the references.
- Redesign workspace creation around the Revoo brand, business name, currency, and a clear primary action.
- Count workspace creation as completion of the Business step, show its saved value in progress, and start onboarding at Services instead of repeating the business-name form.
- Restyle the existing Services, Professionals, Team, Clients, and Done screens, including progress, back/skip controls, and fixed continuation actions.
- Add repeatable service, professional, invitation, and client entry cards with saved-record summaries, removal actions, and step counts matching the references.
- Add the reference invitation-sharing card with copy-link and WhatsApp actions while preserving the existing one-time invitation token lifecycle.
- Preserve existing domain validation, step order after Business, optional Team and Clients skips, and completion destinations.
- Keep the experience localized and preserve the existing owner-only onboarding and workspace access rules.

## Capabilities

### New Capabilities
- `workspace-creation-flow`: The integrated, responsive workspace creation and owner setup journey, including its initial Business step and subsequent onboarding.

### Modified Capabilities

## Impact

- Workspace creation UI and its post-creation routing.
- The onboarding UI shell, progress presentation, repeatable entry lists, invitation sharing, and initial persisted step.
- Workspace route layout composition so setup can use a standalone shell without changing the normal workspace experience.
- Catalog, invitation, and customer onboarding interfaces; reuse existing create, deactivate, revoke, and archive operations where available.
- Focused coverage for the initial route, saved Business progress, repeatable records, sharing actions, and onboarding re-entry.
- No dependency changes expected.
