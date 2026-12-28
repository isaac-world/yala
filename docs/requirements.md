# Requirements

Part of the [project instructions](../AGENTS.md). v1 behaviour. Route and screen detail lives in the docs linked from each part.

## Functional requirements v1

Issues [#2](https://github.com/isaac-world/yala/issues/2) through [#8](https://github.com/isaac-world/yala/issues/8) are the source for this section. Endpoints live under `/api/v1`.

### Accounts

[#17](https://github.com/isaac-world/yala/issues/17), [#18](https://github.com/isaac-world/yala/issues/18), [#19](https://github.com/isaac-world/yala/issues/19), [#20](https://github.com/isaac-world/yala/issues/20), [#21](https://github.com/isaac-world/yala/issues/21)

- Register, sign in, and sign out with email and password.
- A new account is signed in and gets a default track named "My Track".
- Password is 8 to 128 characters and is stored only as a hash.
- An email that is already registered returns a clear error. Wrong email and wrong password both return the same 401.
- Forgot password sends a reset link by SMTP. The response is the same whether or not the email is registered. The token is hashed, single use, and short-lived. A successful reset revokes every session.
- When SMTP is not configured, Development writes the email (with the link) to the log. Any other environment fails closed and does not log the token.
- Change password requires the current password (wrong password returns 403). The new password must differ. Other sessions are signed out. The current session gets new tokens.
- `YALA_ALLOW_REGISTRATION=false` closes registration. It stays open while no user exists. The web app reads `GET /api/v1/auth/status`.
- Sign-in, registration, and forgot-password are rate limited.
- Access tokens are short-lived JWTs. Refresh tokens rotate. Reusing an old refresh token revokes all of that user's sessions.

Auth routes ([#27](https://github.com/isaac-world/yala/issues/27)): `GET /api/v1/auth/status`, `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/password`, `POST /api/v1/auth/password/forgot`, `POST /api/v1/auth/password/reset`.

How these routes run is in [Authentication flow](architecture/auth-flow.md).

### Tracks

[#29](https://github.com/isaac-world/yala/issues/29), [#30](https://github.com/isaac-world/yala/issues/30)

- Create, rename, reorder, and delete tracks. New tracks are added last. A reorder lists every track exactly once.
- Exactly one default track. Making one the default clears the previous one in the same transaction. Unsetting the default directly is rejected (422).
- The only remaining track cannot be deleted (409). Deleting the default track promotes the next track by position.
- Deleting a track deletes its log types and entries. The API provides counts so the confirm dialog can show them.

### Log types

[#31](https://github.com/isaac-world/yala/issues/31)

- Per track: name, color, optional icon, position, and `trackStreaks` (default true). Create, edit, reorder, delete.
- The list includes each log type's entry count.
- Deleting a log type deletes its entries. The count is available for the confirm dialog.
- The color is a palette key from `design/tokens.json`, not a hex ([ADR 0004](architecture/adr-0004-log-type-color-keys.md), [#55](https://github.com/isaac-world/yala/issues/55)). On the web, each theme and mode maps the key to a color.

Track and log type routes are in [Tracks and log types](architecture/tracks-and-log-types.md).

### Entries

[#36](https://github.com/isaac-world/yala/issues/36), [#37](https://github.com/isaac-world/yala/issues/37), [#38](https://github.com/isaac-world/yala/issues/38)

- Create, read, edit, and delete. Fields: log type, calendar date (`YYYY-MM-DD`), optional note, and a nullable `rangeId`.
- An entry can move to another date, note, or log type. The new log type must be in the same track (422 otherwise). Changing the date or the log type clears that entry's `rangeId`. If one entry would remain in the range, that entry's `rangeId` is cleared too. A note-only edit keeps the `rangeId`.
- `POST /api/v1/entries/range` creates one entry per calendar day from `date` through `endDate`. Both ends are included, including weekends. The same note is applied to every created day. A day that already has an entry of that log type is skipped. `POST /api/v1/entries` still allows several entries of the same type on one day. Two or more created entries share a new `rangeId`. One created day has no `rangeId`. The response reports how many were created and how many were skipped. `201` when at least one entry is created, and `200` when every day was skipped.
- `endDate` before `date` is 422 `invalid_date_range`. More than 366 inclusive days is 422 `date_range_too_long`.
- `DELETE /api/v1/entries/{id}` deletes that day. If one entry would remain in the range, that entry's `rangeId` is cleared.
- `DELETE /api/v1/entries/{id}/range` deletes every entry that shares that entry's `rangeId`. An entry with no `rangeId` is 422 `not_in_range`.
- List by an inclusive date range, optional tracks, and an optional log type. Sorted by date, then by creation time. Omit `trackId` to list every track of that user. One `trackId` stays that track. Repeat `trackId` to combine those checked tracks. Repeating the same id still means that one track. The 366-day cap stays when `from` and `to` are set. Omit `from` and `to` with a `logTypeId` to list that type's full history. A logged range is still ordinary entries in that list.

Entry routes are in [Entries](architecture/entries.md).

### Main page and statistics

[#54](https://github.com/isaac-world/yala/issues/54), [#43](https://github.com/isaac-world/yala/issues/43), [#44](https://github.com/isaac-world/yala/issues/44), [#45](https://github.com/isaac-world/yala/issues/45)

- The main page is a month calendar. Weeks start on Monday. Leading and trailing cells show the previous and next months in muted text, and those days can be opened. From 1280px the page shows three equal-height month cards side by side (previous, current, next), with muted filler days in every card, centered month controls above the trio, and Log today at the top right. A horizontal swipe moves to the next or previous month. The top bar switches track. All is the first checkbox, then each track, in position order, including when there is only one track. Checking All clears the tracks. Checking a track clears All. All means every track. One checked track is that track. Two or more checked tracks show those tracks together. The label is the track name, All, or a count such as 2 tracks. The choice is remembered in this browser. A first visit opens the default track. Unchecking every track selects All. A remembered track that was deleted is dropped, and the default track is used when none of the remembered tracks remain. Previous month, next month, and a Today button.
- Tap a day, pick a log type, add an optional note, and an optional Until date, then save. The note, Until, and Save appear after a log type is picked. Until is on the add form only. An empty Until logs that one day. A filled Until shows the inclusive day count before save and logs each day through that date, skipping days that already have that log type. When some days were skipped, the sheet says how many were saved and how many were skipped. The client does not send an Until before the start day or a span longer than 366 days. Editing one day has no Until field and follows the entry rules above. Deleting a ranged entry offers this day or the whole range, and Cancel keeps focus. Each day shows one marker per logged type, up to three, then +N. An emoji is the marker. A log type with no icon, or with a letter icon, is a colored dot. The day never shows both. In All, or when several tracks are checked, markers come from those tracks, in track position then log type position. The day lists entries under track name headers, and the log type picker groups types under those headers. A new entry uses the track of the chosen log type.
- Stats are per log type: count for the month, the year, or all time; last date; days since; current streak; longest streak. Every log type is listed, including zeros. The client sends `today`. A log type with `trackStreaks` false still returns count, last date, and days since, and returns the two streak fields empty. In All, or when several tracks are checked, List shows a Track column badge and Grid keeps track headers. There is no combined total. The Stats tab can show those rows as a sortable, filterable list table or as a compact grid. List is the default, and this browser remembers the choice. Opening a row or card shows a read-only per-type entries overview for the active period (with a toggle to All time), including count and gap summary and each entry's days since the previous entry.
- `GET /api/v1/stats` takes optional repeated `trackId` values, `period` (`month`, `year`, or `all`), `ref`, and a required `today`. `ref` defaults to `today` ([#48](https://github.com/isaac-world/yala/issues/48)). Omit `trackId` to list every log type the user owns. Repeat `trackId` to combine those checked tracks. The top-level `trackId` is null unless the query names one track. Repeating the same id still counts as one track. Each item includes `trackId` and `trackName`. There are no combined totals.

Counts and streaks are in [Statistics](architecture/statistics.md). The calendar screen is in [Local development](guides/local-development.md) and [Design](design/README.md).

### Export and import

[#49](https://github.com/isaac-world/yala/issues/49), [#50](https://github.com/isaac-world/yala/issues/50)

- Export is one versioned JSON document (`version: 1` plus `exportedAt`) of that user's tracks, log types, and entries, in order. It has no internal ids and no account data (email, password hash, or tokens). Each log type includes `trackStreaks`. An entry logged in a range may include `range`, a document-local index shared with the other days in that range. Standalone entries omit it. `version` stays 1. A file without `range` still imports, and those entries have no `rangeId`. The document is described in [Export and import](api/export-import.md).
- Import validates the whole document first, including the version, exactly one default track, the log types, and the entries ([#50](https://github.com/isaac-world/yala/issues/50)). If anything is invalid, nothing changes, and the error says what is wrong.
- A valid import replaces all of that user's tracks, log types, and entries in one transaction. The web app asks for confirmation before it sends the file.

### Web app behaviour

[#7](https://github.com/isaac-world/yala/issues/7), [#53](https://github.com/isaac-world/yala/issues/53), [#61](https://github.com/isaac-world/yala/issues/61)

- Every screen works at about 390px and 1280px wide. Touch targets are at least 44px on the web, and at least 48dp on Android later. An icon button has a visible label.
- English only. Light and dark appearance, switched at runtime. See [UI and UX](design/README.md#ui-and-ux).
- Destructive actions (delete entry, log type, track, and import) go through one confirm dialog that states the counts. A ranged entry offers this day or the whole range. Cancel is the default focus.
- Every list has loading, empty, and error states.

The same screen rules are kept with the visual language in [Design](design/README.md#web-app-behaviour).
