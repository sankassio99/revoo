## 1. Create a standalone setup shell

- [x] 1.1 Restructure authenticated route layouts so workspace creation and onboarding share a setup shell without the regular `AppFrame`, while normal workspace routes remain unchanged.
- [ ] 1.2 Add the responsive setup shell with Revoo branding, localized exit action, accessible focus and contrast, and mobile safe-area handling.

## 2. Redesign workspace creation

- [x] 2.1 Restyle the workspace creation screen to match the reference hierarchy, including the introductory hero, business-name and currency fields, and primary action.
- [x] 2.2 Preserve current workspace creation submission, error feedback, validation, and locale behavior.

## 3. Restyle onboarding

- [ ] 3.1 Restyle onboarding navigation, progress chips, headings, and step content to use the setup shell and reference visual language.
- [ ] 3.2 Implement repeatable service entry with service-name shortcuts, duration choices, saved service cards, active/deactivate controls, add-another action, and service count.
- [ ] 3.3 Implement repeatable professional entry with the current-user name shortcut, service selection, saved professional cards, active/deactivate controls, add-another action, and professional count.
- [ ] 3.4 Implement repeatable team invitations assigned to active professionals, saved invitation summaries with assignment/status, pending-invitation revoke controls, and per-invitation one-time-link copy and WhatsApp share actions.
- [ ] 3.5 Implement repeatable client entry with saved client cards, archive controls, add-another action, and client count.
- [ ] 3.6 Keep the fixed Continue action, back navigation, optional skips, explicit dismissal, and accessible error and disabled states usable at mobile and desktop sizes.

## 4. Start new workspaces at Services

- [ ] 4.1 Initialize newly created workspace onboarding with Business completed and Services current, displaying the saved business name in progress.
- [ ] 4.2 Preserve existing in-progress onboarding states, including owners whose saved current step is Business.
- [ ] 4.3 Add focused coverage for new-workspace progress initialization and re-entry at both new and pre-existing saved steps.

## 5. Verify the setup redesign

- [ ] 5.1 Add focused coverage for repeatable entries, service shortcuts/durations, the current-user professional shortcut, count/readiness behavior, service/professional deactivation, client archival, and invitation revocation.
- [ ] 5.2 Add focused coverage for one-time invitation links during the current page session, clipboard copy feedback, WhatsApp compose URL generation, and token unavailability after reload.
- [ ] 5.3 Verify onboarding remains owner-only and workspace access, optional skips, dismissal, and completion destinations retain existing behavior.
- [ ] 5.4 Verify the responsive setup experience and normal workspace routes with targeted tests and type/lint checks.
