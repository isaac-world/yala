# Domain language

Part of the [project instructions](../../AGENTS.md). Use these terms in code, tests, docs, and conversation.

| Term | Meaning |
| --- | --- |
| `User` | An account. Email (trimmed, stored lowercase, unique) and a password hash |
| `Track` | A group of log types that belong to one user. Name is 1 to 100 characters. Has a position |
| Default track | The one default track. Exactly one per user. Registration creates it and names it "My Track". It opens on a first visit, and when the remembered tracks no longer exist |
| `LogType` | One kind of thing you can log inside a track. Name (1 to 100 characters), color (a palette key: sage, lilac, amber, slate, lake, clay, rose, or olive), optional icon, a position, and `trackStreaks` (default true) |
| Icon | Optional. None, one emoji, or one or two letters or digits. Kind is `none`, `emoji`, or `text` |
| `Entry` | A record that a log type happened on a calendar date. No time zone. Several entries on one day are allowed, including several of the same type. Past and future dates are allowed |
| `EntryNote` | Optional text on an entry. Trimmed. A blank note counts as no note and is stored as null ([#36](https://github.com/isaac-world/yala/issues/36), [#41](https://github.com/isaac-world/yala/issues/41)). At most 280 characters |
| `RangeId` | Nullable UUID v7 on an entry. Entries logged together as one date range share it. Absent when the entry stands alone, including a range that creates only one day. It stays only while at least two entries share it |
| `Streak` | A run of consecutive calendar days with at least one entry of that log type. Several entries on one day count as one day |
| `TrackStreaks` | Whether that log type keeps streaks. Default true. When false, current and longest streaks are empty. Count, last date, and days since still apply. A filter change is the kind of log type that turns this off |
| `CurrentStreak` | The streak that is alive when the last entry is today or yesterday. Otherwise it is 0. Empty when `trackStreaks` is false |
| `LongestStreak` | The longest streak in the whole history of that log type, using entries on or before `today`. Empty when `trackStreaks` is false |
| `DaysSinceLast` | The client's `today` minus the last entry date. Empty when there is no entry. Uses the whole history, not only the selected period. The last date is the latest entry on or before `today`. A future entry does not count as the last date |

Weeks start on Monday. The client sends `today`. The server never applies a time zone.

The tables are in the [entity-relationship diagram](erd.md). How a streak is calculated is in [Statistics](statistics.md). v1 behaviour is in [Requirements](../requirements.md).
