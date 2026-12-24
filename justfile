set shell := ["zsh", "-cu"]
set dotenv-load := true

project_id := env("GOOGLE_CLOUD_PROJECT", "")

default:
    @just --list

mongo-up:
    docker compose up --detach

ui-run:
    npm run dev

ui-build:
    npm run build

build tag:
    image_prefix=$(pulumi -C pulumi stack output artifact_registry_image_prefix); docker build --tag="${image_prefix}/subspace:{{ tag }}" .

push tag:
    image_prefix=$(pulumi -C pulumi stack output artifact_registry_image_prefix); image_uri="${image_prefix}/subspace:{{ tag }}"; gcloud auth configure-docker "${image_prefix%%/*}" --quiet; docker push -- "$image_uri"; pulumi -C pulumi config set containerImage "$image_uri"

pulumi-init stack="dev":
    mkdir -p -m 700 .pulumi-state
    pulumi -C pulumi stack init -- {{ quote(stack) }}
    pulumi -C pulumi config set-all --stack={{ quote(stack) }} \
        --plaintext projectId={{ quote(project_id) }} \
        --plaintext region=europe-west3 \
        --plaintext firestoreLocation=europe-west3


pulumi-preview:
    pulumi -C pulumi preview

pulumi-up:
    pulumi -C pulumi up

pulumi-url:
    pulumi -C pulumi stack output cloud_run_url

add-session-secret-version:
    @secret_name=$(pulumi -C pulumi stack output session_secret_name); version_name=$(openssl rand -base64 48 | gcloud secrets versions add "$secret_name" --project="{{ project_id }}" --data-file=- --format='value(name)'); print -r -- "${version_name##*/}"

rotate-session-secret version:
    pulumi -C pulumi config set sessionSecretVersion {{ quote(version) }}
    pulumi -C pulumi config set attachSessionSecret 1
    just pulumi-preview
    just pulumi-up
