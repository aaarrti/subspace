# Subspace

Subspace is a personal finance workspace. Subscription tracking is its current feature; a manually imported finance dashboard is planned. It is a Next.js app packaged as a standalone Cloud Run container. See the [product specification](docs/SPEC.md), [task list](docs/TASK.md), and [infrastructure guide](docs/INFRASTRUCTURE.md) for product and operator details.

## Local development

Run `npm ci` at the repository root. Copy `.env.example` to `.env` and replace `SESSION_SECRET` with a random value of at least 32 characters. Start MongoDB with `just mongo-up`, then run `just ui-run` and open [localhost:3000](http://localhost:3000).

## Cloud Run deployment

Initialize the local Pulumi stack with `GOOGLE_CLOUD_PROJECT=PROJECT_ID just pulumi-init`. The [infrastructure guide](docs/INFRASTRUCTURE.md) covers initial deployment and subsequent image updates.

Print the deployed Cloud Run service URL with `just pulumi-url`.
