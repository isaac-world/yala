# Entries

An entry records that a log type happened on a calendar date. The date has no time zone. A note is optional. Several entries on one day are allowed, including several of the same log type. Past and future dates are allowed.

Ownership is Entry → Log Type → Track → User. Another user's id is a 404. The table is in the [entity-relationship diagram](erd.md). Counts and streaks for these entries are in [Statistics](statistics.md).

Deleting a log type deletes its entries. Deleting a track deletes its log types and, through them, its entries. `entryCount` on a track or log type is the number of those entries.

## Routes

All of these require a bearer access token.

| Method and path | Body or query | Success |
| --- | --- | --- |
| `GET /api/v1/entries?trackId=&logTypeId=&from=&to=` | `from` and `to` select an inclusive range (at most 366 days). Omit both with `logTypeId` for that type's full history. `trackId` may be repeated. `logTypeId` is optional when a date range is set | The entries in that inclusive range (or the log type's full history), by date, then by creation |
| `POST /api/v1/entries` | `{ "logTypeId", "date", "note"? }` | `201` and the new entry |
| `POST /api/v1/entries/range` | `{ "logTypeId", "date", "endDate", "note"? }` | `201` when at least one day is created, `200` when every day is skipped |
| `GET /api/v1/entries/{id}` | | One entry |
| `PATCH /api/v1/entries/{id}` | `{ "date"?, "note"?, "logTypeId"? }` | The updated entry |
| `DELETE /api/v1/entries/{id}` | | `204`. That day only |
| `DELETE /api/v1/entries/{id}/range` | | `204`. Every entry that shares that entry's `rangeId` |

A response is `{ id, trackId, logTypeId, date, note, createdAt, updatedAt, rangeId }`. `date` is `YYYY-MM-DD`. `note` is null when there is no note. `createdAt` and `updatedAt` are UTC. `trackId` is the track that owns the entry's log type. `rangeId` is a UUID v7 shared by entries logged together, or null when the entry stands alone.

On PATCH, a field that is left out stays as it is. `note` set to null or blank clears the note. The log type can change only to another log type on the same track. Sending `date` or `logTypeId` clears that entry's `rangeId`. A note-only edit keeps it. There is no edit-the-whole-range route.

`from` and `to` are inclusive when both are set. `from` after `to` is rejected. A range longer than 366 days is rejected, so a month or a leap year fits and an open-ended history does not. The cap is the same when `trackId` is omitted. Omit `from` and `to` together with `logTypeId` to list every entry of that log type (used by the Stats per-type overview). Omitting the dates without a log type is rejected.

`trackId` selects tracks. Omit it to list every track of the signed-in user. Send one `trackId` to keep that track. Repeat `trackId` to combine those checked tracks and leave the others out. Repeating the same id still means that one track. The order is still date, then creation time. Create, update, and delete are unchanged: a new entry still sends `logTypeId`. `logTypeId` on the list is optional. When any `trackId` is set, that log type must belong to one of those tracks. When `trackId` is omitted, the log type only has to belong to the signed-in user. A `trackId` that is not the signed-in user's rejects the whole list with 404 `track_not_found`.

## Logging a range

`date` is the first day and `endDate` is the last day. Both ends are included. Every calendar day is included, including weekends. The same note is trimmed and stored on each created day. A blank note is no note. The note is at most 280 characters. More than 366 inclusive days is rejected. 366 days is accepted.

A day that already has an entry of that log type is skipped. Other log types on that day stay as they are. `POST /api/v1/entries` still allows several entries of the same type on one day. That skip rule is only for `POST /api/v1/entries/range`.

Created entries share a new `rangeId` when two or more days are created. A request that creates one day stores no `rangeId`, the same as a normal create. The response `rangeId` is null when fewer than two days were created, including when every day was skipped. The body is `{ rangeId, created, createdCount, skippedCount }`. `created` is the new entries, in date order. `createdCount` plus `skippedCount` is the number of inclusive days.

`DELETE /api/v1/entries/{id}` deletes that one day. When that leaves a single entry in the range, that entry's `rangeId` is cleared. The same clear happens when a date or log type edit leaves a single entry in the range. `DELETE /api/v1/entries/{id}/range` deletes every entry that shares the `rangeId`, in one transaction. Entries outside the range stay.

These are still ordinary entries. List, calendar, and statistics queries do not treat them differently. The list-query window above is a separate check from this create. The web add form is in [Requirements](../requirements.md#main-page-and-statistics).

Business failures use `{ "error", "message" }`.

| Status | When |
| --- | --- |
| 404 | The track, log type, or entry is not the signed-in user's |
| 422 `invalid_date_range` | `from` is after `to`, or `endDate` is before `date` |
| 422 `date_range_too_long` | The inclusive range is longer than 366 days |
| 422 `different_track` | The log type is not on a selected track |
| 422 `not_in_range` | `DELETE /api/v1/entries/{id}/range` is used on an entry with no `rangeId` |
| 400 | The body or the required query fields fail FluentValidation (for example a missing `from`, `to`, or `endDate`, or a note longer than 280 characters) |

## curl

Replace the token and the ids. The API in local development listens on `http://localhost:5080`.

```bash
curl -s "http://localhost:5080/api/v1/entries?trackId=$TRACK_ID&from=2026-11-01&to=2026-11-30" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/entries?logTypeId=$LOG_TYPE_ID" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/entries?from=2026-11-01&to=2026-11-30" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s "http://localhost:5080/api/v1/entries?trackId=$TRACK_ID&trackId=$OTHER_TRACK_ID&from=2026-11-01&to=2026-11-30" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s -X POST http://localhost:5080/api/v1/entries \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"logTypeId\":\"$LOG_TYPE_ID\",\"date\":\"2026-11-02\",\"note\":\"easy pace\"}"

curl -s -X PATCH http://localhost:5080/api/v1/entries/$ENTRY_ID \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"note":null}'

curl -s -X POST http://localhost:5080/api/v1/entries/range \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"logTypeId\":\"$LOG_TYPE_ID\",\"date\":\"2026-01-01\",\"endDate\":\"2026-01-20\",\"note\":\"vacation\"}"

curl -s -X DELETE http://localhost:5080/api/v1/entries/$ENTRY_ID \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s -X DELETE http://localhost:5080/api/v1/entries/$ENTRY_ID/range \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```
