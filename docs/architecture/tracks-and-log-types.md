# Tracks and log types

A track groups log types for one user. Registration creates one default track named "My Track". The signed-in user is the only scope: another user's id is a 404. The decision to store a palette key instead of a hex is [ADR 0004](adr-0004-log-type-color-keys.md). The tables are in the [entity-relationship diagram](erd.md).

`entryCount` is the number of entries on that track or log type. Deleting a track deletes its log types and their entries. Deleting a log type deletes its entries. The entry routes are in [Entries](entries.md). Counts and streaks are in [Statistics](statistics.md).

## Routes

All of these require a bearer access token.

| Method and path | Body | Success |
| --- | --- | --- |
| `GET /api/v1/tracks` | | The user's tracks, by position |
| `POST /api/v1/tracks` | `{ "name" }` | `201` and the new track, added last |
| `GET /api/v1/tracks/{id}` | | One track, including `logTypeCount` and `entryCount` |
| `PATCH /api/v1/tracks/{id}` | `{ "name"?, "isDefault"? }` | The updated track |
| `DELETE /api/v1/tracks/{id}` | | `204` |
| `PUT /api/v1/tracks/order` | `{ "trackIds" }` | The tracks in the new order |
| `GET /api/v1/tracks/{id}/log-types` | | That track's log types, each with `entryCount` |
| `POST /api/v1/tracks/{id}/log-types` | `{ "name", "color"?, "iconKind"?, "iconValue"?, "trackStreaks"? }` | `201` and the new log type |
| `PUT /api/v1/tracks/{id}/log-types/order` | `{ "logTypeIds" }` | The log types in the new order |
| `PATCH /api/v1/log-types/{id}` | `{ "name"?, "color"?, "iconKind"?, "iconValue"?, "trackStreaks"? }` | The updated log type |
| `DELETE /api/v1/log-types/{id}` | | `204` |

A track response is `{ id, name, position, isDefault, logTypeCount, entryCount }`. A log type response is `{ id, trackId, name, color, iconKind, iconValue, position, trackStreaks, entryCount }`. `color` is a palette key. `iconKind` is `none`, `emoji`, or `text`. `iconValue` is null, one emoji, or one or two letters or digits. `trackStreaks` defaults to true. Set it to false for a log type where the useful question is how long since the last time, such as changing a water faucet filter. Omitting it on create leaves it true. Omitting it on PATCH leaves it as it is.

Business failures use `{ "error", "message" }`.

| Status | When |
| --- | --- |
| 404 | The track or log type is not the signed-in user's |
| 409 `only_track` | That was the only track |
| 422 `default_required` | The body sets `isDefault` to false |
| 422 `invalid_track_order` / `invalid_log_type_order` | The id list is not each row of that set exactly once |
| 422 `invalid_log_type_color` | The color is not a palette key |
| 422 `invalid_log_type_icon` | The icon is not none, one emoji, or one or two letters or digits |
| 400 | The body fails FluentValidation (for example a blank name) |

Making a track the default clears the previous default in the same transaction. Deleting the default promotes the next track by position. If the deleted track was last, the first remaining track becomes the default. Omitting `color` on create picks the next palette key.

## Web

The Types tab (`/types`) lists the signed-in user's tracks. From 1024px the same screen is two panes: tracks on the left, and the selected track's log types on the right. `/types` selects the first track. Choosing a track updates the URL to `/types/{id}`. A phone shows one pane: the track list, then that track's log types with a back link. With no tracks, the empty state says so.

Each row keeps a "⋯" menu for Rename, Make default, Move up, Move down, and Delete. The menu trigger is at least 44px, has a name, and works with the keyboard. Rename turns the name into a field. Enter saves. Escape cancels. The only track has no delete action. Delete asks for confirmation and shows that track's log type count and entry count. Tracks have no color of their own.

A log type row shows a swatch from `logTypeColor`, the palette name, the icon, and the entry count. The name stays in ink. The swatch uses the current theme's `--yala-color-log-*` token for that key, so Quiet Iris and Dusk Plum, in light and dark, paint the same key differently. Create and edit choose a key from sage, lilac, amber, slate, lake, clay, rose, and olive, and an icon of none, one emoji, or one or two letters or digits. Show streaks is on by default. Turn it off for a log type you only want to time since, such as changing a filter. That saves `trackStreaks`. Delete asks for confirmation and shows the entry count. Loading is a skeleton. A track with no log types says so.

## curl

Replace the token and the ids. The API in local development listens on `http://localhost:5080`.

```bash
curl -s http://localhost:5080/api/v1/tracks \
  -H "Authorization: Bearer $ACCESS_TOKEN"

curl -s -X POST http://localhost:5080/api/v1/tracks \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Health"}'

curl -s -X PATCH http://localhost:5080/api/v1/tracks/$TRACK_ID \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"isDefault":true}'

curl -s -X PUT http://localhost:5080/api/v1/tracks/order \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"trackIds\":[\"$TRACK_ID\",\"$OTHER_TRACK_ID\"]}"

curl -s -X POST http://localhost:5080/api/v1/tracks/$TRACK_ID/log-types \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Run","color":"sage","iconKind":"emoji","iconValue":"🏃"}'

curl -s -X DELETE http://localhost:5080/api/v1/log-types/$LOG_TYPE_ID \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```
