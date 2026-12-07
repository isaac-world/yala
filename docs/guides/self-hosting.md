# Self-hosting

Yala runs as one container, one SQLite file, and one `.env`. The image is [`smrsgv/yala`](https://hub.docker.com/r/smrsgv/yala) on Docker Hub, for `linux/amd64` and `linux/arm64`. It serves the API at `/api/v1` and the web app. Idle memory should stay around 150 MB.

Running without Docker is in [Local development](local-development.md). Account routes are in [Authentication flow](../architecture/auth-flow.md).

## Cost

Yala should be cheap to run. No paid hosted database and no extra containers.

- One `docker-compose.yml`.
- One app container. It serves `/api/v1` and the built web app.
- One SQLite file. Compose stores it on the named volume `yala_data`, or in a host folder when `YALA_DATA_DIR` is set. The usual NAS layout is `./yala-data`.
- One `.env`. Every setting uses the `YALA_` prefix: `YALA_DB_PATH`, `YALA_JWT_SIGNING_KEY`, `YALA_PUBLIC_URL`, `YALA_ALLOW_REGISTRATION`, `YALA_PORT`, `YALA_DATA_DIR`, `YALA_SMTP_HOST`, `YALA_SMTP_PORT`, `YALA_SMTP_USERNAME`, `YALA_SMTP_PASSWORD`, `YALA_SMTP_FROM`, `YALA_SMTP_SECURITY`. `PUID` and `PGID` are the user and group the app runs as.
- The published image is `smrsgv/yala` on Docker Hub. `docker-compose.yml` pulls it. `docker-compose.build.yml` builds this checkout.
- Idle memory target is about 150 MB. Prefer the smaller ASP.NET runtime image and turn server GC off ([#65](https://github.com/isaac-world/yala/issues/65)).
- Any reverse proxy can provide HTTPS.

The first-start steps, the proxy examples, and the backup steps are in `docs/guides/self-hosting.md`. They are [Install](#install), [HTTPS](#https), and [Backup and restore](#backup-and-restore). The image is `smrsgv/yala` on Docker Hub ([ADR 0005](../architecture/adr-0005-docker-hub-image.md)).

## Requirements

- Docker with Compose v2.
- A machine that runs `linux/amd64` or `linux/arm64` (a PC or an ARM NAS).
- A folder for this app's data. On a NAS, use one folder per app, such as `./yala-data`.
- Optional: an SMTP server, if people should reset passwords by email.
- Optional: a reverse proxy, if the site should be reached over HTTPS.

## Install

Create a directory and save this as `docker-compose.yml`. It matches `docker-compose.yml` in the repository.

```yaml
services:
  yala:
    image: smrsgv/yala:latest
    restart: unless-stopped
    env_file: .env
    environment:
      ASPNETCORE_ENVIRONMENT: Production
      ASPNETCORE_HTTP_PORTS: "8080"
      YALA_DB_PATH: /data/yala.db
      PUID: ${PUID:-1654}
      PGID: ${PGID:-1654}
    ports:
      - "${YALA_PORT:-8080}:8080"
    volumes:
      - ${YALA_DATA_DIR:-yala_data}:/data

volumes:
  yala_data:
```

Save this as `.env` next to it. Generate a signing key with `openssl rand -base64 32`. On a NAS, set `PUID` and `PGID` to the account that should own the data folder (`id -u` and `id -g`).

```env
YALA_JWT_SIGNING_KEY=replace-with-at-least-32-bytes
YALA_PUBLIC_URL=http://localhost:8080
YALA_ALLOW_REGISTRATION=true
YALA_PORT=8080
YALA_DATA_DIR=./yala-data
PUID=1654
PGID=1654
```

A clone of the repository can start from [`.env.example`](../../.env.example) instead of that block. Compose sets `YALA_DB_PATH` to `/data/yala.db`, so the path in `.env.example` is only for `dotnet run`.

```bash
mkdir -p yala-data
docker compose pull && docker compose up -d
```

Open `http://<host>:8080` (the host and `YALA_PORT`). Register the first account. That account gets a default track named "My Track". The password is 8 to 128 characters.

Registration stays open while no account exists, even when `YALA_ALLOW_REGISTRATION=false`. After the accounts you want are created, set `YALA_ALLOW_REGISTRATION=false` and run `docker compose up -d` again.

`latest` follows the main branch. A release tag `v1.2.3` is published as `1.2.3`. The tags `1.2` and `1` move when a later release is published. Pin `1.2.3` in `docker-compose.yml` for a fixed version. Each main build is also tagged `sha-` plus the short commit.

## Settings

Every setting uses the `YALA_` prefix except `PUID` and `PGID`. Secrets stay in `.env`. Compose passes that file into the container. The API reads the variables from the environment.

| Setting | Purpose |
| --- | --- |
| `YALA_DB_PATH` | SQLite file. Default `data/yala.db` for `dotnet run`. Compose sets `/data/yala.db`. |
| `YALA_JWT_SIGNING_KEY` | HS256 key for access tokens. At least 32 bytes. Required outside Development. The app refuses to start without it. Checked tokens allow 30 seconds of clock skew. |
| `YALA_PUBLIC_URL` | Public base URL, with no path. Password-reset links are `{url}/reset-password?token=...`. |
| `YALA_ALLOW_REGISTRATION` | `true` (default) or `false`. The first account can always be created. |
| `YALA_PORT` | Host port published by Compose. The process inside the container listens on 8080. |
| `YALA_DATA_DIR` | Compose only. Default `yala_data`, a named volume. `./yala-data` bind-mounts one host folder. `yala.db`, `yala.db-wal`, and `yala.db-shm` all live there. |
| `PUID` | User id the app runs as. Default `1654`. Must be a positive integer. |
| `PGID` | Group id the app runs as. Default `1654`. `0` is allowed. |
| `YALA_SMTP_HOST` | SMTP server. Optional. Without it, password reset cannot send mail. |
| `YALA_SMTP_PORT` | SMTP port. Empty uses 25 for `none`, 587 for `starttls`, and 465 for `tls`. |
| `YALA_SMTP_USERNAME` | SMTP username. |
| `YALA_SMTP_PASSWORD` | SMTP password. |
| `YALA_SMTP_FROM` | From address on the reset email. |
| `YALA_SMTP_SECURITY` | `none`, `starttls`, or `tls`. Empty means `starttls`. |

A missing SMTP setup fails the reset request. It does not stop the app, and it does not write the reset token to the log. How that request behaves is in [Authentication flow](../architecture/auth-flow.md).

```env
YALA_SMTP_HOST=smtp.example.com
YALA_SMTP_PORT=587
YALA_SMTP_USERNAME=yala@example.com
YALA_SMTP_PASSWORD=replace-me
YALA_SMTP_FROM=yala@example.com
YALA_SMTP_SECURITY=starttls
```

The container starts as root only long enough to give `/data` to `PUID`:`PGID`, including the SQLite files. The app then runs as that user.

The image turns server GC off (`DOTNET_gcServer=0`) and sets `DOTNET_GCConserveMemory=9` so an idle container stays small. Those two values are set in the image. They are not `.env` settings.

## HTTPS

Yala does not terminate TLS. Put a reverse proxy in front and proxy to the published port. Set `YALA_PUBLIC_URL` to the public `https` origin, such as `https://yala.example.com`.

Forward one hop: `X-Forwarded-Proto`, `X-Forwarded-Host`, and `X-Forwarded-For`. The app trusts the proxy that connects to it, and only that hop. When the proxy is on the same machine, publish Yala on localhost:

```yaml
ports:
  - "127.0.0.1:8080:8080"
```

Caddy sets the forwarded headers itself:

```caddy
yala.example.com {
	reverse_proxy 127.0.0.1:8080
}
```

nginx:

```nginx
server {
    listen 443 ssl;
    server_name yala.example.com;
    ssl_certificate /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Certificates stay on the proxy.

## Updating

Migrations run on startup ([ADR 0001](../architecture/adr-0001-sqlite.md)). Back up first.

```bash
docker compose pull && docker compose up -d
```

The data folder stays in place. `GET /health` returns `{ "status": "ok" }` when the new container is ready.

## Backup and restore

Back up by stopping the container and copying the `YALA_DATA_DIR` folder. The steps are below. The image is `smrsgv/yala` on Docker Hub ([ADR 0005](../architecture/adr-0005-docker-hub-image.md)).

Use `YALA_DATA_DIR=./yala-data` so this app's database is one folder. That folder holds `yala.db`, `yala.db-wal`, and `yala.db-shm`. Keep those three files together.

1. `docker compose stop`
2. Copy the whole `yala-data` folder, or take a snapshot of it.
3. `docker compose start`

A Btrfs or ZFS snapshot of that folder is fine while Yala is running. A plain file copy is not, because SQLite can be writing during the copy.

To copy while Yala is running, install `sqlite3` on the host and use SQLite's own backup command. The app image does not include `sqlite3`. With `YALA_DATA_DIR=./yala-data`:

```bash
sqlite3 ./yala-data/yala.db ".backup ./yala-backup.db"
```

Inside the container the database file is `/data/yala.db`.

To restore a folder copy: `docker compose stop`, replace the `yala-data` folder, then `docker compose start`.

JSON export (`GET /api/v1/export`) is an extra portable copy of that user's tracks, log types, and entries. It does not include the password hash or tokens. See [Export and import](../api/export-import.md).

Take a backup before every upgrade. If `YALA_DATA_DIR` is unset, the files are in the named volume `yala_data`. Set `YALA_DATA_DIR=./yala-data`, copy the three files into that folder, and use the folder from then on.

## Build from source

Developers with this repository can build a local image instead of pulling:

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

`docker-compose.build.yml` tags that image `yala:local`.

## Troubleshooting

**Permissions.** The log line `PUID must be a positive integer` means `PUID` is empty, `0`, or not a number. `PGID must be a non-negative integer` means `PGID` is not a number. A failed `chown` means the mount does not allow ownership changes. Set `PUID` and `PGID` to the account that owns `./yala-data`, create that folder before the first start, and keep `yala.db`, `yala.db-wal`, and `yala.db-shm` in it.

**Health.** `docker compose ps` shows `healthy` after the start period (about 25 seconds). From the host:

```bash
curl -fsS http://127.0.0.1:8080/health
```

Use `YALA_PORT` in that URL when it is not 8080. A restart loop with `YALA_JWT_SIGNING_KEY is required outside Development` or `must be at least 32 bytes` means the key is missing or short.

**Startup.** A value the app cannot read stops the process before it serves requests. `YALA_ALLOW_REGISTRATION must be true or false` means the value is neither `true` nor `false` (empty still means `true`). `YALA_SMTP_SECURITY must be none, starttls, or tls` means the security value is not one of those three (empty still means `starttls`). `YALA_SMTP_PORT must be a port number` means the port is not a number from 1 to 65535 (empty still uses 25, 587, or 465). `YALA_SMTP_FROM is required when YALA_SMTP_HOST is set` means a host was set and the from address was left empty.

**Logs.** `docker compose logs yala` prints the startup line `yala: starting as <PUID>:<PGID>` and anything the app writes after that.
