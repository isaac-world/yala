# Export and import

A signed-in user can download every track, log type, and entry they own, and can replace that data from the same kind of file. The file is one versioned JSON document. It has no database ids and no account data: no email, no password hash, and no tokens. Another user's rows stay as they are.

The web app asks before it sends an import. That screen is not part of these endpoints.

## Document

`version` is `1`. `exportedAt` is the UTC time the file was written.

Tracks are listed in position order. That array order is the order. Exactly one track has `isDefault` set to true.

Each track lists its log types in position order. A log type has:

| Field | Meaning |
| --- | --- |
| `name` | 1 to 100 characters |
| `color` | A palette key: `sage`, `lilac`, `amber`, `slate`, `lake`, `clay`, `rose`, or `olive`. See [ADR 0004](../architecture/adr-0004-log-type-color-keys.md) |
| `iconKind` | `none`, `emoji`, or `text` |
| `iconValue` | Null, one emoji, or one or two letters or digits |
| `trackStreaks` | When false, streak fields stay empty. Omitting it means true |

Entries follow the tracks. An entry does not contain an id. `track` is the index of the track in `tracks`, starting at 0. `logType` is the index of the log type in that track's `logTypes`, starting at 0. `date` is a calendar date, `YYYY-MM-DD`. `note` is null when there is no note, and at most 280 characters. Several entries on one day are kept.

`range` is an optional document-local index, starting at 0. Entries logged together share one index. The file does not contain the database `rangeId`. Standalone entries omit `range`. On import, two or more entries that share a `range` value receive one new `rangeId`. A value on only one entry, or a missing `range`, stores no `rangeId`, so a file written before range logging still imports. `version` stays `1`. Unknown fields are ignored.

Entries are ordered by track position, then by date, then by the time they were logged. A blank note is stored as no note. `Sage` is stored as `sage`. Unknown fields are ignored.

```json
{
  "version": 1,
  "exportedAt": "2026-11-24T12:00:00+00:00",
  "tracks": [
    {
      "name": "Health",
      "isDefault": false,
      "logTypes": [
        {
          "name": "Run",
          "color": "sage",
          "iconKind": "emoji",
          "iconValue": "🏃",
          "trackStreaks": true
        },
        {
          "name": "Filter",
          "color": "slate",
          "iconKind": "none",
          "iconValue": null,
          "trackStreaks": false
        }
      ]
    },
    {
      "name": "My Track",
      "isDefault": true,
      "logTypes": []
    }
  ],
  "entries": [
    {
      "track": 0,
      "logType": 0,
      "date": "2026-01-01",
      "note": "vacation",
      "range": 0
    },
    {
      "track": 0,
      "logType": 0,
      "date": "2026-01-02",
      "note": "vacation",
      "range": 0
    },
    {
      "track": 0,
      "logType": 1,
      "date": "2026-01-15",
      "note": null
    },
    {
      "track": 0,
      "logType": 0,
      "date": "2026-11-02",
      "note": "easy pace"
    }
  ]
}
```

## Routes

Both require a bearer access token.

| Method and path | Body | Success |
| --- | --- | --- |
| `GET /api/v1/export` | | `200`, a JSON file. `Content-Disposition` is `attachment`, and the name is `yala-export-YYYY-MM-DD.json` using the UTC date of `exportedAt` |
| `POST /api/v1/import` | The document, `Content-Type: application/json` | `204` |

The import body must be 64 MiB (67,108,864 bytes) or smaller. A larger body is `413` with `{ "error": "import_too_large", "message": "An import must be 64 MiB or smaller." }`. That size is enough for a long history of notes. Other routes keep the server's smaller limit.

The whole document is checked before anything is written. If it is invalid, nothing changes. The response is `422` with `{ "error", "message" }`.

| Status | When |
| --- | --- |
| 401 | Not signed in |
| 413 `import_too_large` | The body is larger than 64 MiB |
| 422 `unknown_version` | `version` is not 1 |
| 422 `exported_at_required` | `exportedAt` is missing |
| 422 `tracks_required` | `tracks` is missing |
| 422 `entries_required` | `entries` is missing |
| 422 `log_types_required` | A track has no log type list |
| 422 `default_track_required` | There is not exactly one default track |
| 422 `invalid_track_name` | A track name is blank or longer than 100 characters |
| 422 `invalid_log_type_name` | A log type name is blank or longer than 100 characters |
| 422 `invalid_log_type_color` | The color is not a palette key |
| 422 `invalid_log_type_icon` | The icon is not none, one emoji, or one or two letters or digits |
| 422 `unknown_reference` | An entry's track or log type index is not in the document |
| 422 `entry_date_required` | An entry has no date |
| 422 `note_too_long` | A note is longer than 280 characters |
| 422 `invalid_export` | A track, log type, or entry in a list is null |
| 400 | The body is missing or is not JSON |

A valid import deletes that user's tracks, log types, and entries and inserts the document, in one transaction. Only the signed-in user's rows are deleted.

## curl

Replace the token. The API in local development listens on `http://localhost:5080`.

```bash
curl -s -D - http://localhost:5080/api/v1/export \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -o yala-export.json

curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST http://localhost:5080/api/v1/import \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary @yala-export.json
```
