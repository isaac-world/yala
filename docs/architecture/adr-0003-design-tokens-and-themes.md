# ADR 0003: Design tokens and runtime themes

- Status: Accepted
- Date: 2026-11-23

## Context

Yala needs one visual language on the web now, and the same roles on Android and iOS later. Samir approved the Quiet Iris direction and asked for themes that switch at runtime, without a reload. A second theme, Dusk Plum, exists so that switching is real and not a single hardcoded palette.

Colors, type, and motion must not be copied from other apps. Absorb is GPL-3.0. Its ideas can inform the product. Its code, colors, fonts, and assets cannot.

## Decision

`design/tokens.json` is the only source of visual values. It uses the W3C Design Tokens format. Colors are stored as roles (`canvas`, `ink`, `accent`, a log-type key), not as one-off looks. Each theme has its own `light` and `dark` color sets. Dark is not an inverted light palette.

Shared type, space, radius, motion, and size tokens sit beside the themes. Fonts belong to the theme, because Quiet Iris and Dusk Plum do not share families. Files are self-hosted under `src/yala-web/public/fonts/` with the OFL license next to each family. Nothing is loaded from a font CDN.

A Node script, `src/yala-web/scripts/generate-tokens.mjs`, reads the token file and writes:

- `src/yala-web/src/generated/tokens.css` — one `[data-theme][data-mode]` block per theme and mode, plus `@font-face`, shared dimensions in rem, and a Tailwind 4 `@theme inline` map onto those variables
- `src/yala-web/src/generated/themes.ts` — theme ids, display names, the default theme, log-type keys, and the storage key
- the boot block in `src/yala-web/index.html` — an inline style and an inline script that set the canvas color before the app bundle runs

`npm run tokens` writes those files. `npm run tokens:check` fails when they are stale, and CI runs that check. Generated files are not edited by hand.

The web app keeps `theme` and `mode` (`light`, `dark`, or `system`) in a Zustand store. `system` follows `prefers-color-scheme` live. The store writes `localStorage` under `yala.appearance` today. The storage object is replaceable so a later API can save the same pair per user. An unknown theme id falls back to Quiet Iris. Switching sets `data-theme` and `data-mode` on the document and applies immediately.

Components use the generated utilities and variables (`bg-canvas`, `text-ink`, `var(--yala-color-log-sage)`). Adding a theme means adding it to `tokens.json` and regenerating. Components do not gain a branch for the new id.

The generator's header notes the future Jetpack Compose and SwiftUI outputs. This decision does not add mobile code.

## Consequences

- A raw hex, a raw px, or a raw duration in a component is a bug. The value belongs in the token file.
- Tailwind's default spacing and radius are not the Yala scale. The generated `@theme` map replaces the steps we use.
- Log-type colors are keys. The same key resolves to a different hex in light and dark. Some light pairs are close in luminance, so a log type is always shown with its name.
- Light tertiary text is below the 4.5:1 AA bar for normal text. It is for large text and disabled text. Light info is for icons and bold text. The numbers are in [docs/design/README.md](../design/README.md).
- The boot script and the store must keep the same storage key. The token check covers the generated copies.
- Native apps will consume the same token file later. Until the Compose and SwiftUI emitters exist, they do not invent a second palette.
