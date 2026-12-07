# Stack

Part of the [project instructions](../../AGENTS.md). How Yala is built. Product scope is in [Product](../product.md).

## Backend

Code rule 1 keeps these layer references (§6.1).

- .NET 10. Clean Architecture: Domain, Application, Infrastructure, Api.
- Minimal API endpoints under `/api/v1`. `GET /health` returns `{ "status": "ok" }`.
- FluentValidation on every request body. Business failures use a `Result` pattern and map to 404, 409, or 422. They are not exceptions.
- UUID v7 ids. Never sequential integers.
- Central package management (`Directory.Packages.props`). `Directory.Build.props` turns on nullable and warnings as errors. `global.json` pins the .NET 10 SDK.
- EF Core with the SQLite provider. One database file on a Docker volume. See [ADR 0001](adr-0001-sqlite.md).
- Migrations are applied automatically at startup in every environment. WAL mode and foreign keys are on.
- Passwords are hashed with ASP.NET Core `PasswordHasher<T>` behind an `IPasswordHasher` port. Do not take a dependency on the rest of ASP.NET Identity. See [ADR 0002](adr-0002-auth-email-password.md).
- Short-lived JWT access token (HS256, 15 minutes, `YALA_JWT_SIGNING_KEY`) and rotating refresh tokens (32 random bytes, stored as a SHA-256 hash, 30 days) with reuse detection.
- The process refuses to start outside Development when `YALA_JWT_SIGNING_KEY` is missing.

Layer references: Domain references nothing. Application references Domain. Infrastructure references Application. Api references Application and Infrastructure.

Code rules that point at these layers are in [Contributing](../guides/contributing.md#code-rules). The security checklist is in [Security](security.md).

## Web

- React 19, TypeScript, Vite, Tailwind CSS 4 (`@tailwindcss/vite`).
- TanStack Query for server state, Zustand for client state, react-router for routes.
- oxlint (`npm run lint`). Vitest, Testing Library, and jsdom (`npm test`).
- Visual design uses the semantic tokens in `design/tokens.json`. See [UI and UX](../design/README.md#ui-and-ux).
- The dev server proxies `/api` and `/health` to the local API. Production is same-origin: the API serves the built files. No CORS configuration is required in production.
- Access token in memory. Refresh token persisted so a reload stays signed in.

How to run the dev server is in [Local development](../guides/local-development.md).

## Native apps, after v1

Not MAUI. Each app keeps its own models aligned with `/api/v1`. No shared UI code.

1. Android: Kotlin and Jetpack Compose ([#71](https://github.com/isaac-world/yala/issues/71)), after the web app is released.
2. iOS: Swift and SwiftUI ([#74](https://github.com/isaac-world/yala/issues/74)), after Android.

## UI and UX

The visual rules live in [docs/design/README.md](../design/README.md). Token roles and the generator live in [docs/design/tokens.md](../design/tokens.md). The decision is [ADR 0003](adr-0003-design-tokens-and-themes.md). The rules themselves are in [UI and UX](../design/README.md#ui-and-ux).
