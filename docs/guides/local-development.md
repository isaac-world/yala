# Local development

Run the API and the web app on the host, or in the Dev Container below. The published image is in [Self-hosting](self-hosting.md). The project instructions are in [AGENTS.md](../../AGENTS.md). How tests are written is in [Testing](testing.md). What CI runs is in [CI](ci.md).

## Requirements

- .NET SDK 10. The version is pinned in `global.json`. A newer 10.0 SDK is accepted.
- Node.js 22.

## Dev Container

`.devcontainer` installs the .NET SDK pinned in `global.json` (10.0.404) and Node.js 22. The web install uses npm. Open the repository in that container. The create step is safe to run again.

When `.env` is missing, that step copies `.env.example` to `.env`. It fills empty local-development values and leaves any value that is already set. An empty `YALA_PUBLIC_URL` becomes `http://localhost:5080`. An empty `YALA_ALLOW_REGISTRATION` becomes `true`. An empty `YALA_JWT_SIGNING_KEY` is generated (32 bytes). It then restores `Yala.slnx`, restores local .NET tools when `.config/dotnet-tools.json` is present, and runs `npm ci` in `src/yala-web`.

Ports 5173 (Vite), 4173 (Vite preview), and 5080 (the API) are forwarded. Use the commands in the sections below. The API applies SQLite migrations when it starts. It reads the process environment, not `.env`, so the container exports `YALA_DB_PATH`, `YALA_PUBLIC_URL`, `YALA_ALLOW_REGISTRATION`, and `YALA_JWT_SIGNING_KEY` into the shell.

## API

From the repository root:

```bash
dotnet restore Yala.slnx
dotnet test Yala.slnx
dotnet run --project src/Yala.Api
```

`dotnet run` uses `src/Yala.Api/Properties/launchSettings.json` and the project directory as its working directory. The API listens on `http://localhost:5080`. `GET /health` returns `{ "status": "ok" }`. Account routes are under `/api/v1/auth`. Track and log type routes are under `/api/v1/tracks` and `/api/v1/log-types`. Entry routes are under `/api/v1/entries`. Statistics are `GET /api/v1/stats`. Export is `GET /api/v1/export`. Import is `POST /api/v1/import`.

The SQLite file defaults to `data/yala.db`, relative to that working directory, so this command creates `src/Yala.Api/data/yala.db`. The first start creates the file and applies migrations. A later start leaves an up-to-date file unchanged. The connection uses WAL mode and foreign keys.

Set `YALA_DB_PATH` to use another file. An absolute path is the right choice in a container (`/data/yala.db`). The API reads variables from the environment. It does not load `.env` itself. Copy `.env.example` to `.env` when you want the names written down, then export the ones you need.

`dotnet run` uses the Development environment, so it starts without `YALA_JWT_SIGNING_KEY` and uses a built-in local signing key. Outside Development the process refuses to start until that key is set and is at least 32 bytes. `YALA_ALLOW_REGISTRATION` defaults to `true`. `YALA_PUBLIC_URL` is the base of password-reset links. Without SMTP, Development writes the reset email, including the link, to the log. Any other environment fails that request and does not log the token. `YALA_PORT` is not read by the API. The account routes are described in [Authentication flow](../architecture/auth-flow.md).

## Web

From `src/yala-web`:

```bash
npm ci
npm test
npm run dev
```

The dev server is `http://localhost:5173`. It proxies `/api` and `/health` to `http://localhost:5080`. `npm run lint` runs oxlint. `npm run build` checks that generated theme files are current, typechecks, and builds the production bundle. Those are the same commands CI runs.

Sign in and the calendar opens on the remembered tracks for this month, or the default track when nothing is stored. Weeks start on Monday. The top bar switches track. All is the first checkbox, then the tracks, including when there is only one. Checking All clears the tracks. Checking a track clears All. One checked track is that track. Two or more checked tracks show those tracks together. The label is the track name, All, or a count such as 2 tracks. That choice is saved in this browser and is shared with Stats. Unchecking every track selects All. A remembered track that was deleted is dropped, and the default track opens when none of the remembered tracks remain. The bar also shows the mark, the wordmark, a select-style track picker, and an account avatar with initials. The account menu has the email, Settings, Theme (Quiet Iris / Dusk Plum), Mode (Light / Dark / System), and Sign out. Theme and Mode apply at once on this device. Previous and next month chevrons flank Today above the calendar. A horizontal swipe does the same. Leading and trailing cells show the neighbour months in muted text, and those days can be opened. From 1280px the calendar shows three equal-height month cards side by side, with Previous / Next / Today centered above them and Log today at the top right. Log today opens the current day. On a phone the day sheet is a bottom sheet. From 1024px it is a centered dialog. Tap a day to add an entry (pick a log type pill, then an optional note and an optional Until date), edit one, or delete one. Until is only on the add form. An empty Until logs that day. A filled Until logs each day through that date, and the sheet says when some days were skipped. Deleting an entry in a range asks for that day or the whole range. The rules are in [Requirements](../requirements.md#main-page-and-statistics) and [Entries](../architecture/entries.md). A day shows the emoji alone. A log type with no icon, or with letters, is a colored dot alone. The day never shows both. At most three markers, then +N. In All, or when several tracks are checked, markers follow track position, then log type position. The day lists entries under each track name, and the log type picker does the same, so a new entry still belongs to the track of the type you pick. A date is a calendar day, `YYYY-MM-DD`. Today is the browser's local date, with no time zone shift.

The Types tab (`/types`) lists tracks and opens each track's log types. From 1024px both lists sit side by side, and `/types` opens the first track. A phone shows the track list, then the log types, with a back link. A new account already has one track, named My Track. A track with no log types points back to that tab from the calendar. Creating or editing a log type includes Show streaks, on by default. Turn it off when you only want days since, such as changing a filter.

The Stats tab (`/stats`) summarizes the chosen tracks. All, and a checked set of tracks, shows each log type with its track (List uses a Track badge column; Grid keeps track headings) and does not add a combined total. Month, year, and all time change the count. Previous and next sit with the period heading and move a month or a year. List is the default flat table (Type, Entries, Last logged, Streak, plus Track when needed), with sorting and a type filter; Grid shows compact cards. This browser remembers that layout. Tapping a row or card opens a read-only overview of that log type's entries and the gaps between them for the active period, with a toggle to All time. The page sends the browser's local date as `today`. Days since reads Today, Yesterday, or a number of days ago. On Grid, when that figure is a number of days, the unit sits under the number. A log type with an emoji shows the emoji and no color swatch. A log type with Show streaks off still shows its entry count in List; Grid keeps days since as the large figure and a muted count. A track with nothing logged points back to the calendar.

Settings (`/settings`) holds the account and data side by side on a wide screen. Export downloads one JSON file. Import asks before it replaces every track, log type, and entry. A file the server rejects is shown on that dialog, and the current data stays as it is. Appearance (theme and mode) lives in the account menu.

`design/tokens.json` is the source of the colors, type, and motion. From `src/yala-web`, `npm run tokens` writes `src/generated/tokens.css`, `src/generated/themes.ts`, and the theme boot block in `index.html`. `npm run tokens:check` fails when those files are stale. Do not edit the generated files by hand.
