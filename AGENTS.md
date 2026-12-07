# Yala — Project Instructions

> This file governs how the AI assistant behaves across the entire Yala project. Read it fully before making any suggestion, generating any code, or proposing any architecture decision.

**Small on purpose: when in doubt, remove UI rather than add it.**

---

## 1. Overview

**Yala** is a small logging app. You tap a day, pick what happened, and optionally add a short note. It shows counts, how many days since the last time, and streaks. It is not a to-do app. There are no tasks, reminders, or due dates.

Yala adds:

- A responsive web UI (phones and desktop)
- Email registration and a forgot-password email
- Native Android and iOS apps after v1
- A self-hosting setup: one container, one SQLite file, one `.env`

v1 is the web app plus that self-hosting setup ([#7](https://github.com/isaac-world/yala/issues/7), [#8](https://github.com/isaac-world/yala/issues/8)). Android ([#9](https://github.com/isaac-world/yala/issues/9)) comes after v1. iOS ([#10](https://github.com/isaac-world/yala/issues/10)) comes after Android.

This repository is Yala only. Do not change the Sendify or Lately repositories.

The license is the MIT License. The product name is still open ([#76](https://github.com/isaac-world/yala/issues/76)). Do not close that issue by picking a name.

---

## 2. Roles

Two roles. No admin screens in v1.

| Role | Who | What they do |
| --- | --- | --- |
| **User** | A person with an account | Logs entries, manages tracks and log types, looks at stats, exports and imports their own data |
| **Self-hoster** | The person who runs the server | Sets `.env`, starts Compose, closes registration, puts a reverse proxy in front for HTTPS. No in-app admin UI |

A user only ever sees and changes their own data. Another user's id returns 404.

---

## 3. Domain language

Use these terms in code, tests, docs, and conversation.

| Term | Meaning |
| --- | --- |
| `User` | An account. Email (trimmed, stored lowercase, unique) and a password hash |
| `Track` | A group of log types that belong to one user. Name is 1 to 100 characters. Has a position |
| Default track | The one track that opens first. Exactly one per user. Registration creates it and names it "My Track" |
| `LogType` | One kind of thing you can log inside a track. Name (1 to 100 characters), color (a palette key: sage, lilac, amber, slate, lake, clay, rose, or olive), optional icon, a position, and `trackStreaks` (default true) |
| Icon | Optional. None, one emoji, or one or two letters or digits. Kind is `none`, `emoji`, or `text` |
| `Entry` | A record that a log type happened on a calendar date. No time zone. Several entries on one day are allowed, including several of the same type. Past and future dates are allowed |
| `EntryNote` | Optional text on an entry. Trimmed. A blank note counts as no note and is stored as null ([#36](https://github.com/isaac-world/yala/issues/36), [#41](https://github.com/isaac-world/yala/issues/41)). At most 280 characters |
| `Streak` | A run of consecutive calendar days with at least one entry of that log type. Several entries on one day count as one day |
| `TrackStreaks` | Whether that log type keeps streaks. Default true. When false, current and longest streaks are empty. Count, last date, and days since still apply. A filter change is the kind of log type that turns this off |
| `CurrentStreak` | The streak that is alive when the last entry is today or yesterday. Otherwise it is 0. Empty when `trackStreaks` is false |
| `LongestStreak` | The longest streak in the whole history of that log type, using entries on or before `today`. Empty when `trackStreaks` is false |
| `DaysSinceLast` | The client's `today` minus the last entry date. Empty when there is no entry. Uses the whole history, not only the selected period. The last date is the latest entry on or before `today`. A future entry does not count as the last date |

Weeks start on Monday. The client sends `today`. The server never applies a time zone.

---

## 4. Functional requirements v1

Issues [#2](https://github.com/isaac-world/yala/issues/2) through [#8](https://github.com/isaac-world/yala/issues/8) are the source for this section. Endpoints live under `/api/v1`.

### 4.1 Accounts

[#17](https://github.com/isaac-world/yala/issues/17), [#18](https://github.com/isaac-world/yala/issues/18), [#19](https://github.com/isaac-world/yala/issues/19), [#20](https://github.com/isaac-world/yala/issues/20), [#21](https://github.com/isaac-world/yala/issues/21)

- Register, sign in, and sign out with email and password.
- A new account is signed in and gets a default track named "My Track".
- Password is 8 to 128 characters and is stored only as a hash.
- An email that is already registered returns a clear error. Wrong email and wrong password both return the same 401.
- Forgot password sends a reset link by SMTP. The response is the same whether or not the email is registered. The token is hashed, single use, and short-lived. A successful reset revokes every session.
- When SMTP is not configured, Development writes the email (with the link) to the log. Any other environment fails closed and does not log the token.
- Change password requires the current password (wrong password returns 403). The new password must differ. Other sessions are signed out. The current session gets new tokens.
- `YALA_ALLOW_REGISTRATION=false` closes registration. It stays open while no user exists. The web app reads `GET /api/v1/auth/status`.
- Sign-in, registration, and forgot-password are rate limited.
- Access tokens are short-lived JWTs. Refresh tokens rotate. Reusing an old refresh token revokes all of that user's sessions.

Auth routes ([#27](https://github.com/isaac-world/yala/issues/27)): `GET /api/v1/auth/status`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/password`, `POST /api/v1/auth/password/forgot`, `POST /api/v1/auth/password/reset`.

### 4.2 Tracks

[#29](https://github.com/isaac-world/yala/issues/29), [#30](https://github.com/isaac-world/yala/issues/30)

- Create, rename, reorder, and delete tracks. New tracks are added last. A reorder lists every track exactly once.
- Exactly one default track. Making one the default clears the previous one in the same transaction. Unsetting the default directly is rejected (422).
- The only remaining track cannot be deleted (409). Deleting the default track promotes the next track by position.
- Deleting a track deletes its log types and entries. The API provides counts so the confirm dialog can show them.

### 4.3 Log types

[#31](https://github.com/isaac-world/yala/issues/31)

- Per track: name, color, optional icon, position, and `trackStreaks` (default true). Create, edit, reorder, delete.
- The list includes each log type's entry count.
- Deleting a log type deletes its entries. The count is available for the confirm dialog.
- The color is a palette key from `design/tokens.json`, not a hex ([ADR 0004](docs/architecture/adr-0004-log-type-color-keys.md), [#55](https://github.com/isaac-world/yala/issues/55)). On the web, each theme and mode maps the key to a color.

### 4.4 Entries

[#36](https://github.com/isaac-world/yala/issues/36), [#37](https://github.com/isaac-world/yala/issues/37), [#38](https://github.com/isaac-world/yala/issues/38)

- Create, read, edit, and delete. Fields: log type, calendar date (`YYYY-MM-DD`), optional note.
- An entry can move to another date, note, or log type. The new log type must be in the same track (422 otherwise).
- List by an inclusive date range, optional tracks, and an optional log type. Sorted by date, then by creation time. Omit `trackId` to list every track of that user. One `trackId` stays that track. Repeat `trackId` to combine those checked tracks. The 366-day cap stays.

### 4.5 Main page and statistics

[#54](https://github.com/isaac-world/yala/issues/54), [#43](https://github.com/isaac-world/yala/issues/43), [#44](https://github.com/isaac-world/yala/issues/44), [#45](https://github.com/isaac-world/yala/issues/45)

- The main page is a month calendar. Weeks start on Monday. The top bar switches track. All is the first option, then the tracks in position order, including when there is only one track. The choice is remembered in this browser. A first visit opens the default track. A remembered track that was deleted falls back to the default track. Previous month, next month, and a Today button.
- Tap a day, pick a log type, add an optional note, save. Each day shows one marker per logged type: the emoji when the icon is an emoji, otherwise a colored dot. More than three markers show three and +N. In All, markers come from every track, in track position then log type position. The day lists entries under track name headers, and the log type picker groups types under those headers. A new entry uses the track of the chosen log type.
- Stats are per log type: count for the month, the year, or all time; last date; days since; current streak; longest streak. Every log type is listed, including zeros. The client sends `today`. A log type with `trackStreaks` false still returns count, last date, and days since, and returns the two streak fields empty. In All, the same rows are grouped under track headers. There is no combined total.
- `GET /api/v1/stats` takes optional repeated `trackId` values, `period` (`month`, `year`, or `all`), `ref`, and a required `today`. `ref` defaults to `today` ([#48](https://github.com/isaac-world/yala/issues/48)). Omit `trackId` to list every log type the user owns. Repeat `trackId` to combine those checked tracks. The top-level `trackId` is null unless exactly one `trackId` was sent, and each item includes `trackId` and `trackName`. There are no combined totals.

### 4.6 Export and import

[#49](https://github.com/isaac-world/yala/issues/49), [#50](https://github.com/isaac-world/yala/issues/50)

- Export is one versioned JSON document (`version: 1` plus `exportedAt`) of that user's tracks, log types, and entries, in order. It has no internal ids and no account data (email, password hash, or tokens). Each log type includes `trackStreaks`. The document is described in [Export and import](docs/api/export-import.md).
- Import validates the whole document first, including the version, exactly one default track, the log types, and the entries ([#50](https://github.com/isaac-world/yala/issues/50)). If anything is invalid, nothing changes, and the error says what is wrong.
- A valid import replaces all of that user's tracks, log types, and entries in one transaction. The web app asks for confirmation before it sends the file.

### 4.7 Web app behaviour

[#7](https://github.com/isaac-world/yala/issues/7), [#53](https://github.com/isaac-world/yala/issues/53), [#61](https://github.com/isaac-world/yala/issues/61)

- Every screen works at about 390px and 1280px wide. Touch targets are at least 44px on the web, and at least 48dp on Android later. An icon button has a visible label.
- English only. Light and dark appearance, switched at runtime. See [UI and UX](#64-ui-and-ux).
- Destructive actions (delete entry, log type, track, and import) go through one confirm dialog that states the counts. Cancel is the default focus.
- Every list has loading, empty, and error states.

---

## 5. Out of scope

Do not add these in v1:

- Reminders and notifications
- Sharing, social features, or multiple people collaborating on one track
- Tasks, to-dos, or habits with a schedule
- Payments or accounts beyond email and password
- A third-party component library
- Languages other than English
- Admin screens
- .NET MAUI, or any shared UI between web, Android, and iOS
- PostgreSQL, or a second container

Android and iOS are real later phases. They are not part of v1.

---

## 6. Tech stack

### 6.1 Backend

- .NET 10. Clean Architecture: Domain, Application, Infrastructure, Api.
- Minimal API endpoints under `/api/v1`. `GET /health` returns `{ "status": "ok" }`.
- FluentValidation on every request body. Business failures use a `Result` pattern and map to 404, 409, or 422. They are not exceptions.
- UUID v7 ids. Never sequential integers.
- Central package management (`Directory.Packages.props`). `Directory.Build.props` turns on nullable and warnings as errors. `global.json` pins the .NET 10 SDK.
- EF Core with the SQLite provider. One database file on a Docker volume. See [ADR 0001](docs/architecture/adr-0001-sqlite.md).
- Migrations are applied automatically at startup in every environment. WAL mode and foreign keys are on.
- Passwords are hashed with ASP.NET Core `PasswordHasher<T>` behind an `IPasswordHasher` port. Do not take a dependency on the rest of ASP.NET Identity. See [ADR 0002](docs/architecture/adr-0002-auth-email-password.md).
- Short-lived JWT access token (HS256, 15 minutes, `YALA_JWT_SIGNING_KEY`) and rotating refresh tokens (32 random bytes, stored as a SHA-256 hash, 30 days) with reuse detection.
- The process refuses to start outside Development when `YALA_JWT_SIGNING_KEY` is missing.

Layer references: Domain references nothing. Application references Domain. Infrastructure references Application. Api references Application and Infrastructure.

### 6.2 Web

- React 19, TypeScript, Vite, Tailwind CSS 4 (`@tailwindcss/vite`).
- TanStack Query for server state, Zustand for client state, react-router for routes.
- oxlint (`npm run lint`). Vitest, Testing Library, and jsdom (`npm test`).
- Visual design uses the semantic tokens in `design/tokens.json`. See [UI and UX](#64-ui-and-ux).
- The dev server proxies `/api` and `/health` to the local API. Production is same-origin: the API serves the built files. No CORS configuration is required in production.
- Access token in memory. Refresh token persisted so a reload stays signed in.

### 6.3 Native apps, after v1

Not MAUI. Each app keeps its own models aligned with `/api/v1`. No shared UI code.

1. Android: Kotlin and Jetpack Compose ([#71](https://github.com/isaac-world/yala/issues/71)), after the web app is released.
2. iOS: Swift and SwiftUI ([#74](https://github.com/isaac-world/yala/issues/74)), after Android.

### 6.4 UI and UX

The visual rules live in [docs/design/README.md](docs/design/README.md). Token roles and the generator live in [docs/design/tokens.md](docs/design/tokens.md). The decision is [ADR 0003](docs/architecture/adr-0003-design-tokens-and-themes.md).

- `design/tokens.json` is the source of truth. Components use the generated semantic tokens. Do not put raw hex, raw px, or raw durations in a component.
- A theme is data. Add it to the token file and regenerate. Do not branch components on a theme id.
- Quiet Iris is the default. Dark values are their own colors, not an inversion of light.
- The calendar day is the hero. Tap a day, pick a log type, add an optional note, and save. Today is an accent ring, so the filled button on the calendar is "Log today".
- A pull request that changes the web UI fills in the checklist in [.github/pull_request_template.md](.github/pull_request_template.md). That includes light and dark, phone and desktop, 200% text, and screenshots.
- Do not copy code, colors, fonts, or assets from Absorb or any other GPL or unlicensed source. Ideas from those apps are fine. The implementation is ours.

---

## 7. Repo structure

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
│   ├── architecture/
│   ├── design/
│   └── guides/
├── docker-compose.yml       # one service, pulls smrsgv/yala
├── docker-compose.build.yml # build this checkout
├── .env.example
├── Yala.slnx
└── README.md
```

---

## 8. BDD & testing

- Write a Reqnroll `.feature` file before each use case. Feature files live in `tests/Yala.Application.Tests/Features/`.
- Given / When / Then. Keep "And" chains short.
- Unit tests: xUnit, NSubstitute, FluentAssertions. Name tests `Method_State_Expected`.
- Domain coverage target is 100% ([#33](https://github.com/isaac-world/yala/issues/33), [#47](https://github.com/isaac-world/yala/issues/47)).
- API integration tests use `WebApplicationFactory<Program>` and a temporary SQLite file ([#28](https://github.com/isaac-world/yala/issues/28)). Every endpoint needs a happy path and an error path.
- Web tests use Vitest and Testing Library.

Planned feature files:

| File | Issue |
| --- | --- |
| `Features/Auth/Registration.feature` | [#22](https://github.com/isaac-world/yala/issues/22) |
| `Features/Auth/PasswordReset.feature` | [#23](https://github.com/isaac-world/yala/issues/23) |
| `Features/Tracks/TracksAndLogTypes.feature` | [#32](https://github.com/isaac-world/yala/issues/32) |
| `Features/Entries/LoggingEntries.feature` | [#39](https://github.com/isaac-world/yala/issues/39) |
| `Features/Entries/AllTracksView.feature` | [#145](https://github.com/isaac-world/yala/issues/145) |
| `Features/Statistics/Statistics.feature` | [#46](https://github.com/isaac-world/yala/issues/46) |
| `Features/Data/ExportImport.feature` | [#51](https://github.com/isaac-world/yala/issues/51) |

---

## 9. Docs standards

- Docs are Markdown in `docs/`.
- An architecture decision is an ADR: `docs/architecture/adr-NNNN-title.md`.
- Diagrams are Mermaid inside Markdown. No image files for diagrams.
- The index is [docs/architecture/README.md](docs/architecture/README.md).
- C4 diagrams: [context](docs/architecture/c4-context.md) and [containers](docs/architecture/c4-containers.md).

---

## 10. CI/CD

GitHub Actions on pull requests to `main` ([#15](https://github.com/isaac-world/yala/issues/15), [#67](https://github.com/isaac-world/yala/issues/67)):

| Job | What it runs |
| --- | --- |
| Backend | `dotnet format --verify-no-changes`, Release build, `dotnet test` (xUnit, Reqnroll, API integration tests) |
| Web | `npm ci`, `npm run tokens:check`, `npm run lint`, `npm test`, `npm run build` on Node 22 |
| Docker | On a pull request, build `linux/amd64` and `linux/arm64` and do not push. On a push to `main`, push `smrsgv/yala:latest` and `smrsgv/yala:sha-<short>`. On a `v*.*.*` tag, push the semver tags. |

`permissions: contents: read` on the pull-request workflow. The Docker workflow also sets `actions: write` for the build cache. Cancel older runs in the same concurrency group. `.github/workflows/pr.yml` runs the backend and web jobs. `.github/workflows/docker.yml` builds and publishes the image ([#67](https://github.com/isaac-world/yala/issues/67), [#77](https://github.com/isaac-world/yala/issues/77)).

The image is `smrsgv/yala` on Docker Hub ([ADR 0005](docs/architecture/adr-0005-docker-hub-image.md)). Pull requests do not log in and do not read the Docker Hub secrets. There is no deploy workflow.

---

## 11. Git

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

---

## 12. Roadmap

Build in this order. v1 is phases 1–8. Phases 9 and 10 are after v1.

| Phase | Epic | v1 | Outcome |
| --- | --- | --- | --- |
| 1 | [#1](https://github.com/isaac-world/yala/issues/1) Project foundation | Yes | Solution, web scaffold, SQLite, CI, these docs. Children [#11](https://github.com/isaac-world/yala/issues/11)–[#16](https://github.com/isaac-world/yala/issues/16). The name stays open ([#76](https://github.com/isaac-world/yala/issues/76)). The license is the MIT License. |
| 2 | [#2](https://github.com/isaac-world/yala/issues/2) Authentication and accounts | Yes | Register, sign in, reset, sessions. Children [#17](https://github.com/isaac-world/yala/issues/17)–[#28](https://github.com/isaac-world/yala/issues/28) |
| 3 | [#3](https://github.com/isaac-world/yala/issues/3) Tracks and log types | Yes | Children [#29](https://github.com/isaac-world/yala/issues/29)–[#35](https://github.com/isaac-world/yala/issues/35) |
| 4 | [#4](https://github.com/isaac-world/yala/issues/4) Entries and calendar | Yes | Children [#36](https://github.com/isaac-world/yala/issues/36)–[#42](https://github.com/isaac-world/yala/issues/42) |
| 5 | [#5](https://github.com/isaac-world/yala/issues/5) Statistics | Yes | Children [#43](https://github.com/isaac-world/yala/issues/43)–[#48](https://github.com/isaac-world/yala/issues/48) |
| 6 | [#6](https://github.com/isaac-world/yala/issues/6) Export and import | Yes | Children [#49](https://github.com/isaac-world/yala/issues/49)–[#52](https://github.com/isaac-world/yala/issues/52) |
| 7 | [#7](https://github.com/isaac-world/yala/issues/7) Web frontend | Yes | The v1 UI. Children [#53](https://github.com/isaac-world/yala/issues/53)–[#61](https://github.com/isaac-world/yala/issues/61) |
| 8 | [#8](https://github.com/isaac-world/yala/issues/8) Self-hosting and release | Yes | One container. Children [#62](https://github.com/isaac-world/yala/issues/62)–[#68](https://github.com/isaac-world/yala/issues/68). Backup and the install guide are in [Self-hosting](docs/guides/self-hosting.md). The image is `smrsgv/yala` on Docker Hub ([#77](https://github.com/isaac-world/yala/issues/77)) |
| 9 | [#9](https://github.com/isaac-world/yala/issues/9) Android | No | After v1. Children [#69](https://github.com/isaac-world/yala/issues/69)–[#71](https://github.com/isaac-world/yala/issues/71) |
| 10 | [#10](https://github.com/isaac-world/yala/issues/10) iOS | No | After Android. Children [#72](https://github.com/isaac-world/yala/issues/72)–[#74](https://github.com/isaac-world/yala/issues/74) |

---

## 13. Code rules

1. Keep the Clean Architecture references in §6.1. Domain never references Infrastructure. Application never references Api.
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

---

## 14. Security baseline

- Passwords are hashed with `PasswordHasher<T>`. Never log a password, a refresh token, or a reset token outside the Development email fallback.
- Access tokens last 15 minutes. Refresh tokens last 30 days, are stored as hashes, and rotate. Reuse revokes every session of that user.
- Rate limit sign-in, registration, and forgot-password.
- Forgot-password and a bad sign-in do not reveal whether the email exists.
- Reset tokens are hashed, single use, and short-lived. Changing or resetting a password signs out other sessions.
- Outside Development the process refuses to start without `YALA_JWT_SIGNING_KEY`.
- Missing SMTP fails password reset closed outside Development. It does not stop the app.
- Everything except `/health` and `/api/v1/auth/*` requires a signed-in user.
- A user cannot read or change another user's rows. Those ids return 404.
- HTTPS is the reverse proxy's job. The app trusts forwarded headers. See the [self-hosting guide](docs/guides/self-hosting.md).
- Registration can be closed with `YALA_ALLOW_REGISTRATION`. It stays open while the user table is empty.

---

## 15. Self-hosting & cost

Yala should be cheap to run. No paid hosted database and no extra containers.

- One `docker-compose.yml`.
- One app container. It serves `/api/v1` and the built web app.
- One SQLite file. Compose stores it on the named volume `yala_data`, or in a host folder when `YALA_DATA_DIR` is set. The usual NAS layout is `./yala-data`.
- One `.env`. Every setting uses the `YALA_` prefix: `YALA_DB_PATH`, `YALA_JWT_SIGNING_KEY`, `YALA_PUBLIC_URL`, `YALA_ALLOW_REGISTRATION`, `YALA_PORT`, `YALA_DATA_DIR`, `YALA_SMTP_HOST`, `YALA_SMTP_PORT`, `YALA_SMTP_USERNAME`, `YALA_SMTP_PASSWORD`, `YALA_SMTP_FROM`, `YALA_SMTP_SECURITY`. `PUID` and `PGID` are the user and group the app runs as.
- The published image is `smrsgv/yala` on Docker Hub. `docker-compose.yml` pulls it. `docker-compose.build.yml` builds this checkout.
- Idle memory target is about 150 MB. Prefer the smaller ASP.NET runtime image and turn server GC off ([#65](https://github.com/isaac-world/yala/issues/65)).
- Any reverse proxy can provide HTTPS.

The first-start steps, the proxy examples, and the backup steps are in [docs/guides/self-hosting.md](docs/guides/self-hosting.md).

---

## 16. Open questions

Track these as issues. Do not close them by guessing, and do not write the answer into the docs as if it were decided.

| Issue | Question |
| --- | --- |
| [#76](https://github.com/isaac-world/yala/issues/76) | Is "Yala" the final name? The license is the MIT License. |

Back up by stopping the container and copying the `YALA_DATA_DIR` folder. The steps are in the [self-hosting guide](docs/guides/self-hosting.md). The image is `smrsgv/yala` on Docker Hub ([ADR 0005](docs/architecture/adr-0005-docker-hub-image.md)).

---

## 17. Definition of Done

A feature is done when:

- [ ] The Reqnroll feature file was written before the implementation, and its scenarios pass
- [ ] Unit tests pass, and the domain coverage target holds
- [ ] Integration tests cover a happy path and an error path for each new endpoint
- [ ] CI is green (backend format, build, and test; web lint, test, and build; Docker image build once the Dockerfile exists)
- [ ] Docs are updated, including an ADR when the change is architectural
- [ ] No new compiler warnings
- [ ] The pull request contains `Closes #N`
- [ ] Samir has reviewed it. Do not merge unless Samir merges or clearly asks

---

_Last updated: November 2026. Changes to this file go through a pull request._
