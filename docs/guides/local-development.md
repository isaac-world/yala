# Local development

Run the API and the web app on the host. Docker Compose is not part of this setup ([#66](https://github.com/isaac-world/yala/issues/66)).

## Requirements

- .NET SDK 10. The version is pinned in `global.json`. A newer 10.0 SDK is accepted.
- Node.js 22.

## API

From the repository root:

```bash
dotnet restore Yala.slnx
dotnet test Yala.slnx
dotnet run --project src/Yala.Api
```

`dotnet run` uses `src/Yala.Api/Properties/launchSettings.json` and the project directory as its working directory. The API listens on `http://localhost:5080`. `GET /health` returns `{ "status": "ok" }`. Routes for later features hang off `/api/v1`.

The SQLite file defaults to `data/yala.db`, relative to that working directory, so this command creates `src/Yala.Api/data/yala.db`. The first start creates the file and applies migrations. A later start leaves an up-to-date file unchanged. The connection uses WAL mode and foreign keys.

Set `YALA_DB_PATH` to use another file. An absolute path is the right choice in a container (`/data/yala.db`). The API reads the variable from the environment. It does not load `.env` itself. Copy `.env.example` to `.env` when you want the names written down, then export the ones you need. The other `YALA_` names in that file are not read yet.

## Web

From `src/yala-web`:

```bash
npm ci
npm test
npm run dev
```

The dev server is `http://localhost:5173`. It proxies `/api` and `/health` to `http://localhost:5080`. `npm run lint` runs oxlint. `npm run build` checks that generated theme files are current, typechecks, and builds the production bundle. Those are the same commands CI runs.

`design/tokens.json` is the source of the colors, type, and motion. From `src/yala-web`, `npm run tokens` writes `src/generated/tokens.css`, `src/generated/themes.ts`, and the theme boot block in `index.html`. `npm run tokens:check` fails when those files are stale. Do not edit the generated files by hand.
