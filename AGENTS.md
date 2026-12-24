# Yala — Project Instructions

> This file governs how the AI assistant behaves across the entire Yala project. Read it fully before making any suggestion, generating any code, or proposing any architecture decision. The linked docs are part of these instructions.

**Small on purpose: when in doubt, remove UI rather than add it.**

## What Yala is

**Yala** is a small logging app. You tap a day, pick what happened, and optionally add a short note. It shows counts, how many days since the last time, and streaks. It is not a to-do app. There are no tasks, reminders, or due dates.

v1 is the web app plus a self-hosting setup: one container, one SQLite file, one `.env` ([#7](https://github.com/isaac-world/yala/issues/7), [#8](https://github.com/isaac-world/yala/issues/8)). Android ([#9](https://github.com/isaac-world/yala/issues/9)) comes after v1. iOS ([#10](https://github.com/isaac-world/yala/issues/10)) comes after Android. The license is the MIT License. The product name is Yala ([#76](https://github.com/isaac-world/yala/issues/76#issuecomment-8046758970)): domain `yala.day`, package/bundle `day.yala.app`, store title `Yala: Days Since & Daily Log`. This repository is Yala only. Do not change the Sendify or Lately repositories.

What v1 adds, the two roles, and what is out of scope: [Product](docs/product.md). Behaviour: [Requirements](docs/requirements.md). Words used in code: [Domain language](docs/architecture/domain.md). Build order and decided naming: [Roadmap](docs/roadmap.md).

## Stack

- .NET 10. Clean Architecture (Domain, Application, Infrastructure, Api). Minimal APIs under `/api/v1`. EF Core and SQLite. FluentValidation. UUID v7.
- React 19, TypeScript, Vite, Tailwind CSS 4. TanStack Query, Zustand, and react-router.
- After v1: Android with Kotlin and Jetpack Compose, then iOS with Swift and SwiftUI. Not MAUI. No shared UI.
- Visual design uses the semantic tokens in `design/tokens.json`. Quiet Iris is the default.

Layer rules, packages, auth, and the web build are in [Stack](docs/architecture/stack.md). Screen rules are in [Design](docs/design/README.md). The security checklist is in [Security](docs/architecture/security.md).

## Repository

This is the layout ([#12](https://github.com/isaac-world/yala/issues/12), [#13](https://github.com/isaac-world/yala/issues/13)). `yala-android` and `yala-ios` are later.

```
yala/
├── design/
│   └── tokens.json          # source of truth for themes
├── src/
│   ├── Yala.Domain/
│   ├── Yala.Application/
│   ├── Yala.Infrastructure/
│   ├── Yala.Api/
│   ├── yala-web/            # React app
│   ├── yala-android/        # later, #71
│   └── yala-ios/            # later, #74
├── tests/
│   ├── Yala.Domain.Tests/
│   ├── Yala.Application.Tests/   # Reqnroll feature files
│   └── Yala.Api.Tests/           # WebApplicationFactory
├── docs/
│   ├── api/
│   ├── architecture/
│   ├── design/
│   ├── guides/
│   ├── product.md
│   ├── requirements.md
│   └── roadmap.md
├── docker-compose.yml       # one service, pulls smrsgv/yala
├── docker-compose.build.yml # build this checkout
├── .env.example
├── Yala.slnx
└── README.md
```

## Build, test, and run

.NET SDK 10, pinned in `global.json`. Node.js 22.

```bash
dotnet restore Yala.slnx
dotnet test Yala.slnx
dotnet run --project src/Yala.Api
```

The API listens on `http://localhost:5080`. `GET /health` returns `{ "status": "ok" }`.

```bash
cd src/yala-web
npm ci
npm test
npm run dev
```

The dev server is `http://localhost:5173`. It proxies `/api` and `/health` to the API.

Host setup and env vars, including the Dev Container in `.devcontainer`: [Local development](docs/guides/local-development.md). The published image: [Self-hosting](docs/guides/self-hosting.md). How tests are written: [Testing](docs/guides/testing.md). What CI runs: [CI](docs/guides/ci.md).

## Rules

- **Small on purpose.** When in doubt, remove UI rather than add it. One filled primary action per screen. Prefer a smaller screen over a new one.
- **Small pull requests.** GitHub Flow. `main` stays releasable. Short-lived branches, one change each. Squash merge, so `main` stays readable. CI must be green before merge.
- **Conventional Commits.** `<type>(<scope>): <short description>`. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`. Scopes: `domain`, `api`, `web`, `mobile`, `infra`, `docs`. A pull request references an issue with `Closes #N`.
- **Never merge** unless Samir merges or clearly asks. Do not merge your own pull request, and do not merge one you were only asked to open.
- **Screenshots.** A pull request that changes the web UI fills in the checklist in [`.github/pull_request_template.md`](.github/pull_request_template.md). That includes light and dark, phone and desktop, 200% text, and screenshots.
- **Docs stay with the behaviour.** Docs are updated when behaviour changes, including an ADR when the change is architectural.

Examples, labels, code rules, docs standards, and the definition of done: [Contributing](docs/guides/contributing.md).

Changes to this file go through a pull request.
