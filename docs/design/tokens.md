# Design tokens

`design/tokens.json` is the source of truth. It follows the [W3C Design Tokens format](https://www.designtokens.org/schemas/2025.10/format.json): each leaf has `$type` and `$value`. Descriptions and Yala-specific file paths live in `$description` and `$extensions.yala`.

Do not edit the generated files. From `src/yala-web`:

```bash
npm run tokens
npm run tokens:check
```

CI runs `tokens:check`. `npm test` and `npm run build` run it too.

## Shape

```text
themes.<themeId>.light.color.*
themes.<themeId>.dark.color.*
themes.<themeId>.font.ui
themes.<themeId>.font.display
type.*
space.*
radius.*
motion.*
size.*
```

Quiet Iris is marked `$extensions.yala.default`. Exactly one theme carries that flag. Dusk Plum's log-type colors are aliases (`{themes.quiet-iris.light.color.logType.sage}` and the dark equivalents), so the two themes cannot drift.

A font token's `$value` is the family stack. `$extensions.yala` holds `weight`, an optional `stretch`, and the public `woff2` and `ttf` paths. The generator emits `@font-face` from those fields.

Type tokens do not name a family. `$extensions.yala.fontRole` is `display` or `ui`, resolved per theme. The generator sets that face on the type class. Headings and the stat number are `display`. The other roles are `ui`. The wordmark utility is the other place that uses the display face. `statNumber` also sets `tabular: true`. Dimensions in the JSON are px. The generator emits rem (16px = 1rem) so a 200% root font size reflows the layout.

## What the generator writes

`src/yala-web/src/generated/tokens.css`

- `@font-face` for each family
- `:root` defaults, then `[data-theme="quiet-iris"][data-mode="dark"]` and the same for every other pair
- variables prefixed `--yala-*` so Tailwind can point at them without a cycle
- `@theme inline` maps those variables to utilities: `bg-canvas`, `text-ink`, `text-h2`, `p-4`, `rounded-md`, `min-h-touch`, `size-day`
- motion utilities `duration-fast`, `duration-base`, `duration-slow`, `duration-hero`, `duration-delay`, `duration-linger`, `duration-pulse`, and the sheet, dialog, skeleton, and progress animations
- `motionMs` in `themes.ts` for the same duration values in JavaScript (delays and linger)
- a `prefers-reduced-motion: reduce` block that sets animation and transition duration to zero

`src/yala-web/src/generated/themes.ts`

- `themes`, `defaultThemeId`, `logTypes`, `modes`, `dayDotsMax`
- `appearanceStorageKey` (`yala.appearance`)

`src/yala-web/index.html`

- the block between `yala-theme-boot:start` and `yala-theme-boot:end`
- an inline style sets the canvas from `--yala-boot-canvas` before the bundle loads
- an inline script reads `yala.appearance`, drops an unknown theme id, resolves `system` with `matchMedia`, and sets `data-theme`, `data-mode`, and the theme-color meta

The file headers say not to edit them, and they note the future Jetpack Compose (`Theme.kt`) and SwiftUI (`Theme.swift`) emitters. Those outputs are not generated yet. Do not add mobile theme code beside this file.

## Using a token

Prefer the utility: `bg-canvas`, `text-muted`, `min-h-touch`, `rounded-lg`, `duration-fast`, `ease-emphasis`.

A log-type swatch is dynamic, so a Tailwind class string like `bg-log-${id}` will not be generated. Use the variable:

```tsx
style={{ background: `var(--yala-color-log-${type.id})` }}
```

The id comes from the generated `logTypes` list.

## Future outputs

The same JSON should feed Compose and SwiftUI. When those emitters are added, they belong in the generator, they read `design/tokens.json`, and CI checks their output the same way. Until then the web CSS and the theme module are the only generated artifacts.
