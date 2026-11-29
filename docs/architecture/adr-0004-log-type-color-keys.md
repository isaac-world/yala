# ADR 0004: Log type colors are palette keys

- Status: Accepted
- Date: 2026-11-24
- Issues: [#31](https://github.com/isaac-world/yala/issues/31), [#33](https://github.com/isaac-world/yala/issues/33), [#55](https://github.com/isaac-world/yala/issues/55)

## Context

Issues #31 and #33 described a log type color as a lowercase `#rrggbb` stored on the row, with a value object named `HexColor`. [ADR 0003](adr-0003-design-tokens-and-themes.md) later made `design/tokens.json` the only source of visual values. Each theme has its own light and dark color for every log type. Quiet Iris light sage is `#4A8560`. Quiet Iris dark sage is `#7DC293`. Dusk Plum aliases those same keys.

A stored hex would freeze one theme and one mode. Switching theme or appearance would keep showing the old hex, or the client would have to guess which hex to rewrite. The calendar already treats the color as a role: the key is what is logged, and the theme decides the paint.

## Decision

A log type stores a palette key, not a hex. The value object is `LogTypeColor`.

The allowed keys, in order, are the `color.logType` keys in `design/tokens.json`:

`sage`, `lilac`, `amber`, `slate`, `lake`, `clay`, `rose`, `olive`.

An unknown key is rejected. Input is trimmed and stored lowercase, so `Sage` is `sage`. When create omits the color, the new log type takes the least-used key on that track, with ties broken by the order above. An empty track starts at sage. After every key has been used once, the order starts again at sage.

The database column is the key string. The web, and later the native apps, resolve it through the generated tokens. Adding a key means adding it to `design/tokens.json`, regenerating, and adding the same key to `LogTypeColor.Keys`. A domain test fails when those lists drift.

This decision replaces the `#rrggbb` / `HexColor` wording in #31 and #33. The issue bodies could not be edited from this change. The ADR is the source of truth for the stored value.

## Consequences

- Light and dark, and every theme, can change the paint for a key without a data migration.
- The version 1 export document carries the key. It does not carry a hex. See [Export and import](../api/export-import.md).
- A log type is still shown with its name. Some light pairs are close in luminance ([design](../design/README.md)).
- The API does not accept an arbitrary hex. Clients send a key.
