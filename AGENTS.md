<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository Guidelines

## Architecture

- The Next.js App Router project is at the repository root, with TypeScript under `src/`. A standalone Node.js build serves the app and assets in one Cloud Run container. The root Dockerfile builds the image.
- Use Server Components for authenticated reads and Server Actions for mutations. Keep the database and session code in server-only modules. Use Client Components for interactivity and pass them only the data they need.
- See [docs/SPEC.md](docs/SPEC.md) for application behavior, data formats, and deployment settings.
- Run `just mongo-up` for local MongoDB and `just ui-run` for the Next.js dev server. See [README.md](README.md) for local and Cloud Run commands. The Pulumi project lives in `pulumi/`. Run `just pulumi-init` to initialize its local stack.

## Server, security, and data

- Validate all inputs and authenticate and authorize each protected Server Action and read. Derive identity from the verified signed HTTP-only session cookie and scope subscription operations to that user. Clear the cookie on logout and account deletion.
- Store only Argon2 password hashes. Do not log passwords, hashes, session cookies, tokens, or session secrets. Keep secrets out of source, static assets, and `NEXT_PUBLIC_` variables.
- Read `SESSION_SECRET` on the server. Supply a long random value through Secret Manager and set `SESSION_COOKIE_SECURE=true` on Cloud Run. Use `false` only for local HTTP development.
- Use Firestore Enterprise in MongoDB-compatible mode with the Cloud Run service account and OIDC. Keep database credentials and service-account keys out of the repository.
- Store account timestamps as BSON dates. Keep date-only subscription values distinct from UTC instants and represent monetary values without binary floating-point arithmetic.
- Keep local infrastructure state and stack configuration private. Do not commit credentials, session secrets, user data, state files, or real `.tfvars` files. Users must manually add Secret Manager secret values. Infrastructure code must not create, populate, or update secret versions.

## Components and styling

- Use 24px (`space-y-6` / `gap-y-6`) between major page sections and vertically stacked content cards.
- React Compiler handles routine memoization. Do not add `React.memo`, `useMemo`, or `useCallback` unless stable identity is required by a specific API contract.
- Keep component props as named `type` aliases. Keep state local; use `useReducer` when a component has more than three state values or related values transition together.
- Store empty input values as `null` in React state, converting to `""` only at controlled input boundaries.
- Keep custom hooks in their component file when only that component uses them. Prefer Suspense with a skeleton fallback for data hooks and use existing UI components when they fit.
- Always use braces for `if` statements, including single-statement branches.

## Repository workflow

- Read the relevant installed Next.js guide under `node_modules/next/dist/docs/` before changing framework-specific behavior.
- Update the relevant documentation or this `AGENTS.md` alongside every implementation change.
- Run Prettier after changing JavaScript, TypeScript, JSON, Markdown, or another supported file. Do not run tests unless requested.
- On Linux, write shell scripts for ZSH. Prefer ZSH builtins over complicated Bash-compatible constructs and use `zargs` instead of `xargs`.
- Prefer codebase-memory MCP tools for code discovery. Fall back to `rg` for string literals, configuration, and non-code files.
- If a required CLI, MCP server, plugin, or local tool is unavailable, stop dependent work and ask the user to enable it; do not install or substitute a workaround without authorization.
- Treat each `FIXME` as actionable: fix the underlying issue before removing its marker.
- Keep Gitleaks enabled. Scope known false-positive allowlists to the specific file and pattern in `.gitleaks.toml`.
