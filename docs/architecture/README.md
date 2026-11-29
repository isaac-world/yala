# Architecture

Planning notes for Yala. The notes below record the accepted decisions. They are not a substitute for the issues.

## In this folder

| Doc | What it decides |
| --- | --- |
| [Entity-relationship diagram](erd.md) | User, tokens, tracks, log types, entries, and delete cascades |
| [ADR 0001 — SQLite](adr-0001-sqlite.md) | SQLite as the only database in v1 |
| [ADR 0002 — Email and password](adr-0002-auth-email-password.md) | Accounts, sessions, and password reset |
| [Authentication flow](auth-flow.md) | How register, sign-in, refresh, and reset run |
| [ADR 0003 — Design tokens and themes](adr-0003-design-tokens-and-themes.md) | One token file, runtime theme switching, no hand-edited CSS |
| [ADR 0004 — Log type color keys](adr-0004-log-type-color-keys.md) | A log type stores a palette key, not a hex |
| [ADR 0005 — Docker Hub image](adr-0005-docker-hub-image.md) | Publish `smrsgv/yala` for amd64 and arm64 |
| [Tracks and log types](tracks-and-log-types.md) | Routes for tracks, the default track, and log types |
| [Entries](entries.md) | Routes for logging, editing, and listing entries |
| [Statistics](statistics.md) | Counts, last date, days since, and streaks |
| [Export and import](../api/export-import.md) | Versioned JSON document, download, and replace |
| [Design principles](../design/README.md) | How a Yala screen should look and behave |
| [Design tokens](../design/tokens.md) | Token roles and how to add a theme |

## Still to write

These are tracked as issues. Do not add them by guessing.

| Doc | Issue |
| --- | --- |
| C4 context diagram (`c4-context.md`) | [#16](https://github.com/isaac-world/yala/issues/16) |
| C4 container diagram (`c4-containers.md`) | [#16](https://github.com/isaac-world/yala/issues/16) |

Diagrams use Mermaid in Markdown. New decisions go in `adr-NNNN-title.md`.

How to run the API and the web app on a machine is in [Local development](../guides/local-development.md). Install, HTTPS, and backup steps are in [Self-hosting](../guides/self-hosting.md). The image is `smrsgv/yala` on Docker Hub ([ADR 0005](adr-0005-docker-hub-image.md)).
