## 1. Monthly report aggregation

- [x] 1.1 Add a server-only report service that authorizes workspace access and derives month boundaries in the workspace time zone.
- [x] 1.2 Aggregate completed visits, charged/fallback revenue, distinct active customers, daily revenue, service totals, and professional totals from appointment records.
- [x] 1.3 Enforce staff professional scope on the server and validate owner-selected professionals against active workspace professionals.
- [x] 1.4 Add focused service tests for month boundaries, metric calculations, empty months, and staff/owner scope; add Firestore indexes only if required by the implemented queries.

## 2. Reports page

- [x] 2.1 Replace the placeholder route with a localized, responsive monthly report using existing workspace authorization and UI patterns.
- [x] 2.2 Implement month navigation that preserves URL state, defaults invalid/future months safely, and prevents navigation beyond the current month.
- [x] 2.3 Add the owner-only professional filter and per-professional breakdown; ensure staff receive and see only their assigned professional's results.
- [x] 2.4 Render summary cards, daily revenue chart with accessible values, top four services, and appropriate empty states.
- [x] 2.5 Add or update localized report labels and use existing locale/currency formatting utilities.
- [x] 2.6 Add Reports as a separate mobile bottom-navigation destination and reuse the Settings workspace header on the Reports page.
- [x] 2.7 Show the selected day and formatted revenue in an accessible tooltip when a daily chart bar is clicked.

## 3. Verification

- [ ] 3.1 Run focused tests for report aggregation and reports-page behavior, including attempts by staff to broaden report scope.
- [x] 3.2 Run the relevant lint and type-check/build commands and resolve issues introduced by the reports implementation.
