# Yala

Tap a day, pick what happened, and add an optional short note. Yala shows how many times you logged something, how many days since the last time, and your streaks.

It is small on purpose. You host it yourself: one container, one SQLite file, one `.env`.

**Status:** the API has email and password accounts. The web shell is in place. Track management, entries, and the account screens are still to come. The final name and the license are still open ([#76](https://github.com/isaac-world/yala/issues/76)).

## Planned for v1

- Email and password accounts, including a forgot-password email ([#2](https://github.com/isaac-world/yala/issues/2)). The API routes are in place. The screens come with the web app.
- Tracks and log types ([#3](https://github.com/isaac-world/yala/issues/3))
- Entries on a month calendar ([#4](https://github.com/isaac-world/yala/issues/4))
- Counts, days since last, and streaks ([#5](https://github.com/isaac-world/yala/issues/5))
- JSON export and import ([#6](https://github.com/isaac-world/yala/issues/6))
- A responsive web app ([#7](https://github.com/isaac-world/yala/issues/7))
- Self-hosting with one Docker Compose file ([#8](https://github.com/isaac-world/yala/issues/8))

Native Android ([#9](https://github.com/isaac-world/yala/issues/9)) and iOS ([#10](https://github.com/isaac-world/yala/issues/10)) apps come after v1.

## Docs

- [Project instructions](AGENTS.md)
- [Architecture](docs/architecture/README.md)
- [Local development](docs/guides/local-development.md)
- [Self-hosting](docs/guides/self-hosting.md)

## Backup

With `YALA_DATA_DIR=./yala-data`, run `docker compose stop`, copy that whole folder, then `docker compose start`. A Btrfs or ZFS snapshot is fine while Yala is running. A plain file copy is not. Keep `yala.db`, `yala.db-wal`, and `yala.db-shm` together. The steps, the online `sqlite3 .backup` command, and JSON export are in [Self-hosting](docs/guides/self-hosting.md).

## Credits

The core idea is inspired by [TRAKKO](https://github.com/pernastefano/trakko) by Stefano Perna, which is released under the MIT license. Yala is a separate implementation. No TRAKKO code is copied.
