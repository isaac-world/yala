# Statistics

Statistics answer how often a log type happened, when it last happened, and, when it makes sense, how long the run of days is. They are per log type. A request can cover one track, several checked tracks, or every track the signed-in user owns. There are no combined totals across types or tracks. The server does not apply a time zone. The client sends `today` as a calendar date.

A count uses the selected period. Last date, days since, and streaks use the whole history, and they ignore any entry after `today`. A future entry can still fall inside the period and add to the count.

`trackStreaks` on the log type decides whether the streak fields are filled. It defaults to true. Turn it off for a log type where the useful question is how long since the last time, such as changing a water faucet filter. Count, last date, and days since stay. The Types screen edits that switch. See [Web](#web).

`trackStreaks` is stored on the log type and is included on each log type in the [export document](../api/export-import.md).

## How a streak is calculated

A streak is a run of consecutive calendar days with at least one entry of that log type. Several entries on one day count as one day. The count still counts every entry.

Only dates on or before `today` are used. A date after `today` does not become the last date, does not extend a streak, and does not break one.

The current streak is the run that ends on the last date, and only when that date is `today` or the day before. Otherwise the current streak is 0. The longest streak is the longest run in that same history, including a run that has already ended.

When `trackStreaks` is false, `currentStreak` and `longestStreak` are null. They are numbers, including 0, when streaks are tracked.

Stats are not grouped by week. The calendar week starts on Monday, and this endpoint does not use weeks.

## Period

`period` is `month` (the default on this route), `year`, or `all`. `ref` selects which month or year. It defaults to `today`. The window is inclusive. The Stats tab opens on Year.

| Period | Start | End |
| --- | --- | --- |
| `month` | The first day of `ref`'s month | The last day of that month |
| `year` | 1 January of `ref`'s year | 31 December of that year |
| `all` | null | null |

For `all`, the count is every entry of that log type, including future dates. `start` and `end` are null.

## Route

`GET /api/v1/stats` requires a bearer access token.

| Query | Required | Meaning |
| --- | --- | --- |
| `trackId` | No | Repeat it to combine those tracks. Omit it to include every log type the signed-in user owns. One value keeps that track |
| `today` | Yes | The client's calendar date, `YYYY-MM-DD` |
| `period` | No | `month`, `year`, or `all`. Defaults to `month` |
| `ref` | No | `YYYY-MM-DD`. Defaults to `today` |

The response is `{ trackId, period, start, end, logTypes }`. The top-level `trackId` is set when the query names one track, and null when it covers every track or more than one. Repeating the same id still counts as one track. `logTypes` includes types with no entries. A track with no log types adds no rows. One `trackId` lists that track's log types, in position order. Several `trackId` values list only those tracks, and omitting it lists every log type the user owns. Order is track position, then log type position. Each item is `{ id, name, color, iconKind, iconValue, trackStreaks, count, lastDate, daysSinceLast, currentStreak, longestStreak, trackId, trackName }`. `trackId` and `trackName` are on the item in every case. There is no combined total.

`color` is a palette key. `iconKind` is `none`, `emoji`, or `text`. `iconValue` is the icon, or null when there is none. `lastDate` and `daysSinceLast` are null when there is no entry on or before `today`. `daysSinceLast` is 0 when the last entry is `today`.

The dates are loaded in one grouped query (log type, date, and how many entries fall on that date), not one query per log type. A single track uses that track. Every track, or a checked subset, uses the same grouping for the signed-in user and then keeps the selected tracks.

Business failures use `{ "error", "message" }`.

| Status | When |
| --- | --- |
| 404 `track_not_found` | A `trackId` was sent and is not the signed-in user's. The whole response is rejected |
| 422 `invalid_period` | `period` is not `month`, `year`, or `all` |
| 422 `invalid_date` | `today` is missing, or `today` or `ref` is not `YYYY-MM-DD` |
| 401 | No signed-in user |

## Web

The Stats tab (`/stats`) follows the tracks chosen in the top bar. All is the first checkbox, then each track, including when there is only one track. Checking All clears the tracks. Checking a track clears All. One checked track is that track. Two or more checked tracks send a repeated `trackId` and show those tracks together. Calendar and Stats share that choice, and this browser remembers it. A first visit opens the default track. Unchecking every track selects All. A remembered track that was deleted is dropped, and the default track is used when none of the remembered tracks remain. All omits `trackId`. All, and a checked set of tracks, groups each log type under its track name. There is no combined total. The label is the track name, All, or a count such as 2 tracks. Stats opens on the Year view. Month, year, and all time change `period`. Previous and next move the month or the year. They are absent for all time. The page sends the browser's local calendar date as `today`, with no time zone shift.

The year view is one heatmap of entries per day for the selected tracks. The web app counts those days from `GET /api/v1/entries?from&to`. A year is at most 366 days, so one request covers it. All time asks for one year at a time, from the years that hold the selected entries. Month shows a small calendar with the same shading. Hover or keyboard focus on a day shows the date and the count. A Less / More legend sits under the heatmap. The shading uses the accent, or the log type color when the view has one log type. The per-log-type cards sit below the heatmap, in two or three columns on a wide screen and one column on a phone.

Each log type is a card: swatch, icon, name, the count for that period, the last date, and days since. Days since reads "Today", "Yesterday", "N days ago", or "Not logged yet". Current streak and longest streak stay on the card when `trackStreaks` is true. When it is false, those lines are left out and days since is the large figure, for example "Filter changed" and "42 days ago". The card uses `logTypeColor` for its accent.

A track with no log types points to the Types tab. A track with log types and no entries points to the calendar. Loading is a skeleton of the heatmap and the cards.

The log type editor has a Show streaks switch. It is on for a new log type. Turning it off saves `trackStreaks` as false.

## curl

Replace the token and the id. The API in local development listens on `http://localhost:5080`.

```bash
curl -s "http://localhost:5080/api/v1/stats?trackId=$TRACK_ID&today=2026-11-24" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/stats?trackId=$TRACK_ID&period=year&ref=2026-06-01&today=2026-11-24" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/stats?trackId=$TRACK_ID&period=all&today=2026-11-24" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/stats?today=2026-11-24" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/stats?trackId=$TRACK_ID&trackId=$OTHER_TRACK_ID&today=2026-11-24" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```
