# Self-hosting

This is the planned outline. The Compose file, the image, and the finished guide are not written yet ([#62](https://github.com/isaac-world/yala/issues/62), [#66](https://github.com/isaac-world/yala/issues/66), [#68](https://github.com/isaac-world/yala/issues/68)).

v1 is one `docker-compose.yml`, one app container, one SQLite file on a named volume, and one `.env` file. The container serves the API at `/api/v1` and the built web app. Idle memory should stay around 150 MB.

Where the image is published is open ([#77](https://github.com/isaac-world/yala/issues/77)). Until that is decided, CI only builds the image. It does not push it.

## Settings

Every setting uses the `YALA_` prefix and lives in `.env`. `.env.example` lists them with comments and empty secrets. The API reads the database path and the account settings below. `YALA_PORT` is still only for Compose. Compose wiring is still [#66](https://github.com/isaac-world/yala/issues/66). How the account routes behave is in [Authentication flow](../architecture/auth-flow.md).

| Setting | Purpose |
| --- | --- |
| `YALA_DB_PATH` | SQLite file. Default `data/yala.db`. The container uses `/data/yala.db` on the `yala_data` volume. |
| `YALA_JWT_SIGNING_KEY` | HS256 key for access tokens. At least 32 bytes. Required outside Development. The app refuses to start without it. Development uses a built-in local key when this is unset. |
| `YALA_PUBLIC_URL` | Public base URL. Password-reset links are `{url}/reset-password?token=...`. |
| `YALA_ALLOW_REGISTRATION` | `true` (default) or `false`. Registration stays open while no user exists, even when this is `false`. |
| `YALA_PORT` | Host port published by Compose. |
| `YALA_SMTP_HOST` | SMTP server. Optional. Without it, password reset cannot send mail. |
| `YALA_SMTP_PORT` | SMTP port. |
| `YALA_SMTP_USERNAME` | SMTP username. |
| `YALA_SMTP_PASSWORD` | SMTP password. |
| `YALA_SMTP_FROM` | From address on the reset email. |
| `YALA_SMTP_SECURITY` | `none`, `starttls`, or `tls`. Empty means `starttls`. |

Outside Development, a missing SMTP setup fails the reset request closed. It does not stop the app, and it does not write the reset token to the log ([#26](https://github.com/isaac-world/yala/issues/26)).

## First start

`.env.example` is in the repository. These steps still cannot be followed until [#66](https://github.com/isaac-world/yala/issues/66) adds `docker-compose.yml`. Running the API and the web app without Docker is in [Local development](local-development.md).

1. Copy `.env.example` to `.env`.
2. Set `YALA_JWT_SIGNING_KEY` and `YALA_PUBLIC_URL`. Fill in SMTP if people should be able to reset passwords.
3. Run `docker compose up -d`.
4. Open the site and register the first account. That account gets a default track named "My Track".
5. When everyone has an account, set `YALA_ALLOW_REGISTRATION=false` and start the container again.

The planned Compose service is named `yala`, with `restart: unless-stopped`, `env_file: .env`, and a volume `yala_data:/data`. A health check calls `/health`.

## HTTPS

Yala does not terminate TLS. Put any reverse proxy in front of the container and proxy to `YALA_PORT`.

Forward the original scheme, host, and client address (`X-Forwarded-Proto`, `X-Forwarded-Host`, `X-Forwarded-For`). The app trusts those forwarded headers so reset links use `https`. Set `YALA_PUBLIC_URL` to the public `https` origin.

Short Caddy and nginx examples belong in the finished guide ([#68](https://github.com/isaac-world/yala/issues/68)), not here.

## Upgrades

Migrations run on startup in every environment ([ADR 0001](../architecture/adr-0001-sqlite.md)).

1. Back up first. See below.
2. Pull or rebuild the image, then `docker compose up -d`.
3. The named volume keeps the SQLite file. Confirm `/health` before you delete the old image.

## Backups

How self-hosters should back up SQLite is open ([#75](https://github.com/isaac-world/yala/issues/75)). Do not close that issue by guessing.

The options on the issue are: document a manual copy (stop the container and copy the volume, or `sqlite3 .backup` on the running file), add a backup endpoint or schedule inside the app, or rely on JSON export. Samir decides.

Until then, use one of these:

- Stop the container and copy the `yala_data` volume.
- Use JSON export (`GET /api/v1/export`), which downloads that user's tracks, log types, and entries. It does not include the password hash or tokens. See [Export and import](../api/export-import.md).

Take a backup before every upgrade.
