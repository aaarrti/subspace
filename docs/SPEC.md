# Subscription Tracker

## Architecture

Subscription Tracker is a single Next.js App Router application. TypeScript lives under `src/`. A standalone Node.js build serves the app and its static assets from one Cloud Run container.

Server Components load account and dashboard data directly through server-only modules. The dashboard reads applied filters and analytics windows from the URL and renders the summary cards and upcoming payments. The account page renders profile details. The sign-in page checks the session and redirects signed-in users to the dashboard. The shared shell renders the header and footer, including account navigation.

Client Components handle dashboard filter drafts and debounced search, time-window controls, Recharts charts and tooltips, subscription edit and confirmation dialogs, account deletion confirmation, sign-in form mode and feedback, and theme controls. They receive only the fields needed for display or editing. Changing filters or time windows updates the URL and triggers a new server render. The application does not expose a separate REST API for the UI.

Server Actions handle registration, sign-in, sign-out, account deletion, subscription creation, subscription updates, subscription deletion, and analysis exclusion changes. Each protected action verifies the session and resource ownership independently of page-level checks. Validate inputs on the server, return form feedback for expected errors, and refresh the dashboard after successful subscription writes. A successful sign-in or registration redirects to the dashboard. Sign-out and account deletion redirect to sign-in.

## Accounts and subscriptions

- Registration and sign-in use a username and password. Usernames are normalized to lowercase and use 3–32 characters, starting with an ASCII letter or digit and allowing letters, digits, underscores, periods, and hyphens. Passwords are 12–1024 characters and are stored only as Argon2 hashes. Duplicate usernames are rejected.
- Registration and sign-in set a signed, HTTP-only, SameSite=Lax session cookie with a seven-day default lifetime. Use a fresh session format for the first deployment. Sign-out and successful account deletion clear the cookie. Account deletion also deletes the user's subscriptions.
- The dashboard lists the signed-in user's subscriptions and supports case-insensitive name and category filters and an analysis-exclusion filter. Users can create, edit, delete, and toggle analysis exclusion for their own subscriptions. The server derives ownership from the verified session and scopes all subscription reads and writes to it.
- A subscription has a name, decimal price, start date, optional end date, billing cycle, optional category, and analysis-exclusion flag. Validate real calendar dates and require an end date on or after the start date. Support weekly, monthly, quarterly, semiannual, and yearly billing.
- The dashboard shows the next payment, spent and due totals, upcoming payments, and a monthly usage series with category totals. Default to the current UTC date, a 30-day spent window, a 30-day due window, and a 12-month usage window. Windows accept day, week, month, and year units with values from 1 to 120. Preserve analysis totals across list filters. Excluded subscriptions can appear in the list and do not contribute to analytics. Preserve month-end clamping for recurring dates and calculate totals in integer cents.

## Data and deployment

The Node.js MongoDB driver uses the database named in the direct `mongodb://` connection string supplied through `MONGODB_URI`. Local development uses MongoDB from the root Compose file. Cloud Run uses Firestore Enterprise in MongoDB-compatible mode and authenticates with its runtime service account through OIDC.

Keep the existing `users` and `subscriptions` document shapes. Accounts use the normalized username as the string `_id` and store `username`, `password_hash`, `createdAt`, and `updatedAt`. Keep account timestamps as BSON dates. Subscriptions use a 32-character hexadecimal UUID as the string `_id`, a normalized username in `owner_uid`, and the fields `name`, `price`, `startDate`, `endDate`, `billingCycle`, `category`, and `excludedFromAnalysis`. Keep prices as two-decimal strings and subscription dates as `YYYY-MM-DD` strings. Read missing end dates and categories as null and missing exclusion flags as false.

New accounts and their subscriptions store an immutable `owner_key` alongside the username. Existing accounts and subscriptions without that key continue to work. Account deletion closes the account to new subscription writes before removing its data, and a later account with the same username receives a different key.

Supply `SESSION_SECRET` from a manually populated Secret Manager version and set `SESSION_COOKIE_SECURE=true` on Cloud Run. Use runtime environment variables for server settings. See [the infrastructure guide](INFRASTRUCTURE.md) for deployment and local Pulumi state.
