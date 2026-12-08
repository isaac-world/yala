# Entity-relationship diagram

Yala stores one user's logs in a single SQLite file. Every id is a UUID v7. There are no sequential integer ids.

An entry does not point at a user directly. Ownership is Entry → Log Type → Track → User. Queries always start from the signed-in user. Another user's id is a 404 ([#29](https://github.com/isaac-world/yala/issues/29), [#35](https://github.com/isaac-world/yala/issues/35), [#42](https://github.com/isaac-world/yala/issues/42)).

```mermaid
erDiagram
    USER ||--o{ REFRESH_TOKEN : "has, cascade delete"
    USER ||--o{ PASSWORD_RESET_TOKEN : "has, cascade delete"
    USER ||--o{ TRACK : "owns, cascade delete"
    TRACK ||--o{ LOG_TYPE : "contains, cascade delete"
    LOG_TYPE ||--o{ ENTRY : "records, cascade delete"
    REFRESH_TOKEN |o--o| REFRESH_TOKEN : "replaced by"

    USER {
        uuid id PK
        string email UK "trimmed, stored lowercase"
        string passwordHash
        datetime createdAt
    }
    REFRESH_TOKEN {
        uuid id PK
        uuid userId FK
        string tokenHash "SHA-256 of the secret"
        datetime expiresAt
        datetime revokedAt "null while active"
        uuid replacedByTokenId "id only, not a foreign key"
    }
    PASSWORD_RESET_TOKEN {
        uuid id PK
        uuid userId FK
        string tokenHash "SHA-256 of the secret"
        datetime expiresAt
        datetime usedAt "null until used"
    }
    TRACK {
        uuid id PK
        uuid userId FK
        string name "1 to 100 characters"
        int position
        bool isDefault "exactly one per user"
    }
    LOG_TYPE {
        uuid id PK
        uuid trackId FK
        string name "1 to 100 characters"
        string color "palette key, not a hex"
        string iconKind "none, emoji, or text"
        string iconValue "null, one emoji, or 1-2 letters or digits"
        int position
        bool trackStreaks "true unless this log type skips streaks"
    }
    ENTRY {
        uuid id PK
        uuid logTypeId FK
        date date "calendar date, no time zone"
        string note "null, or at most 280 characters"
        datetime createdAt
        datetime updatedAt
        uuid rangeId "null, or shared by entries logged as one range"
    }
```

## Cascades

Deletes are database cascades. The web app still asks first and shows the counts ([#61](https://github.com/isaac-world/yala/issues/61)).

| When this is deleted | These rows go with it | Rule |
| --- | --- | --- |
| User | Refresh tokens, password-reset tokens, tracks | A user row owns all of that account |
| Track | Its log types, and through them its entries | [#29](https://github.com/isaac-world/yala/issues/29). The only remaining track cannot be deleted (409). Deleting the default track makes the next track, by position, the default ([#30](https://github.com/isaac-world/yala/issues/30)) |
| Log type | Its entries | [#31](https://github.com/isaac-world/yala/issues/31) |
| Entry | Nothing else | A single log line |

`REFRESH_TOKEN.replacedByTokenId` stores the id of the newer token after a rotation. It is not a database foreign key, so deleting one token leaves the token that replaced it, and deleting a user can remove every token in one cascade.

## What is stored today

The auth migration creates `Users`, `RefreshTokens`, `PasswordResetTokens`, and `Tracks`. The log type migration adds `LogTypes`. The entries migration adds `Entries`. A later migration adds `LogTypes.TrackStreaks`, and existing rows are true. A later migration adds nullable `Entries.RangeId`. Existing rows stay null. `entryCount` on a track or a log type is the number of those rows. Deleting a log type or a track deletes the entries by cascade.

| Secret | Lifetime | Stored as |
| --- | --- | --- |
| Access token | 15 minutes | Not stored. It is an HS256 JWT. |
| Refresh token | 30 days | SHA-256 hash, plus `revokedAt` and `replacedByTokenId` |
| Password reset token | 1 hour | SHA-256 hash, plus `usedAt` |

`IX_Tracks_OneDefaultPerUser` is a partial unique index on `userId` where `isDefault` is true. Registration creates that one default track and names it "My Track".

## Constraints worth keeping visible

- Email is unique ([#17](https://github.com/isaac-world/yala/issues/17)).
- Exactly one track per user is the default. A partial unique index enforces that ([#33](https://github.com/isaac-world/yala/issues/33)).
- A log type color is a palette key (`sage`, `lilac`, `amber`, `slate`, `lake`, `clay`, `rose`, `olive`), not a hex ([ADR 0004](adr-0004-log-type-color-keys.md)).
- A note is trimmed. A blank note is stored as null. Longer than 280 characters is rejected ([#36](https://github.com/isaac-world/yala/issues/36), [#41](https://github.com/isaac-world/yala/issues/41)).
- An entry can move only to a log type on the same track ([#37](https://github.com/isaac-world/yala/issues/37)).
- Several entries on the same day are allowed, including several of the same log type ([#4](https://github.com/isaac-world/yala/issues/4)). There is no unique constraint on log type and date.
- `trackStreaks` is true unless the log type is one where a streak is the wrong question. Count, last date, and days since still apply. How the streaks are calculated is in [Statistics](statistics.md).
- `IX_Entries_LogTypeId` supports the foreign key. `IX_Entries_LogTypeId_Date` supports the month query (log type, then date). `IX_Entries_RangeId` supports deleting every entry that shares a range id.
- `rangeId` is a nullable UUID v7. Entries logged together as one date range share it. A standalone entry, including a range that creates only one day, stores null. The application clears the last remaining `rangeId` when a group would otherwise hold a single entry.
- A list of entries asks for an inclusive range of at most 366 days ([#38](https://github.com/isaac-world/yala/issues/38), [#40](https://github.com/isaac-world/yala/issues/40)).
- Refresh tokens and reset tokens are stored only as hashes ([#19](https://github.com/isaac-world/yala/issues/19), [#25](https://github.com/isaac-world/yala/issues/25)).
