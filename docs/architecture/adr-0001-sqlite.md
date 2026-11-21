# ADR 0001: SQLite instead of PostgreSQL

- Status: Accepted
- Date: 2026-11-21
- Issues: [#1](https://github.com/isaac-world/yala/issues/1), [#14](https://github.com/isaac-world/yala/issues/14), [#8](https://github.com/isaac-world/yala/issues/8)

## Context

Yala is a small self-hosted app. A typical install has a few people, one server, and no separate database to run. The target is one container and a low idle memory use (about 150 MB). PostgreSQL would add a second container, more memory, and a backup story the app does not need in v1.

## Decision

v1 uses SQLite through EF Core (`Microsoft.EntityFrameworkCore.Sqlite`).

- One database file. `YALA_DB_PATH` defaults to `data/yala.db`. In the container the file is `/data/yala.db` on the `yala_data` volume.
- The API applies pending migrations on startup in every environment, including Production.
- The connection enables WAL mode and foreign keys.
- Ids are UUID v7 (`Guid.CreateVersion7()`), never sequential integers.
- Entity classes stay free of EF attributes. Mapping lives in Infrastructure.

## Consequences

- Backup is a file copy, but the exact procedure is still open ([#75](https://github.com/isaac-world/yala/issues/75)). Until that is decided, stop the container and copy the volume, or use JSON export. Do not invent a backup feature to close that issue.
- SQLite has one writer. That fits a small shared server. It is not a multi-server database.
- PostgreSQL is not a v1 feature. A later version could add it with another EF Core provider. v1 does not ship that provider, a second compose service, or a setting to switch databases.
