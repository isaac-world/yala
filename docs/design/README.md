# Yala design

This is the visual language for the web app. The token values live in [`design/tokens.json`](../../design/tokens.json). How those values are shaped is in [tokens.md](tokens.md). The decision is [ADR 0003](../architecture/adr-0003-design-tokens-and-themes.md).

The direction is Quiet Iris. Dusk Plum is the second theme, so a switch can be checked. Ideas here are our own. Do not copy code, colors, fonts, or assets from Absorb or any other GPL or unlicensed source. Ideas from those apps are fine. The implementation is ours.

## Principles

- One screen has one hero and at most one filled button. Everything else is quiet.
- Surfaces are neutral. One accent does the work. A color means a role: accent, success, warning, danger, info, or a log type.
- Dark mode has its own values. It is not the light palette inverted.
- Status is a word as well as a color. Today is an accent ring, not a filled day.
- Motion is short, at most 500ms, and eased. It shows where something came from. `prefers-reduced-motion` turns it off. The continuous skeleton and top progress pulse is the exception: it uses `motion.pulse` (1.4s) so the shimmer stays calm; reduce motion still disables it.
- Loading is a delayed skeleton (and a delayed top progress bar for in-flight fetches and mutations). Fast responses never flash. Paging or changing period keeps the previous data in place, subtly dimmed, when the track scope is the same. Switching track scope does not keep another track's data. The page background is set before JavaScript paints, so there is no white flash. Top-level route changes fade in lightly; nested `/types/:trackId` selection does not.
- Empty and error copy says what is going on and what to do.
- Text at 200% reflows. It does not clip.
- Touch targets are at least 44px and have a visible label.
- A phone width uses a bottom sheet. A desktop width uses a dialog, and the navigation moves from the bottom bar to a sidebar at 1024px.
- Copy is short, plain, and honest. Strings live in one module so they can be translated later. The app ships English only.

## The calendar

The day is the hero. Tap a date and a sheet opens. On a phone it is a bottom sheet. From 1024px it is a centered dialog, the same width as the other dialogs. Pick a log type from wrapping single-line pills, grouped by track when several tracks or All are shown. The pills use `logTypeColor` for a light tint and keep the name in ink. A type with an icon shows that icon; a type with none shows a color swatch. The note, the optional Until date, and Save appear after a type is picked. Until is only on that add form. An empty Until logs that day. A filled Until shows how many days before save, both ends included, and logs each of those days. The day's entries are listed in compact rows with Edit and Delete. Delete asks for confirmation. An entry in a range can delete that day or every day in the range. How skipped days and the 366-day cap work is in [Requirements](../requirements.md#entries). Where the browser allows it, picking a type sends a short `navigator.vibrate` pulse. Loading is a skeleton. An empty day says so. With no log types, the sheet points to the Types tab.

The month heading uses the display face. Day numbers, weekday letters, and markers use the UI face. Days from the previous and next months fill the leading and trailing cells. Their numbers are muted and still readable, and a tap opens that day. From 1280px the calendar shows three month cards side by side in a weighted, vertically centered row: previous and next chevron icon buttons flank a Today control centered above the trio (`‹ Today ›`) with Log today at the top right, each card pads to six week rows so paging stays steady, the previous and next cards are smaller and quieter (canvas surface, tighter type and day cells) so they frame the current month, and the current month card stays full size on a brighter surface with an accent border. Side cards still show adjacent-month day numbers, but only mark entries for days in that card’s own month. A horizontal swipe also moves the month (left for next, right for previous); vertical scrolling stays native. Changing month (chevrons, Today, or swipe) slides the grid and heading in that direction with a short ease-out fade; the desktop center card settles in with a light scale. The first paint does not slide. `prefers-reduced-motion` turns the transition off. The entries query covers the six-week previous through next month grids. Today is an accent ring wherever it appears. Day cells show hover, pressed, and focus-visible states. The filled button on the calendar is "Log today". Save is the filled button on the day sheet.

A log type stores a color key, not a hex: sage, lilac, amber, slate, lake, clay, rose, olive, in that order. Each theme and mode maps the key to a color. The API stores that key. See [ADR 0004](../architecture/adr-0004-log-type-color-keys.md).

On a calendar day, a log type with an emoji is that emoji alone. A log type with no icon, or with letters, is a colored dot alone. The day never shows both. At most three markers, then +N. When the calendar shows every track, or several tracks, the order is track position, then log type position. The color still names the type in the picker. On Stats, a log type with an emoji shows the emoji and no color swatch. A log type with no icon, or with letters, keeps the swatch.

A stat tile is a big number in the display face, with tabular figures, and a smaller lighter unit. On Stats Grid, a days-ago unit sits under the number so the figures stay in one column.

## Stats

The Stats tab uses a compact header: Month, Year, and All time as a segmented control, the period heading and Previous / Next on the same row, and a List / Grid toggle. List is the default. This browser remembers the layout. The page is wider than the calendar column so the list and the grid can breathe. List is one flat bordered table with uniform single-line rows. Columns are Type, Entries, Last logged, and Streak. When several tracks are shown, a muted Track badge column appears; single-track view hides it. Entries is always the integer count. Last logged is date plus relative age on one line. Sortable column headers (and a compact Sort by control on a phone) reorder the rows. A Filter types field narrows by type or track name for both List and Grid, and sits right-aligned under the period heading. Grid keeps track headings when several tracks are shown, and uses compact cards: one column on a phone, two on a tablet, and three on desktop. When the text is larger, the grid drops columns so a name stays readable. A log type with an emoji shows that emoji and no color swatch. Grid still uses large tabular figures, with a days-ago unit under the number when streaks are off. List rows and Grid cards open a read-only per-type entries overview (bottom sheet on a phone, centered dialog from 1024px) at a fixed height with a period / All time toggle, a summary strip for count and gap stats, and a newest-first entry list that scrolls inside. Stats warms each type's entries on hover, focus, or pointer down so the overview usually opens with data ready. Loading is a skeleton that matches the chosen layout. Empty and error states stay. There is no heatmap.

## Themes

Quiet Iris is the default. Its UI face is Manrope and its display face is Space Grotesk. Dusk Plum uses Atkinson Hyperlegible Next and Bricolage Grotesque. The files are self-hosted. Each family keeps its OFL license beside the files. There is no font CDN.

The app stores two fields:

- `theme`: any id registered in the token file
- `mode`: `light`, `dark`, or `system`

`system` follows `prefers-color-scheme` and updates while the page is open. The pair is saved in `localStorage` under `yala.appearance`. A later API can store the same pair per user. The store is written so that swap does not touch the components.

Switching applies on the next frame. The document gets `data-theme` and `data-mode`, and the CSS variables change with them.

An unknown theme id falls back to Quiet Iris and the corrected value is saved.

### Add a theme

1. Add `themes.<id>.light` and `themes.<id>.dark` colors to `design/tokens.json`, plus `font.ui` and `font.display` with the self-hosted file paths.
2. Put the font files and their `OFL.txt` under `src/yala-web/public/fonts/`.
3. From `src/yala-web`, run `npm run tokens`.
4. The account menu theme list picks the new theme up from the generated registry. Do not edit a component to mention the new id.

## Token roles

| Role | Use |
| --- | --- |
| canvas, canvasDeep | Page background |
| surface1, surface2, surface3 | Cards, sheets, pressed rows |
| line | Borders |
| ink, muted, tertiary | Primary, secondary, and large-or-disabled text |
| accent, onAccent | The one filled action, and the text on it |
| accent2, accent3 | Secondary emphasis, used rarely |
| success, warning, danger, info | Status. Always with a word |
| scrim | The sheet and dialog backdrop |
| logType.* | The swatch for a log type, named on screen |
| type.* | The type scale. Headings and the stat number use the display face. Other roles use the UI face |
| space, radius, motion, size | Layout, corners, time, and the touch, icon, and day sizes |

## Type scale

Use a `type.*` role. Do not set a one-off font size. Headings and the stat number use the theme's display face. Body, small, label, eyebrow, and the stat unit use the UI face. The wordmark keeps the display face.

| Role | Use |
| --- | --- |
| display | A rare large figure |
| h1 | The title on the sign-in screens and the offline screen |
| h2 | The title of a screen |
| h3 | A section title |
| body | Reading text and most controls |
| small | Secondary text |
| label | A compact label, including the phone navigation |
| eyebrow | Wide-tracked small text. The wordmark borrows this size |
| statNumber | The big count, with tabular figures |
| statUnit | The unit beside a count |

## Spacing

Page padding is space-4, and space-8 on a wide screen. A gap inside a block is space-2 or space-3. A gap between blocks is space-4 or space-6. Card padding is space-4. An empty state uses space-6. A width or height uses these steps.

## Shared controls

`Button` is primary, quiet, or danger. It shows hover, a focus-visible outline, and a pressed state. One filled button per screen.

`Dropdown` and `Menu` are the shared popup. The top bar menus use them. A trigger, a menu item, and a menu link show hover, focus-visible, and pressed. Arrow keys, Home, and End move through the items. Escape closes the menu and returns focus to the trigger.

The top bar account control is a round avatar with initials from the email, plus a chevron. Its menu shows the email, Settings, Theme (Quiet Iris / Dusk Plum), Mode (Light / Dark / System), and Sign out. Theme and Mode apply at once on this device. Settings holds account and data only. The track control is a select-style button with the current label and a chevron. The bar pads around that button so the border is not flush with the header. Tracks have no color of their own, so the picker shows no color dot. While tracks load, the picker is a skeleton. With no tracks, the picker is absent and the page empty state stays.

A log type is painted with `logTypeColor` in `src/yala-web/src/tracks/palette.ts`. The same swatch is used on a calendar dot, a chip, a Types row, and a Stats row when that log type has no emoji. The name stays in ink. See [Contrast](#contrast).

## Types

The Types tab is a compact list. From 1024px it is two panes: tracks on the left, the selected track's log types on the right. `/types` selects the first track. A phone shows one pane at a time, with a back link from a track's log types. Tracks have no color. A log type row uses `logTypeColor` for the swatch and a light tint, and keeps the name in ink. Row actions sit in a "⋯" menu from the shared Dropdown. The trigger stays visible, at least 44px, and named for the row. Rename is inline: Enter saves, Escape cancels. New track and New type are the filled action of their pane. Loading is a skeleton. No tracks yet, and no log types in this track yet, are separate empty states.

## Contrast

Checked as WCAG contrast ratios. Normal text needs 4.5:1. Large text and UI graphics need 3:1.

Quiet Iris light, tertiary `#7A7A74` on canvas `#F6F6F4` is 3.99:1, and on white it is 4.32:1. Both miss 4.5:1. Use tertiary for large text or disabled text only. Dusk Plum light tertiary `#767676` on canvas `#F7F7F7` is 4.24:1. Same rule.

Quiet Iris light info `#3878AA` on canvas is 4.38:1 and on white is 4.73:1. Dusk Plum light info on its canvas is 4.42:1. Use info for icons and bold text, not for small body copy.

Muted text is about 6:1 on canvas. Ink is about 16:1. Accent on `onAccent` is 6.62:1 in Quiet Iris light, 7.83:1 in Quiet Iris dark, 7.15:1 in Dusk Plum light, and 8.46:1 in Dusk Plum dark. Dark tertiary clears 4.5:1 (5.40:1 Quiet Iris, 5.55:1 Dusk Plum).

Log-type colors sit close to each other. The closest Quiet Iris light pair, amber and rose, is about 1:1. A swatch without the name is not enough for someone who cannot separate those hues. Light log colors also fail as small text: sage on white is 4.36:1. Draw them as swatches and set the name in ink. Dark log colors on the dark canvas are all above 7:1.

## Web app behaviour

[#7](https://github.com/isaac-world/yala/issues/7), [#53](https://github.com/isaac-world/yala/issues/53), [#61](https://github.com/isaac-world/yala/issues/61)

- Every screen works at about 390px and 1280px wide. Touch targets are at least 44px on the web, and at least 48dp on Android later. An icon button has a visible label.
- English only. Light and dark appearance, switched at runtime. See [UI and UX](#ui-and-ux).
- Destructive actions (delete entry, log type, track, and import) go through one confirm dialog that states the counts. A ranged entry offers this day or the whole range. Cancel is the default focus.
- Every list has loading, empty, and error states.

The v1 checklist that includes these rules is in [Requirements](../requirements.md#web-app-behaviour).

## UI and UX

The visual rules live here. Token roles and the generator live in [tokens.md](tokens.md). The decision is [ADR 0003](../architecture/adr-0003-design-tokens-and-themes.md).

- `design/tokens.json` is the source of truth. Components use the generated semantic tokens. Do not put raw hex, raw px, or raw durations in a component.
- Button, Dropdown, and Menu are shared. Hover, focus-visible, and pressed use the surface and accent roles. A log type swatch comes from one helper, and its name stays in ink.
- A theme is data. Add it to the token file and regenerate. Do not branch components on a theme id.
- Quiet Iris is the default. Dark values are their own colors, not an inversion of light.
- The calendar day is the hero. Tap a day, pick a log type from the wrapping pills, add an optional note, and an optional Until date on the add form, then save. The note, Until, and Save appear after a type is picked. On desktop the day sheet is a centered dialog. Today is an accent ring, so the filled button on the calendar is "Log today".
- A pull request that changes the web UI fills in the checklist in [`.github/pull_request_template.md`](../../.github/pull_request_template.md). That includes light and dark, phone and desktop, 200% text, and screenshots.
- Do not copy code, colors, fonts, or assets from Absorb or any other GPL or unlicensed source. Ideas from those apps are fine. The implementation is ours.

## Brand

The mark is Day dots: three circles on a rounded square, larger toward the right. The in-app mark uses the current accent and `onAccent`, so it follows the theme. The favicon and the installed icon use the Quiet Iris pair. Light is `#4A4FC0` with white dots. Dark is `#A2A7FF` with `#15163D` dots. The wordmark is "YALA", wide-tracked, in the theme's display face at bold.
