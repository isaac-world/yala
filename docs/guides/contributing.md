# Contributing

Part of the [project instructions](../../AGENTS.md). The short rules (small pull requests, Conventional Commits, never merge, screenshots, and docs updated with behaviour) are in that file. This page is the rest.

## Docs standards

- Docs are Markdown in `docs/`.
- An architecture decision is an ADR: `docs/architecture/adr-NNNN-title.md`.
- Diagrams are Mermaid inside Markdown. No image files for diagrams.
- The index is [docs/architecture/README.md](../architecture/README.md).
- C4 diagrams: [context](../architecture/c4-context.md) and [containers](../architecture/c4-containers.md).

When the project instructions were a single file, they closed with: _Last updated: November 2026. Changes to this file go through a pull request._ Changes to `AGENTS.md` still go through a pull request.

## Git

GitHub Flow. `main` stays releasable. Short-lived branches, one change each.

Conventional Commits:

```
<type>(<scope>): <short description>

Types: feat | fix | docs | test | refactor | chore | ci
Scopes: domain | api | web | mobile | infra | docs

Examples:
feat(api): add entry date-range filter
test(domain): cover a broken streak
docs(docs): describe the SQLite file layout
```

- A pull request references an issue with `Closes #N`.
- Squash merge, so `main` stays readable.
- CI must be green before merge.
- Never merge unless Samir merges or clearly asks. Do not merge your own pull request, and do not merge one you were only asked to open.

Labels used on issues:

| Label | Meaning |
| --- | --- |
| `epic` | Large feature grouping multiple stories |
| `story` | User-facing value, expressed as a user story |
| `task` | Technical unit of work |
| `bdd` | BDD feature file to be written before implementation |
| `backend` | C# / ASP.NET Core backend |
| `frontend` | React web frontend |
| `mobile` | Native Android (Kotlin/Compose) and iOS (Swift/SwiftUI) apps |
| `infra` | Infrastructure, CI/CD, Docker |
| `docs` | Documentation work |

## Code rules

1. Keep the Clean Architecture references in [§6.1](../architecture/stack.md#backend). Domain never references Infrastructure. Application never references Api.
2. No EF Core attributes on domain types. Use configuration classes in Infrastructure.
3. Records for value objects. Classes for entities.
4. Use `Result` for business rule failures. Do not throw those as exceptions.
5. FluentValidation on every API body.
6. UUID v7 everywhere an id is stored or returned. Never sequential integers.
7. Icon kind, stats period, and SMTP security are constants or enums, not scattered strings.
8. React components are functions. Tailwind stays in the component file. No component library.
9. One filled primary action per screen. Prefer a smaller screen over a new one.
10. Later native screens follow the web flow and share no UI code.
11. Every query is scoped to the signed-in user. Persistence mapping stays in Infrastructure.
12. Do not edit Sendify or Lately while working on Yala.

The layer list those references point at is in [Stack](../architecture/stack.md#backend): Domain references nothing. Application references Domain. Infrastructure references Application. Api references Application and Infrastructure.

## Definition of Done

A feature is done when:

- [ ] The Reqnroll feature file was written before the implementation, and its scenarios pass
- [ ] Unit tests pass, and the domain coverage target holds
- [ ] Integration tests cover a happy path and an error path for each new endpoint
- [ ] CI is green (backend format, build, and test; web lint, test, and build; Docker image build once the Dockerfile exists)
- [ ] Docs are updated, including an ADR when the change is architectural
- [ ] No new compiler warnings
- [ ] The pull request contains `Closes #N`
- [ ] Samir has reviewed it. Do not merge unless Samir merges or clearly asks

How the tests are written is in [Testing](testing.md). What CI runs is in [CI](ci.md).
