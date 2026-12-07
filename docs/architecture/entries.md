# Entries

An entry records that a log type happened on a calendar date. The date has no time zone. A note is optional. Several entries on one day are allowed, including several of the same log type. Past and future dates are allowed.

Ownership is Entry → Log Type → Track → User. Another user's id is a 404. The table is in the [entity-relationship diagram](erd.md). Counts and streaks for these entries are in [Statistics](statistics.md).

Deleting a log type deletes its entries. Deleting a track deletes its log types and, through them, its entries. `entryCount` on a track or log type is the number of those entries.

## Routes

All of these require a bearer access token.

| Method and path | Body or query | Success |
| --- | --- | --- |
| `GET /api/v1/entries?trackId=&logTypeId=&from=&to=` | `from` and `to` are required. `trackId` may be repeated. `logTypeId` is optional | The entries in that inclusive range, by date, then by creation |
| `POST /api/v1/entries` | `{ "logTypeId", "date", "note"? }` | `201` and the new entry |
| `GET /api/v1/entries/{id}` | | One entry |
| `PATCH /api/v1/entries/{id}` | `{ "date"?, "note"?, "logTypeId"? }` | The updated entry |
| `DELETE /api/v1/entries/{id}` | | `204` |

A response is `{ id, trackId, logTypeId, date, note, createdAt, updatedAt }`. `date` is `YYYY-MM-DD`. `note` is null when there is no note. `createdAt` and `updatedAt` are UTC. `trackId` is the track that owns the entry's log type.

On PATCH, a field that is left out stays as it is. `note` set to null or blank clears the note. The log type can change only to another log type on the same track.

`from` and `to` are inclusive. `from` after `to` is rejected. A range longer than 366 days is rejected, so a month or a leap year fits and an open-ended history does not. The cap is the same when `trackId` is omitted.

`trackId` selects tracks. Omit it to list every track of the signed-in user. Send one `trackId` to keep that track. Repeat `trackId` to combine those checked tracks and leave the others out. Repeating the same id still means that one track. The order is still date, then creation time. Create, update, and delete are unchanged: a new entry still sends `logTypeId`. `logTypeId` on the list is optional. When any `trackId` is set, that log type must belong to one of those tracks. When `trackId` is omitted, the log type only has to belong to the signed-in user. A `trackId` that is not the signed-in user's rejects the whole list with 404 `track_not_found`.

Business failures use `{ "error", "message" }`.

| Status | When |
| --- | --- |
| 404 | The track, log type, or entry is not the signed-in user's |
| 422 `invalid_date_range` | `from` is after `to` |
| 422 `date_range_too_long` | The inclusive range is longer than 366 days |
| 422 `different_track` | The log type is not on a selected track |
| 400 | The body or the required query fields fail FluentValidation (for example a missing `from` or `to`, or a note longer than 280 characters) |

## curl

Replace the token and the ids. The API in local development listens on `http://localhost:5080`.

```bash
curl -s "http://localhost:5080/api/v1/entries?trackId=$TRACK_ID&from=2026-11-01&to=2026-11-30" \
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

curl -s -X DELETE http://localhost:5080/api/v1/entries/$ENTRY_ID \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```
