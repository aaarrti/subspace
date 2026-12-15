# Subspace product specification

## Product

Subspace is a personal finance workspace. It currently provides subscription tracking and is being extended with a manually imported finance dashboard. Subscriptions remain one use case within the product; they are not the product boundary.

The first finance release covers one user's transaction data imported from the provided Revolut CSV format. Support this format only; do not build a configurable column mapper or provider integration. It does not connect to banks or other financial providers.

## Application architecture

Subspace is a single Next.js App Router application. TypeScript lives under `src/`. A standalone Node.js build serves the application and static assets from one Cloud Run container. `/subscriptions` contains the existing subscription dashboard, `/transactions` is a placeholder for the planned finance dashboard, and `/` redirects to `/subscriptions`. Server Components load authenticated data through server-only modules; Server Actions handle validated mutations. Client Components provide interactive filters, charts, forms, and dialogs. The UI does not use a separate REST API.

Authenticated feature navigation between Subscriptions and Transactions should live in a shared sidebar, following the dashboard sidebar patterns in [shadcn/ui Blocks](https://ui.shadcn.com/blocks). The sidebar should identify the current feature and provide links to `/subscriptions` and `/transactions`; it must remain usable on narrow screens. This sidebar is a planned UI change.

The shared account system authenticates users with a normalized username and password. Passwords are stored only as Argon2 hashes. A signed, HTTP-only, SameSite=Lax cookie represents the session. Protected reads and writes independently verify the session and scope data to its owner. Account deletion removes the user's subscriptions and, once finance data exists, must remove all of that user's finance data as well.

Use the existing application shell, theme, chart components, and dashboard styling as the visual baseline for the finance dashboard. Keep subscription and transaction data in separate collections and give each feature its own data and analytics logic.

## Subscription tracking

- Users can create, edit, delete, and exclude their own subscriptions from analysis.
- A subscription has a name, decimal price, start date, optional end date, billing cycle, optional category, and analysis-exclusion flag.
- Usernames are normalized to lowercase and use 3–32 characters, starting with an ASCII letter or digit and allowing letters, digits, underscores, periods, and hyphens. Passwords are 12–1024 characters. Duplicate usernames are rejected.
- Registration and sign-in set a signed, HTTP-only, SameSite=Lax session cookie with a seven-day default lifetime. Sign-out and successful account deletion clear the cookie.
- Validate real calendar dates and require an end date on or after the start date. Support weekly, monthly, quarterly, semiannual, and yearly billing.
- The dashboard shows the next payment, spent and due totals, upcoming payments, and a monthly usage series with category totals. Defaults are the current UTC date, 30-day spent and due windows, and a 12-month usage window. Windows accept day, week, month, and year units with values from 1 to 120.
- Preserve month-end clamping for recurring dates and calculate totals in integer cents. Excluded subscriptions remain visible in the list and do not contribute to analytics. List filters do not change analysis totals.

## Finance dashboard: first release

### Import and transaction management

- An authenticated user can upload a CSV file manually. There is no bank connection or scheduled import.
- Accept exactly these columns in this order: `Booking Date`, `Value Date`, `Partner Name`, `Partner Iban`, `Type`, `Payment Reference`, `Account Name`, `Amount (EUR)`, `Original Amount`, `Original Currency`, and `Exchange Rate`. The first line is the header. Parse normal CSV quoting, including quoted commas and escaped quotes; reject an unexpected or reordered header with a clear error.
- Treat dates as ISO `YYYY-MM-DD`. `Amount (EUR)` is the signed booked amount and is the amount used for EUR spending analysis; convert it to integer euro cents. Preserve `Value Date`, partner IBAN, transaction type, payment reference, account name, original amount, original currency, and exchange rate as imported source details. Empty source values remain null. Do not recalculate the EUR amount from original amount or exchange rate.
- Validate every row and give the user a review step before saving. Show row-level errors and allow invalid rows to be skipped or the import to be cancelled; never silently discard rows. Preserve valid rows when other rows are invalid.
- Uploads must be idempotent: uploading the same file again, including after a timeout or interrupted response, must not create duplicate transactions. Build a deterministic source key from a canonical representation of all 11 parsed source fields and an occurrence number among identical rows in that file. Enforce uniqueness per owner and source key in the database, and treat duplicate-key conflicts during concurrent or retried imports as already imported. This preserves multiple identical rows in one file while making a repeat upload stable. Identical rows have no bank transaction ID, so if separate exports make it impossible to distinguish a repeated transaction from a genuinely separate identical transaction, document that ambiguity in the import result rather than guessing.
- During CSV import, resolve each transaction's FX conversion and embed an immutable conversion snapshot in the transaction document. For this CSV, use the row's `Exchange Rate` when `Original Currency` is non-EUR; if it is missing, resolve a historical rate before saving. For EUR rows, use a rate of 1. The snapshot records source currency, target currency EUR, exact applied rate (EUR per one source-currency unit), rate observation date, and provider/source. Do not fetch or query rates when rendering transaction lists or dashboards; use the embedded snapshot and saved EUR amount.
- Store each transaction for its owning user with booking date, value date, partner name, partner IBAN, type, payment reference, account name, signed booked EUR amount, original amount, original currency, embedded FX snapshot, one tag, analysis-exclusion status, source key, and optional paired transaction reference. Keep money values in exact decimal/minor-unit forms; do not use binary floating-point arithmetic for money. `Booking Date` is the dashboard period date; retain `Value Date` for display/detail. The signed `Amount (EUR)` from this CSV remains authoritative for EUR analysis; do not recompute or overwrite it from the embedded snapshot.
- Store fetched FX observations in a separate `exchange_rates` collection. EUR is the fixed base currency; each record represents one quoted currency for one provider observation date and stores the currency code, exact rate, base currency, provider, and observation date. Use a deterministic `_id` such as `YYYY-MM-DD_CURRENCY` and enforce uniqueness for the date/currency pair.
- If import needs an FX rate not present in the CSV, fetch a missing historical rate from Frankfurter using its ECB provider route. Cache the returned observation date, not just the requested transaction date. For a non-business date, use the most recent prior available observation and retain its actual date. ECB provider rates are quoted as units of foreign currency per EUR; invert that rate to embed EUR per one source-currency unit. Resolve each distinct date/currency pair at most once per import, store the rate in the shared collection, and copy it into every applicable transaction snapshot. Round a calculated EUR amount once to integer euro cents. The current CSV's booked EUR amount remains authoritative even if a separate conversion would round differently.
- A daily scheduled trigger invokes an authenticated application endpoint to fetch the latest ECB-provider rates for an explicit, hardcoded currency list. The endpoint stores one rate per returned observation date and currency and is safe to retry. Initially fetch the non-EUR currencies represented by supported imports; update the list deliberately when support expands. Lazy historical fetch remains available if a needed date is not already cached.
- Transactions must support assigning or changing exactly one tag. Imported rows may begin untagged and appear in a review state until the user assigns a tag. Tags are user-managed labels; predefined categories and automatic tagging are out of scope.
- A user can exclude or re-include an individual transaction in analysis without deleting it.
- A user can pair transactions, such as a payment and its refund. A valid pair represents an offsetting payment and refund and contributes zero net spend; both transactions remain visible in the ledger. Pairing is explicit and reversible. The CSV sample and desired behavior will determine whether partial refunds need support; for the initial implementation, treat pairs as full offsets unless the sample requires otherwise.
- All finance reads, imports, edits, exclusions, and pairing operations are scoped to the signed-in user. Account deletion removes finance records with the account's other data.

### Analysis and visualization

- Provide a transaction list with date, description, amount, tag, exclusion state, and pair state.
- Provide a time-period control and a chart or equivalent visualization styled consistently with the existing subscription dashboard.
- Group spending by the transaction's single tag over the selected period. Excluded transactions and valid offsetting pairs do not count as spend. The chart and totals use the same inclusion rules.
- Make the selected period visible and keep the chart's amounts and period boundaries consistent with the transaction dates and currency.
- Analyze and display the signed `Amount (EUR)` values as EUR totals when present. Original currency fields are informational and must not be added to EUR totals or converted again. For future imports without a booked EUR amount, use the cached/provider historical conversion rules above and retain the rate provenance.

## Data and deployment

The Node.js MongoDB driver uses the database named in the direct `mongodb://` connection string supplied through `MONGODB_URI`. Local development uses MongoDB from the root Compose file. Cloud Run uses Firestore Enterprise in MongoDB-compatible mode and authenticates with its runtime service account through OIDC.

Keep the existing `users` and `subscriptions` document shapes. Accounts use the normalized username as the string `_id` and store `username`, `password_hash`, `createdAt`, and `updatedAt`. Keep account timestamps as BSON dates. Subscriptions use a 32-character hexadecimal UUID as the string `_id`, a normalized username in `owner_uid`, and the fields `name`, `price`, `startDate`, `endDate`, `billingCycle`, `category`, and `excludedFromAnalysis`. Keep prices as two-decimal strings and subscription dates as `YYYY-MM-DD` strings. Read missing end dates and categories as null and missing exclusion flags as false.

Finance transaction documents store the original source amount/currency separately from the booked or normalized EUR amount and embed the exact FX snapshot used at import. Exchange-rate records live in their own collection and are uniquely keyed by observation date and quoted currency against EUR. Keep rate values as exact decimal strings; do not use binary floating-point arithmetic for conversion. Dashboard reads use transaction documents only and never look up exchange rates.

New accounts and their subscriptions store an immutable `owner_key` alongside the username. Existing accounts and subscriptions without that key continue to work. Account deletion closes the account to new subscription writes before removing its data, and a later account with the same username receives a different key. New finance documents must follow the established owner-scoping rules and preserve compatibility with accounts created before finance support.

Supply `SESSION_SECRET` from a manually populated Secret Manager version and set `SESSION_COOKIE_SECURE=true` on Cloud Run. Use runtime environment variables for server settings. The scheduled rate-refresh endpoint must require authenticated Cloud Scheduler OIDC invocation and must not be publicly callable without its service authentication. See [the infrastructure guide](INFRASTRUCTURE.md) for deployment and local Pulumi state.
