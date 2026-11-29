# ADR 0005: Publish the image on Docker Hub

- Status: Accepted
- Date: 2026-11-29
- Issues: [#77](https://github.com/isaac-world/yala/issues/77), [#68](https://github.com/isaac-world/yala/issues/68)

## Context

Self-hosters need a prebuilt image so `docker compose pull` works on a machine that does not have the .NET SDK or Node. Many of those machines are ARM NAS boxes. CI already built the Dockerfile and did not push it while the registry was undecided.

## Decision

The image is [`smrsgv/yala`](https://hub.docker.com/r/smrsgv/yala) on Docker Hub.

- GitHub Actions builds `linux/amd64` and `linux/arm64` with QEMU and Buildx.
- A pull request builds the image and does not push it. That job does not read registry secrets.
- A push to `main` pushes `latest` and `sha-<short>`.
- A tag `v*.*.*` pushes the semver tags from `docker/metadata-action` (`1.2.3`, `1.2`, and `1`).
- Login uses the repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`.
- `docker-compose.yml` uses `image: smrsgv/yala:latest`. Building this checkout is `docker-compose.build.yml`.

Install, HTTPS, updates, and backup steps are in the [self-hosting guide](../guides/self-hosting.md).

## Consequences

- A broken Dockerfile fails the pull request. A failed Docker Hub login fails the push to `main` or a version tag.
- `latest` moves on every push to `main`. A server that wants a fixed build pins a version tag or a `sha-` tag.
