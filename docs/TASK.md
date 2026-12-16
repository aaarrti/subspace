# Subspace implementation task list

This plan adds the first finance dashboard while retaining subscription tracking as an existing feature. Complete tasks in order where later work depends on earlier decisions. Keep changes scoped to the product behavior described in [the specification](SPEC.md).

## 1. Rename the product and add feature entry points

- [x] Change the favicon to the header's Lucide `Sparkles` icon and matching primary-color tile.
- [x] Move subscription tracking to `/subscriptions`; make `/` redirect there and update account, sign-in, and brand links.
- [x] Add an authenticated `/transactions` placeholder.
- [ ] Move feature navigation into a shared responsive sidebar with active links for `/subscriptions` and `/transactions`, following the dashboard sidebar patterns in [shadcn/ui Blocks](https://ui.shadcn.com/blocks).
- [x] Rename the app package, local database, Pulumi project and resources, image names, Justfile recipes, metadata, and documentation to Subspace.

## 2. Implement the fixed CSV contract

- [ ] Support only the provided 11-column Revolut CSV header and column order; reject unsupported headers.
- [ ] Parse quoted CSV cells, ISO dates, signed `Amount (EUR)`, and optional original-currency details as specified.
- [ ] Implement a deterministic source fingerprint over all parsed source fields plus an occurrence number for identical rows, with owner-scoped database uniqueness so retries and concurrent uploads are idempotent.
- [ ] Report row-level validation errors and clarify that indistinguishable identical rows across different exports cannot always be identified as either duplicates or separate transactions.
- [ ] Use booking date and signed EUR amount for analysis; retain value date and original-currency fields as transaction details.

**Exit condition:** the fixed header, field mapping, validation, and deduplication behavior are implemented and reviewed against the supplied example.

## 3. Add finance data and secure server operations

- [ ] Define a transaction document shape for owner, date, description, integer-minor-unit amount, currency, one tag, exclusion, and optional pair reference.
- [ ] Add a separate `exchange_rates` collection with EUR as base and one deterministic record per observation date and quoted currency, enforced by `_id` or a unique compound index.
- [ ] Implement a cached historical-rate lookup using Frankfurter's ECB provider route; on a cache miss, fetch and persist the returned observation date and exact rate.
- [ ] During import, resolve each distinct date/currency pair once, then embed the applied rate, direction, observation date, and provider/source in every transaction that needs it. Prefer the CSV's own rate; use 1 for EUR rows and Frankfurter only when a required rate is absent.
- [ ] Keep the CSV's booked EUR amount authoritative. Store any derived EUR amount at import time and use saved amounts and embedded snapshots for all later dashboard reads; do not query the rates collection when rendering transactions.
- [ ] Implement owner-scoped transaction reads and validated create/update operations using the existing server and Server Action patterns.
- [ ] Extend account deletion to remove the user's finance records safely.
- [ ] Confirm and document indexes or database constraints needed by the transaction queries.

## 4. Refresh current exchange rates daily

- [ ] Add an authenticated endpoint that fetches latest rates from Frankfurter's ECB provider route for an explicit hardcoded list of supported non-EUR currencies.
- [ ] Make refresh safe to run repeatedly and store records under the rate's actual observation date and currency.
- [ ] Configure a daily Cloud Scheduler trigger with OIDC authentication to invoke the endpoint; keep the endpoint unavailable to unauthenticated callers.
- [ ] Document how to add a supported currency and verify its rate availability.

## 5. Implement CSV import and transaction review

- [ ] Parse only the specified 11-column format; validate every row and report actionable row-level errors.
- [ ] Preview parsed rows and let the user resolve required values, including assigning one tag, before saving.
- [ ] Enforce idempotency with the owner-scoped source-key uniqueness rule, including concurrent uploads and retries after a timeout.
- [ ] Preserve valid rows when other rows are invalid, with a clear summary of imported, skipped, and rejected rows.

## 6. Build the finance dashboard

- [ ] Use the shared sidebar to navigate to the finance route within the authenticated shell.
- [ ] Show the user's transactions and support assigning or changing exactly one tag per transaction.
- [ ] Add per-transaction analysis exclusion controls.
- [ ] Add explicit pair and unpair actions for a payment and its refund. Validate pair ownership and offset rules; preserve both rows in the ledger.
- [ ] Add a selectable time period and a chart/table grouped by tag. Excluded rows and offset pairs must be omitted consistently from spend totals.
- [ ] Match the current dashboard's visual language, responsive behavior, accessibility, and loading/error patterns.

## 7. Review and verification

- [ ] Review imports, transaction edits, exclusions, pairing, analytics, and account deletion for owner isolation.
- [ ] Verify CSV parsing against the supplied example, including malformed headers, quoted fields, repeated identical rows, and idempotent re-uploads.
- [ ] Verify historical rate cache hits and misses, weekend fallback dates, scheduled refresh retries, and EUR conversion rounding.
- [ ] Verify totals for tags and periods, excluded transactions, full payment/refund pairs, and EUR source amounts with original-currency metadata.
- [ ] Update README, product specification, and any affected operator documentation.
- [ ] Create GitHub Actions workflows to build and deploy new application versions from CI, and document the required repository configuration and release trigger.
- [ ] Run the repository's requested formatting and validation commands before delivery.

## Out of scope for this release

- Bank connections, automatic synchronization, scheduled imports, and provider credentials.
- Automatic transaction tagging, multi-tag transactions, budgets, forecasting, and exchange-rate conversion.
- Partial refund allocation unless the supplied CSV or user workflow requires it.

## Future improvements

- Integrate Enable Banking for personal use and periodically fetch newly available transactions from the user's linked accounts, preserving consent renewal, ownership, and import deduplication requirements.
