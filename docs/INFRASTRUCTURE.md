# Infrastructure

The Pulumi YAML project in `pulumi/` provisions a Cloud Run service, a named `subscription-tracker` Firestore Enterprise database in MongoDB-compatible mode, an Artifact Registry repository, a runtime service account and IAM grants, and Secret Manager metadata. Cloud Run uses OIDC with the runtime service account to access Firestore. The standalone Next.js container listens on `0.0.0.0` using the port injected by Cloud Run.

## Set up a local stack

Use an existing, billed Google Cloud project, with Pulumi, Docker, and the Google Cloud CLI installed. The provisioning identity needs permission to enable project APIs, create resources, update IAM, and attach the runtime service account. If an organization policy blocks public Cloud Run services, resolve it before applying the public invoker binding.

The Pulumi stack starts empty. Before provisioning into a project with existing Terraform-managed resources, complete the teardown or adopt the resources into Pulumi.

From the repository root, initialize the Pulumi stack and its local backend:

```zsh
GOOGLE_CLOUD_PROJECT=PROJECT_ID just pulumi-init
```

The recipe reads the project ID from the `GOOGLE_CLOUD_PROJECT` environment variable and creates the `dev` stack with its backend in the Git-ignored root `.pulumi-state/` directory. Both the Cloud Run region and Firestore location use `europe-west3`. For a different stack name, pass it to `just pulumi-init NAME`. Keep the state, stack settings, and stack passphrase private and backed up. Run `gcloud auth login`, `gcloud auth application-default login`, and `gcloud auth application-default set-quota-project "$GOOGLE_CLOUD_PROJECT"`. If needed, enable the Service Usage API with `gcloud services enable serviceusage.googleapis.com --project="$GOOGLE_CLOUD_PROJECT"`.

## Deploy

1. Run `just pulumi-preview` and review the proposed resources. Then run `just pulumi-up` to provision the infrastructure. The default container image at this stage is the Cloud Run sample.
2. Build and push the app image. The image pusher needs `roles/artifactregistry.writer`.

   ```zsh
   just build v0
   just push v0
   ```

3. Generate and add a random session signing key as a Secret Manager version. Pulumi creates the secret metadata and IAM access. The task prints the new version number.

   ```zsh
   VERSION_NUMBER=$(just add-session-secret-version)
   ```

4. Attach the secret version, then preview and deploy. The `push` task has already set `containerImage`.

   ```zsh
   just rotate-session-secret "$VERSION_NUMBER"
   pulumi -C pulumi stack output cloud_run_url
   ```

## Deploy an update

After the initial deployment, build and push each release with a new image tag. The tasks resolve the Artifact Registry image prefix, and `push` updates `containerImage` in the Pulumi stack:

```zsh
just build v1
just push v1
just pulumi-preview
just pulumi-up
```

Use a unique tag for each release.

## Rotate the session signing key

Create a new Secret Manager version with a new random key, then deploy using its version number. This invalidates existing sessions.

```zsh
VERSION_NUMBER=$(just add-session-secret-version)
just rotate-session-secret "$VERSION_NUMBER"
```

## Runtime settings

Pulumi supplies `MONGODB_URI`, `GOOGLE_CLOUD_PROJECT`, and `SESSION_COOKIE_SECURE=true` to Cloud Run. It adds the Secret Manager reference for `SESSION_SECRET` when `attachSessionSecret` is set to `1`. Its default of `0` allows the sample service to deploy before a secret version exists. Keep runtime secrets out of Docker build arguments and `NEXT_PUBLIC_` variables. Local development uses MongoDB from the root Compose file.

Deletion protection is disabled for Cloud Run and Firestore. Review the destroy preview before deleting a stack because destruction can delete the database and its data.
