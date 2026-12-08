# Architecture

Planning notes for Yala. The notes below record the accepted decisions. They are not a substitute for the issues.

## In this folder

| Doc | What it decides |
| --- | --- |
| [C4 context](c4-context.md) | People, Yala, the reverse proxy, SMTP, and the published image |
| [C4 containers](c4-containers.md) | The web app, the API, the SQLite file, and the later native apps |
| [Entity-relationship diagram](erd.md) | User, tokens, tracks, log types, entries, and delete cascades |
| [ADR 0001 — SQLite](adr-0001-sqlite.md) | SQLite as the only database in v1 |
| [ADR 0002 — Email and password](adr-0002-auth-email-password.md) | Accounts, sessions, and password reset |
| [Authentication flow](auth-flow.md) | How register, sign-in, refresh, and reset run |
| [ADR 0003 — Design tokens and themes](adr-0003-design-tokens-and-themes.md) | One token file, runtime theme switching, no hand-edited CSS |
| [ADR 0004 — Log type color keys](adr-0004-log-type-color-keys.md) | A log type stores a palette key, not a hex |
| [ADR 0005 — Docker Hub image](adr-0005-docker-hub-image.md) | Publish `smrsgv/yala` for amd64 and arm64 |
| [Tracks and log types](tracks-and-log-types.md) | Routes for tracks, the default track, and log types |
| [Entries](entries.md) | Routes for logging a day or a date range, editing, and listing entries |
| [Statistics](statistics.md) | Counts, last date, days since, and streaks |
| [Export and import](../api/export-import.md) | Versioned JSON document, download, and replace |
| [Domain language](domain.md) | Terms for users, tracks, log types, entries, and streaks |
| [Stack](stack.md) | Backend, web, and native stack, and the layer rules |
| [Security](security.md) | Passwords, sessions, registration, and row ownership |
| [Design principles](../design/README.md) | How a Yala screen should look and behave |
| [Design tokens](../design/tokens.md) | Token roles and how to add a theme |

Docs are Markdown in `docs/`. Diagrams use Mermaid in Markdown. No image files for diagrams. New decisions go in `adr-NNNN-title.md`. The C4 diagrams are [context](c4-context.md) and [containers](c4-containers.md).

How to run the API and the web app on a machine is in [Local development](../guides/local-development.md). Install, HTTPS, and backup steps are in [Self-hosting](../guides/self-hosting.md). The image is `smrsgv/yala` on Docker Hub ([ADR 0005](adr-0005-docker-hub-image.md)). Product scope is in [Product](../product.md). v1 behaviour is in [Requirements](../requirements.md). The build order is in [Roadmap](../roadmap.md). Git, code rules, and the definition of done are in [Contributing](../guides/contributing.md).
