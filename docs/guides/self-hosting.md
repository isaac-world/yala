# Self-hosting

Quick start is below. The finished guide, including reverse-proxy examples, is still [#68](https://github.com/isaac-world/yala/issues/68). Where the image is published is still open ([#77](https://github.com/isaac-world/yala/issues/77)). Until that is decided, build locally. CI builds the image and does not push it.

v1 is one `docker-compose.yml`, one app container, one SQLite file, and one `.env` file. The container serves the API at `/api/v1` and the built web app. Idle memory should stay around 150 MB.

## Settings

Every setting uses the `YALA_` prefix and lives in `.env`. `.env.example` lists them with comments and empty secrets. The API reads the database path and the account settings below. `YALA_PORT`, `YALA_DATA_DIR`, `PUID`, and `PGID` are for Compose. How the account routes behave is in [Authentication flow](../architecture/auth-flow.md).

| Setting | Purpose |
| --- | --- |
| `YALA_DB_PATH` | SQLite file. Default `data/yala.db` for `dotnet run`. Compose sets `/data/yala.db`. |
| `YALA_JWT_SIGNING_KEY` | HS256 key for access tokens. At least 32 bytes. Required outside Development. The app refuses to start without it. Development uses a built-in local key when this is unset. |
| `YALA_PUBLIC_URL` | Public base URL. Password-reset links are `{url}/reset-password?token=...`. |
| `YALA_ALLOW_REGISTRATION` | `true` (default) or `false`. Registration stays open while no user exists, even when this is `false`. |
| `YALA_PORT` | Host port published by Compose. The process inside the container listens on 8080. |
| `YALA_DATA_DIR` | Compose only. Default `yala_data`, a named volume. Set `./yala-data` to bind-mount one host folder. `yala.db`, `yala.db-wal`, and `yala.db-shm` all live there. |
| `PUID` | User id the app runs as. Default `1654`. For a bind mount, set the owner of that folder. Must not be `0`. |
| `PGID` | Group id the app runs as. Default `1654`. |
| `YALA_SMTP_HOST` | SMTP server. Optional. Without it, password reset cannot send mail. |
| `YALA_SMTP_PORT` | SMTP port. |
| `YALA_SMTP_USERNAME` | SMTP username. |
| `YALA_SMTP_PASSWORD` | SMTP password. |
| `YALA_SMTP_FROM` | From address on the reset email. |
| `YALA_SMTP_SECURITY` | `none`, `starttls`, or `tls`. Empty means `starttls`. |

Outside Development, a missing SMTP setup fails the reset request closed. It does not stop the app, and it does not write the reset token to the log ([#26](https://github.com/isaac-world/yala/issues/26)).

## First start

Running the API and the web app without Docker is in [Local development](local-development.md).

1. Copy `.env.example` to `.env`.
2. Set `YALA_JWT_SIGNING_KEY` to at least 32 bytes. Set `YALA_PUBLIC_URL` to the origin people use, such as `http://localhost:8080` for a local trial. Fill in SMTP if people should be able to reset passwords.
3. Run `docker compose up -d`. The first start builds the image. Compose sets `YALA_DB_PATH=/data/yala.db` and runs as Production.
4. Open `http://localhost:8080` (or `YALA_PORT`) and register the first account. That account gets a default track named "My Track".
5. When everyone has an account, set `YALA_ALLOW_REGISTRATION=false` and run `docker compose up -d` again.

The Compose service is named `yala`, with `restart: unless-stopped` and `env_file: .env`. Data goes to the named volume `yala_data` unless `YALA_DATA_DIR` is a host path such as `./yala-data`. A health check calls `/health`.

The app does not run as root. On startup the container is root only long enough to give `/data` to `PUID`:`PGID` (default `1654`:`1654`), including `yala.db`, `yala.db-wal`, and `yala.db-shm`. For a bind mount, set `PUID` and `PGID` to the account that should own that folder.

## HTTPS

Yala does not terminate TLS. Put any reverse proxy in front of the container and proxy to `YALA_PORT`.

Forward the original scheme, host, and client address (`X-Forwarded-Proto`, `X-Forwarded-Host`, `X-Forwarded-For`). The app trusts those forwarded headers so reset links use `https`. Set `YALA_PUBLIC_URL` to the public `https` origin.

Short Caddy and nginx examples belong in the finished guide ([#68](https://github.com/isaac-world/yala/issues/68)), not here.

## Upgrades

Migrations run on startup in every environment ([ADR 0001](../architecture/adr-0001-sqlite.md)).

1. Back up first. See below.
2. Rebuild with `docker compose up -d --build`. Pulling a published image waits on [#77](https://github.com/isaac-world/yala/issues/77).
3. The data mount keeps the SQLite file. Confirm `/health` before you delete the old image.

## Backups

Set `YALA_DATA_DIR=./yala-data` so the database is one folder on the host. That folder holds `yala.db`, `yala.db-wal`, and `yala.db-shm`. Keep those three files together.

1. `docker compose stop`
2. Copy the whole `yala-data` folder, or take a snapshot of it.
3. `docker compose start`

A Btrfs or ZFS snapshot of that folder is fine while Yala is running. A plain file copy is not, because SQLite can be writing during the copy.

To copy while Yala is running, use SQLite's own backup command. Inside the container the file is `/data/yala.db`:

```bash
sqlite3 /data/yala.db ".backup /data/backup.db"
```

On the host, the same command is `sqlite3 ./yala-data/yala.db ".backup ./yala-backup.db"`. The image does not include the `sqlite3` program.

To restore a folder copy: `docker compose stop`, replace the `yala-data` folder, then `docker compose start`.

JSON export (`GET /api/v1/export`) is an extra portable copy of that user's tracks, log types, and entries. It does not include the password hash or tokens. See [Export and import](../api/export-import.md).

Take a backup before every upgrade.
