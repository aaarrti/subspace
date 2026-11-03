set shell := ["zsh", "-cu"]

default:
    @just --list

mongo-up:
    docker compose up -d --wait mongo

mongo-down:
    docker compose down

api: mongo-up
    ./gradlew bootRun --args='--spring.profiles.active=local'

ui:
    npm run build --workspace subcription-tracker
    npm run start --workspace subcription-tracker

[parallel]
dev: api ui
    @:
