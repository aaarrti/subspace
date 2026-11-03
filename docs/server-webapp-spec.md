# Subscription Tracker web app specification

## Goal

Replace the current Tauri desktop and Android proof of concept with a public browser app. Any visitor can create an account by signing in with Google. Every signed-in user can manage only their own subscriptions. All users have the same permissions; there are no roles, administrators, invitations, or shared subscription data.

This document is the implementation contract for the replacement. Implementers should not need to inspect the Tauri or Rust code to infer product behavior.

## Technology and deployment

- Client: React 19, TypeScript, Vite, shadcn/ui, TanStack React Query, date-fns, and Recharts.
- Server: Java Spring Boot with the Spring Cloud Function GCP adapter, deployed as one public HTTPS Cloud Run function (2nd gen HTTP function). The function serves the built single-page app and its `/api/v1/**` endpoints from one origin.
- Identity: Firebase Authentication with Google as the sole sign-in provider. Signing in for the first time creates the Firebase account; there is no separate invite or registration approval.
- Persistence: Firestore Enterprise edition with MongoDB compatibility in production, accessed through the MongoDB Java driver. The browser never connects to the database.
- Local development: Docker Compose runs the React development server, Spring API, and official MongoDB image. The local server bypasses Firebase verification and supplies one fixed development UID.
- Infrastructure: Terraform in `infra/terraform/` provisions the deployed Google Cloud resources and identity configuration.
- Static hosting: package the Vite production output as resources in the function deployment archive. Use one HTTP function entry point to route API requests and serve static assets. Serve real asset paths as files and fall back to `index.html` for browser routes; `/api/**` must never fall through to the SPA.
- The Cloud Run function is publicly invokable so browsers can load the app and call its API. Every API endpoint other than health requires valid Firebase authentication. Public invocation does not mean public data access.
- Use `spring-cloud-function-adapter-gcp` and the Google Functions Framework Java runner. The deployed HTTP function entry point is `org.springframework.cloud.function.adapter.gcp.GcfJarLauncher`; use a supported Java runtime compatible with the selected Spring Boot release.
- Enable compact object headers for the Spring JVM application with `-XX:+UseCompactObjectHeaders` in local JVM launches and `JAVA_TOOL_OPTIONS` for the deployed Cloud Run function. The deployed Java runtime must support this JVM option.
- The HTTP function receives the original method, full path, query parameters, headers, and body. It dispatches `/api/v1/**` to the API handlers and serves the packaged SPA for other browser routes. It must preserve status codes, response headers, content types, and binary asset bodies.

## User-visible product behavior

### Account and navigation

- Signed-out visitors see a sign-in page with a Google sign-in button and a short explanation that each account has private subscription data.
- Successful first-time Google sign-in creates the Firebase identity and the user's profile document on first `GET /api/v1/me`.
- Signed-in users enter their own dashboard. The application header shows their Google display name/avatar when available and a sign-out action.
- Signing out clears the Firebase client session and returns to the sign-in page. Protected pages and cached user data must not remain visible after sign-out or account switching.
- Users can delete their own account from an account menu after a confirmation step. Account deletion removes that user's profile and subscriptions and deletes their Firebase Authentication identity. The client must reauthenticate when Firebase requires recent sign-in before completing deletion.

### Subscription management

Users can create, edit, and delete subscriptions. Each subscription has:

- `name`: required non-empty text.
- `price`: positive decimal amount represented as a string.
- `currency`: three-letter currency code; retain the currently entered currency without conversion.
- `startDate`: required date-only value.
- `endDate`: optional cancellation date; a payment on the end date is included and later occurrences are excluded.
- `billingCycle`: one of `weekly`, `monthly`, `quarterly`, `semiannual`, or `yearly`.
- `tags`: zero or more trimmed labels. The current chart associates a subscription with its first non-empty tag; subscriptions with no tag use `Other` for usage aggregation.
- `excludedFromAnalysis`: boolean, default `false`. Excluded subscriptions remain visible and editable but do not contribute to the dashboard's money calculations.

The subscription list supports case-insensitive substring filtering by name, exact case-insensitive tag filtering, and filtering by exclusion status. The default shows all subscriptions.

### Dashboard

The dashboard shows:

- The next generated payment on or after the selected reference date, or an empty state when none exists.
- Total spent in a configurable past time window.
- Total due in a configurable future time window.
- Upcoming generated payments in the usage window.
- Usage totals grouped into date buckets and by tag for the usage window.
- The user's subscription list and filters.

Spent, due, and usage windows each have an independent positive integer value and unit (`day`, `week`, `month`, or `year`). Window values default to `1`; the unit defaults to `month`. The reference date defaults to today's date in the configured application timezone. Changing a window or reference date requests newly calculated dashboard data from the server. React must not calculate payment occurrences, totals, or usage buckets.

## Authentication and data isolation

### Sign-in flow

1. The client initializes Firebase Authentication using public web-app configuration supplied at build/runtime. This configuration is not a secret.
2. The client starts Google sign-in with Firebase Authentication. Use popup sign-in where supported and redirect sign-in as the browser fallback.
3. After sign-in, the client obtains a current Firebase ID token from the Firebase SDK.
4. Every `/api/v1/**` request other than health sends `Authorization: Bearer <Firebase ID token>` over HTTPS. The token is refreshed through the Firebase SDK; do not store a separate long-lived copy in local storage.
5. A Spring request filter/interceptor verifies the token's signature, issuer, audience, expiry, and revocation status, then places the verified Firebase UID in the request security context.
6. All authenticated users have identical access. The verified UID is the only authorization boundary: each read and write is scoped to that UID. The server must never accept `uid`, `ownerUid`, or an owner email from a request body or query as authority.

Missing, invalid, expired, or revoked credentials return `401 Unauthorized`. Valid credentials for any Firebase user are accepted; there is no allowlist or role check. Ownership mismatches are not exposed as a separate existence signal: a record belonging to another user is returned as `404 Not Found`.

Google accounts may use passkeys to authenticate with Google. Custom WebAuthn passkey registration and login are out of scope.

### Local development authentication mode

- When the Compose-only Spring `local` profile is active, skip Firebase token verification and set the authenticated UID to the constant `local-dev-user`. The local profile supplies a synthetic profile from `GET /api/v1/me` and never calls Firebase Authentication. The fixed UID is still used in every ownership query and write.
- The local React auth provider treats the synthetic user as signed in, skips the sign-in screen, and does not send a bearer token. All normal dashboard and subscription API calls remain enabled and use the same request/response contracts as production.
- No request parameter or browser setting may select a UID. All requests in local mode resolve to the same fixed UID, and can read or modify only records whose `ownerUid` is `local-dev-user`. Do not skip owner filters because local token verification is bypassed; records with another or missing owner UID are inaccessible.
- The server must refuse to start if the local profile is combined with a production/runtime environment marker. Cloud Run configuration must explicitly activate the production profile; it must never set the local profile or local auth mode.
- Local development uses only the Compose MongoDB container and a clearly named local database configuration. It must not silently fall back to a production Firestore/MongoDB-compatible endpoint. Local data is disposable and isolated from production.
- The local auth bypass is strictly for the local Compose development loop. It is not an account, test credential, or supported deployment authentication option.

### Security requirements

- All endpoints use HTTPS in deployment. API requests are same-origin; do not enable permissive cross-origin access.
- `GET /api/v1/health` is the sole unauthenticated API route and returns no environment or user information.
- The Firebase Admin SDK uses Cloud Run Application Default Credentials from its dedicated runtime service account. Never use a downloaded service account key.
- Spring uses the MongoDB Java driver for all database operations. Spring must enforce ownership on every query and mutation; the browser has no database credentials or direct database connection.
- Never log Firebase ID tokens, OAuth tokens, or full sensitive request headers.
- Return generic internal-error messages to clients; keep database details and stack traces in private server logs.
- Enforce request validation and a reasonable JSON body size on all write endpoints.

## Client component specification

Components use named TypeScript prop types. Keep form state local to its form; keep remote data in TanStack React Query. Use shadcn/ui primitives and accessible labels, keyboard operation, focus management, and dialog semantics.

### Application shell and auth components

| Component             | Responsibility                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `App`                 | Creates the QueryClient, Firebase client, auth provider, router, and top-level error boundary.                                                           |
| `AuthProvider`        | Subscribes to Firebase auth state and exposes `user`, `isLoading`, `signInWithGoogle`, and `signOut`. It does not fetch subscriptions.                   |
| `AuthGate`            | Shows a full-page skeleton while Firebase restores the session; redirects signed-out users to `/sign-in`; renders protected content for signed-in users. |
| `SignInPage`          | Explains private per-account data and starts Google sign-in. Shows an accessible error if popup/redirect authentication fails.                           |
| `AppShell`            | Renders application navigation, user identity, account menu, sign-out, and the protected page outlet.                                                    |
| `AccountMenu`         | Displays user name/email and sign-out/account deletion actions.                                                                                          |
| `DeleteAccountDialog` | Requires explicit confirmation, invokes account deletion, signs out locally after success, and reports failures without silently losing the session.     |

There are no role-specific routes or UI controls. The authenticated route tree is `/` (dashboard) and `/account` (account details/deletion); unknown client routes show a not-found page.

### Dashboard components

| Component                  | Responsibility                                                                                                                                                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DashboardPage`            | Owns URL-synchronized dashboard inputs and list filters; runs the dashboard query; composes dashboard sections.                                                                                                               |
| `DashboardToolbar`         | Edits reference date and the three independent value/unit windows. Window changes update query parameters and trigger React Query refetch.                                                                                    |
| `SummaryCards`             | Renders next payment and spent/due totals separately for each currency using server values.                                                                                                                                   |
| `TimeWindowControl`        | Accessible positive integer input and unit select; rejects non-integers and values below one before applying.                                                                                                                 |
| `UpcomingPayments`         | Renders ordered payments or an empty state.                                                                                                                                                                                   |
| `UsageChart`               | Renders server-provided bucket/tag totals in Recharts, with a currency selector when needed. Never plots currencies on the same axis. Converts decimal strings only for chart coordinates; labels/tooltips use server values. |
| `SubscriptionFilters`      | Controls name, tag, and exclusion filters. Text filters are debounced; reset restores the unfiltered list.                                                                                                                    |
| `SubscriptionList`         | Renders loading skeleton, filtered rows, empty state, and query error/retry state.                                                                                                                                            |
| `SubscriptionRow`          | Displays subscription fields and exposes edit, exclusion toggle, and delete actions.                                                                                                                                          |
| `SubscriptionFormDialog`   | Shared create/edit form for name, price, currency, dates, billing cycle, tags, and exclusion. Validates required values and date order, submits the entire write model, and stays open with field errors on failure.          |
| `DeleteSubscriptionDialog` | Confirms deletion by subscription name; closes only after success.                                                                                                                                                            |
| `Toast`                    | Reports successful mutations and non-field errors; form validation errors remain adjacent to fields.                                                                                                                          |

The form renders empty date fields as empty strings but stores empty optional values as `null`. The UI displays dates as `DD/MM/YY` and converts them to/from API `YYYY-MM-DD` at the form boundary.

### React Query contract

- Query keys include the authenticated Firebase UID so data cannot appear across account switches: `['me', uid]`, `['dashboard', uid, dashboardArgs]`, and `['subscriptions', uid, filters]`.
- Do not run protected queries until Firebase auth has produced a user and ID token.
- `GET /api/v1/dashboard` is the dashboard source of truth and includes the filtered subscription list. `GET /api/v1/subscriptions` is used for list refreshes or screens that need only subscriptions.
- On sign-out or UID change, cancel in-flight queries and remove the prior user's cached data before rendering the next user's protected UI.
- Create, edit, exclusion toggle, delete, and account deletion invalidate the affected subscription, dashboard, and profile queries. No optimistic writes are required.
- Use query/mutation pending states and skeletons; do not render spinner branches for ordinary data loading. Show retry for read errors. Keep failed form submissions open with entered values intact.

## HTTP API

Base path: `/api/v1`. JSON property names are camelCase. Requests and responses use `application/json`; dates are ISO date-only strings and money is decimal strings. All routes except `GET /health` require the bearer ID token described above.

### Common error shape

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed.",
  "fieldErrors": { "price": "Must be a positive decimal amount." }
}
```

`fieldErrors` is omitted when not applicable. Use `400` for malformed input or invalid IDs, `401` for missing/invalid auth, `403` only for authenticated account state that is forbidden (not roles), `404` for missing or non-owned resources, `409` for conflicting state, and `500` for unexpected server/storage errors.

### `GET /api/v1/health` (public)

Returns `200 { "status": "ok" }` when the server can accept requests. It must not query user records or expose configuration.

### `GET /api/v1/me` (authenticated)

Returns the current profile, creating it idempotently on first request from verified Firebase claims:

```json
{
  "uid": "firebase-uid",
  "email": "person@example.com",
  "displayName": "Person Name",
  "photoUrl": "https://example.com/avatar.png",
  "createdAt": "2026-11-03T10:30:00Z",
  "updatedAt": "2026-11-03T10:30:00Z"
}
```

Identity fields come from the verified token/Firebase user record, never the request body. `photoUrl` may be `null`. Update profile name/email/photo when corresponding verified Firebase claims change; preserve `createdAt`.

### `DELETE /api/v1/me` (authenticated)

Deletes the current user's profile and all their subscriptions, then deletes their Firebase Authentication identity using the Admin SDK. Require a recently authenticated token; if the token is too old, return `401` with code `RECENT_LOGIN_REQUIRED` and the client prompts the user to sign in again. The operation must be idempotent and safe to retry after partial failure. On success return `204`; the client signs out and clears all cached user data.

### `GET /api/v1/subscriptions` (authenticated)

Lists only the current user's subscriptions. Optional query parameters:

| Parameter              | Type    | Behavior                                |
| ---------------------- | ------- | --------------------------------------- |
| `name`                 | string  | Case-insensitive substring match        |
| `tag`                  | string  | Exact case-insensitive tag match        |
| `excludedFromAnalysis` | boolean | Filter on exclusion; omitted means both |

Return `{ "subscriptions": [Subscription] }`, sorted by name and then ID. No pagination is required for the intended personal-scale dataset, but queries must always constrain by the authenticated UID.

### `POST /api/v1/subscriptions` (authenticated)

Creates a subscription owned by the authenticated UID. Body is `SubscriptionWrite`. Ignore or reject owner/UID properties; never use them. Return `201 Created`, the created `Subscription`, and `Location: /api/v1/subscriptions/{id}`.

### `GET /api/v1/subscriptions/{id}` (authenticated)

Returns a subscription only if it belongs to the authenticated UID. Return `404` for missing and non-owned records.

### `PUT /api/v1/subscriptions/{id}` (authenticated)

Replaces all editable subscription fields using `SubscriptionWrite`; preserve document ID and owner UID. Return updated `Subscription`, or `404` if missing/non-owned.

### `PATCH /api/v1/subscriptions/{id}/analysis-exclusion` (authenticated)

Body: `{ "excludedFromAnalysis": true }`. Updates only this property on a record owned by the caller. Return the updated `Subscription`, or `404` if missing/non-owned.

### `DELETE /api/v1/subscriptions/{id}` (authenticated)

Deletes only a record owned by the caller. Return `204`; return `404` for missing or non-owned IDs. Malformed IDs return `400`.

### `GET /api/v1/dashboard` (authenticated)

Returns the caller's dashboard and filtered subscription list. All parameters are optional:

| Parameter              | Type             | Default/behavior                         |
| ---------------------- | ---------------- | ---------------------------------------- |
| `referenceDate`        | `YYYY-MM-DD`     | Today in configured application timezone |
| `spentWindowValue`     | positive integer | `1`                                      |
| `spentWindowUnit`      | enum             | `month`                                  |
| `dueWindowValue`       | positive integer | `1`                                      |
| `dueWindowUnit`        | enum             | `month`                                  |
| `usageWindowValue`     | positive integer | `1`                                      |
| `usageWindowUnit`      | enum             | `month`                                  |
| `name`                 | string           | No name filter                           |
| `tag`                  | string           | No tag filter                            |
| `excludedFromAnalysis` | boolean          | No exclusion filter                      |

Window units are `day`, `week`, `month`, or `year`. Reject zero, negative, non-integer, malformed, or unsupported values with `400`.

Response:

```json
{
  "subscriptions": [],
  "nextPayment": null,
  "spentTotalsByCurrency": {},
  "dueTotalsByCurrency": {},
  "usageSeries": [],
  "upcomingPayments": []
}
```

The response includes subscriptions matching the list filters, including analysis-excluded subscriptions when filters allow them. Analysis totals, next payment, upcoming payments, and usage include only subscriptions where `excludedFromAnalysis` is false. The `excludedFromAnalysis` list filter changes which subscriptions are returned; it does not change which subscriptions contribute to analysis. Generated payments after `endDate` are excluded; payments on `endDate` are included. `spentTotalsByCurrency` sums payment occurrences in the past window ending at `referenceDate`; `dueTotalsByCurrency` sums occurrences in the future window starting after `referenceDate`. `nextPayment` is the earliest occurrence on or after `referenceDate`; `upcomingPayments` are occurrences in the usage window after `referenceDate`, ordered by date then name. Usage is bucketed across the usage window and grouped by currency and each subscription's first non-empty tag or `Other`.

All recurrence/date calculations and money arithmetic run on the server. Use decimal arithmetic. When currencies differ, do not convert or add amounts across currencies: dashboard totals are grouped by currency and due/spent cards display one amount per currency. Each payment and usage tag total is also currency-specific. Store and return amounts as decimal strings.

## JSON data contracts

### `Subscription`

```json
{
  "id": "firestore-document-id",
  "name": "Video service",
  "price": "12.99",
  "currency": "EUR",
  "startDate": "2026-01-15",
  "endDate": null,
  "billingCycle": "monthly",
  "tags": ["media"],
  "excludedFromAnalysis": false
}
```

Owner UID is deliberately not returned. `endDate` may be omitted or `null`.

### `SubscriptionWrite`

Same editable fields as `Subscription` without `id`. On create, omitted `excludedFromAnalysis` defaults to `false`; on update it is required. Reject unknown fields rather than accidentally persisting client-supplied ownership fields.

### `Payment`

```json
{
  "subscriptionId": "firestore-document-id",
  "name": "Video service",
  "amount": "12.99",
  "currency": "EUR",
  "date": "2026-11-15",
  "tags": ["media"]
}
```

### `UsagePoint`

```json
{
  "label": "Nov 2026",
  "currency": "EUR",
  "total": "12.99",
  "tagTotals": { "media": "12.99" }
}
```

`spentTotalsByCurrency` and `dueTotalsByCurrency` are objects mapping currency code to decimal-string totals, for example `{ "EUR": "12.99", "USD": "5.00" }`. A usage bucket has a separate `UsagePoint` for each currency present in that period; clients must not sum different currencies.

## MongoDB-compatible data model

Use these collections in the configured database:

- `users/{uid}`: profile fields `email`, `displayName`, nullable `photoUrl`, `createdAt`, `updatedAt`.
- `subscriptions/{subscriptionId}`: fields `ownerUid`, `name`, `price`, `currency`, `startDate`, nullable `endDate`, `billingCycle`, `tags`, `excludedFromAnalysis`.

The `users` and `subscriptions` values above are MongoDB collection names; each user profile uses the Firebase UID as `_id`, and each subscription has an opaque MongoDB document ID. The server assigns `ownerUid` from the verified token on create. Every list query includes `ownerUid == authenticatedUid`; every get/update/delete checks that same ownership before returning or modifying data. Never fetch a record by ID and return it before checking ownership. Add indexes for owner UID plus supported sort/filter fields and verify those indexes against Firestore MongoDB compatibility.

All timestamps are UTC instants. Subscription start/end dates are ISO date-only strings, not timestamps. Price values are decimal strings. No payment occurrences, dashboard totals, or usage series are persisted; derive these from current subscription documents. Use only MongoDB operations and BSON types supported by Firestore with MongoDB compatibility; do not depend on unsupported MongoDB server features. The production connection must use the documented Firestore MongoDB-compatible connection settings: TLS, load-balanced mode, and retryable writes disabled. The Cloud Run function authenticates to the database with its attached Google Cloud service account and least-privilege database access. The local MongoDB server is not an exact emulator of Firestore behavior, so release validation must include integration checks against the deployed compatibility endpoint.

Use a configured database name rather than hard-coding it into repository code. Local Compose uses `subscription_tracker`. Firestore database IDs have different naming constraints and cannot contain underscores; the production Firestore database ID is configured separately (for example, `subscription-tracker`) and supplied with the MongoDB-compatible connection URI. The collection name remains `subscriptions` in both environments.

## Terraform requirements

Terraform lives under `infra/terraform/` and is the source of truth for deployed infrastructure. It provisions:

- Required Google Cloud APIs (including Cloud Functions v2, Cloud Build, and Cloud Run) and Firebase project/Authentication configuration.
- Google as an enabled Firebase Authentication provider and authorized production/local web domains.
- Firestore Enterprise database with MongoDB-compatible data access enabled, provisioned in the configured region with deletion protection for production.
- GCS source bucket for the packaged function deployment archive.
- Dedicated Cloud Run function runtime service account with Firestore access and Firebase Admin identity-verification needs only.
- One HTTP Cloud Run function (2nd gen), managed in Terraform with `google_cloudfunctions2_function`, using the Java runtime, `GcfJarLauncher` entry point, packaged Spring Cloud Function application, service account, resource/scaling settings, and HTTP trigger. Cloud Run provides the function's runtime service.
- Public function invocation so browsers can retrieve the SPA and send API requests. Spring enforces Firebase auth and per-UID data ownership on every protected endpoint.
- Function invoker IAM binding for public HTTP access. Do not treat invocation permission as user authorization; all API protection remains in the function.
- Terraform outputs for function URL, project ID, Firestore database ID, and source archive location.

Project ID, region, environment-specific authorized domains, deployment archive path, and function resource/scaling settings are variables. Firebase web configuration is public and can be provided to the Vite build; it must not contain a service account key. Never commit user data, service account keys, OAuth client secrets, real `.tfvars`, state files, or generated Terraform directories. If provider credentials/secrets are required, store them in Secret Manager and grant the runtime only access to the needed secret. The runtime uses Application Default Credentials from its attached service account.

Commit provider version constraints and `.terraform.lock.hcl`. Provide a placeholder variables example and ignore actual `.tfvars` and local state. Use a GCS remote state backend for shared deployments; document its one-time backend bucket bootstrap. Build the React assets and Spring Cloud Function deployment archive before applying Terraform; Terraform uploads the archive to its source bucket and deploys the function from that source.

## Local development with Docker Compose

The repository includes a root `compose.yaml` and local environment example so one documented command starts the complete development loop without a Google account, Firebase project, deployed service, or production database:

| Compose service | Responsibility                                                                     | Local port |
| --------------- | ---------------------------------------------------------------------------------- | ---------- |
| `web`           | Vite dev server with hot reload; proxies `/api` to `api`                           | `5173`     |
| `api`           | Spring Cloud Function API using the `local` profile and fixed UID `local-dev-user` | `8080`     |
| `mongo`         | Official MongoDB container for the local database                                  | `27017`    |

Requirements:

- `docker compose up --build` starts all services; `web` becomes ready after `api` is healthy, and `api` waits for MongoDB to pass its health check.
- `mongo` uses the official `mongo:8.0` image and a named local data volume. The local database name is `subscription_tracker`; collections are `subscriptions` and `users`.
- `api` runs the Google Functions Framework Java runner on port `8080`, with the GCP Spring Cloud Function adapter and `local` profile. It uses `MONGODB_URI=mongodb://mongo:27017/subscription_tracker` and the fixed local UID. It must not require Firebase credentials, OAuth configuration, `GOOGLE_APPLICATION_CREDENTIALS`, or a remote database connection.
- `api` sets `JAVA_TOOL_OPTIONS=-XX:+UseCompactObjectHeaders` so the JVM launched by the Functions Framework uses compact object headers.
- The Vite server proxies API requests to `api` so the browser uses one local origin. Set local auth mode only in the Compose/Vite development environment; production builds always use Firebase Authentication.
- MongoDB listens on the Compose network and may expose its port to the host for local inspection. Do not use local MongoDB data as production data.
- Add `docker compose down` as the documented stop command. No Firebase or Google Cloud credentials are needed for the local workflow.
- The local mode uses the same API validations, MongoDB repository operations, ownership field, and dashboard calculations as production; only token verification, user identity resolution, and database server implementation differ. Add a deployed Firestore MongoDB-compatibility smoke check because the local MongoDB image does not reproduce every Firestore compatibility limit or behavior.

## Acceptance criteria

- A new visitor can sign in with Google and obtain an isolated account without an invitation.
- A developer can run the complete app and MongoDB container with Docker Compose and use the fixed local account without Firebase credentials.
- Local mode cannot read or modify a document whose `ownerUid` differs from `local-dev-user`.
- The production deployment cannot activate local auth bypass; the server rejects a local profile in any non-local runtime.
- A signed-in user can create, read, update, filter, exclude, and delete their subscriptions and see correct dashboard results.
- Two different Firebase UIDs cannot list, read, update, or delete one another's subscriptions, including by guessing document IDs or altering request bodies/query parameters.
- Sign-out and account switching remove previously cached user data from the UI.
- Account deletion removes profile and subscription data and deletes the Firebase identity; retry after interruption is safe.
- API auth rejects missing, malformed, expired, and revoked tokens; public health remains non-sensitive.
- The browser never connects to Firestore and never receives server credentials.
- Recurrence tests cover weekly through yearly cycles, month/year boundaries, reference-date boundaries, end-date inclusion, exclusions, and decimal calculations grouped by currency.
- Backend endpoint tests cover auth, ownership isolation, validation, filters, CRUD, account deletion, and dashboard response shape.
- Terraform `init`, `validate`, and `plan` succeed with documented inputs and no committed credentials. Deployment smoke checks load the SPA, health endpoint, authenticated profile, subscriptions, and dashboard.

## Final low-priority work

Do this only after all other implementation work and acceptance criteria are complete:

- Enable and validate Spring AOT processing for the Cloud Run function deployment.
- Enable and validate JVM Leyden AOT for the deployed application.

Treat both AOT items as low-priority optimization work. They must be the final implementation tasks and must not delay completion or validation of the functional app, local development workflow, or infrastructure.

## Out of scope

No role-based permissions, admin UI, subscription sharing, manual payment records, notifications, currency conversion, native passkey credential management, offline-first sync, or public-user analytics are included.

## References

- [Firebase Google sign-in for web](https://firebase.google.com/docs/auth/web/google-signin)
- [Verify Firebase ID tokens on a custom backend](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
- [Firestore with MongoDB compatibility overview](https://docs.cloud.google.com/firestore/mongodb-compatibility/docs/overview)
- [Connect to Firestore with MongoDB compatibility](https://docs.cloud.google.com/firestore/mongodb-compatibility/docs/connect)
- [Firestore database ID constraints](https://docs.cloud.google.com/firestore/mongodb-compatibility/docs/create-databases#database-id)
- [Cloud Run functions](https://docs.cloud.google.com/run/docs/functions/overview)
- [Spring Cloud Function GCP adapter](https://docs.spring.io/spring-cloud-function/reference/spring-cloud-function.html#_google_cloud_functions)
