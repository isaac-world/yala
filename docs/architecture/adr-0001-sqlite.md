# ADR 0001: SQLite instead of PostgreSQL

- Status: Accepted
- Date: 2026-11-21
- Issues: [#1](https://github.com/isaac-world/yala/issues/1), [#14](https://github.com/isaac-world/yala/issues/14), [#8](https://github.com/isaac-world/yala/issues/8)

## Context

Yala is a small self-hosted app. A typical install has a few people, one server, and no separate database to run. The target is one container and a low idle memory use (about 150 MB). PostgreSQL would add a second container, more memory, and a backup story the app does not need in v1.

## Decision

v1 uses SQLite through EF Core (`Microsoft.EntityFrameworkCore.Sqlite`).

- One database file. `YALA_DB_PATH` defaults to `data/yala.db`. In the container the file is `/data/yala.db`. Compose stores it on the named volume `yala_data`, or in a host folder when `YALA_DATA_DIR` is set. The usual layout is `./yala-data`.
- The API applies pending migrations on startup in every environment, including Production.
- The connection enables WAL mode and foreign keys.
- Ids are UUID v7 (`Guid.CreateVersion7()`), never sequential integers.
- Entity classes stay free of EF attributes. Mapping lives in Infrastructure.

## Consequences

- Backup is a copy of the data folder. The steps are in the [self-hosting guide](../guides/self-hosting.md). v1 has no backup endpoint.
- SQLite has one writer. That fits a small shared server. It is not a multi-server database.
- PostgreSQL is not a v1 feature. A later version could add it with another EF Core provider. v1 does not ship that provider, a second compose service, or a setting to switch databases.
