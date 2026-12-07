# CI

Part of the [project instructions](../../AGENTS.md).

GitHub Actions on pull requests to `main` ([#15](https://github.com/isaac-world/yala/issues/15), [#67](https://github.com/isaac-world/yala/issues/67)):

| Job | What it runs |
| --- | --- |
| Backend | `dotnet format --verify-no-changes`, Release build, `dotnet test` (xUnit, Reqnroll, API integration tests) |
| Web | `npm ci`, `npm run tokens:check`, `npm run lint`, `npm test`, `npm run build` on Node 22 |
| Docker | On a pull request, build `linux/amd64` and `linux/arm64` and do not push. On a push to `main`, push `smrsgv/yala:latest` and `smrsgv/yala:sha-<short>`. On a `v*.*.*` tag, push the semver tags. |

`permissions: contents: read` on the pull-request workflow. The Docker workflow also sets `actions: write` for the build cache. Cancel older runs in the same concurrency group. `.github/workflows/pr.yml` runs the backend and web jobs. `.github/workflows/docker.yml` builds and publishes the image ([#67](https://github.com/isaac-world/yala/issues/67), [#77](https://github.com/isaac-world/yala/issues/77)).

The image is `smrsgv/yala` on Docker Hub ([ADR 0005](../architecture/adr-0005-docker-hub-image.md)). Pull requests do not log in and do not read the Docker Hub secrets. There is no deploy workflow.

How to run the same checks on a machine is in [Local development](local-development.md). Install and backup are in [Self-hosting](self-hosting.md).
