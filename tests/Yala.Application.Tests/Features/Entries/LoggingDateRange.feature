Feature: Logging a date range

  # 2026-01-03 is a Saturday and 2026-01-04 is a Sunday. Both ends are included.
  Scenario: Log a range of days with one shared note
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-20" with note "  vacation  "
    Then the range result created 20 and skipped 0
    And there is a "Run" entry on every day from "2026-01-01" to "2026-01-20"
    And those created entries share one range id
    And the "Run" entry on "2026-01-01" has note "vacation"
    And the "Run" entry on "2026-01-03" has note "vacation"
    And the "Run" entry on "2026-01-04" has note "vacation"
    And the "Run" entry on "2026-01-20" has note "vacation"

  Scenario: A range of one day has no range id
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-01" with note "just today"
    Then the range result created 1 and skipped 0
    And the created entry has no range id
    And the "Run" entry on "2026-01-01" has note "just today"

  Scenario: A blank note on a range is no note
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-02-01" until "2026-02-02" with note "   "
    Then the range result created 2 and skipped 0
    And the "Run" entry on "2026-02-01" has no note
    And those created entries share one range id

  Scenario: Skip days that already have that log type
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I add a log type named "Walk" with color "lilac" and no icon
    And I log "Walk" on "2026-01-02" with note "stroll"
    And I log "Run" on "2026-01-03" with note "already"
    And I log "Run" from "2026-01-01" until "2026-01-04" with note "trip"
    Then the range result created 3 and skipped 1
    And those created entries share one range id
    And the "Run" entry on "2026-01-01" has note "trip"
    And the "Run" entry on "2026-01-02" has note "trip"
    And the "Run" entry on "2026-01-04" has note "trip"
    And the "Run" entry on "2026-01-03" has note "already"
    And the "Run" entry on "2026-01-03" has no range id
    And the "Walk" entry on "2026-01-02" has note "stroll"
    And the "Walk" entry on "2026-01-02" has no range id

  Scenario: A single day can still hold two entries of the same log type
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-01-01" with note "morning"
    And I log "Run" on "2026-01-01" with note "evening"
    Then there are 2 entries of "Run" on "2026-01-01"

  Scenario: Every day in the range is skipped
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-01-01" with note "a"
    And I log "Run" on "2026-01-02" with note "b"
    And I log "Run" from "2026-01-01" until "2026-01-02" with note "trip"
    Then the range result created 0 and skipped 2
    And the "Run" entry on "2026-01-01" has note "a"
    And the "Run" entry on "2026-01-02" has note "b"

  Scenario: An end date before the start date is rejected
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-20" until "2026-01-01" with note "nope"
    Then the range is rejected because "invalid_date_range"
    And there are no entries

  Scenario: A range longer than 366 days is rejected
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2024-01-01" until "2025-01-01" with no note
    Then the range is rejected because "date_range_too_long"
    And there are no entries

  Scenario: A range of 366 days is accepted
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2024-01-01" until "2024-12-31" with no note
    Then the range result created 366 and skipped 0
    And those created entries share one range id

  Scenario: A note longer than 280 characters creates nothing
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-03" with a note of 281 characters
    Then the range is rejected because "note_too_long"
    And there are no entries

  Scenario: Delete one day from a range and keep the other days together
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-03" with note "trip"
    And I delete the "Run" entry on "2026-01-02"
    Then there is no "Run" entry on "2026-01-02"
    And the "Run" entries on "2026-01-01" and "2026-01-03" share a range id

  Scenario: Deleting down to one entry clears that range id
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-02" with note "trip"
    And I delete the "Run" entry on "2026-01-02"
    Then there is no "Run" entry on "2026-01-02"
    And the "Run" entry on "2026-01-01" has no range id

  Scenario: Delete the whole range and leave other entries
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I add a log type named "Walk" with color "lilac" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-03" with note "trip"
    And I log "Walk" on "2026-01-02" with note "stroll"
    And I log "Run" on "2026-01-10" with note "later"
    And I delete the range of the "Run" entry on "2026-01-01"
    Then there is no "Run" entry on "2026-01-01"
    And there is no "Run" entry on "2026-01-02"
    And there is no "Run" entry on "2026-01-03"
    And the "Walk" entry on "2026-01-02" has note "stroll"
    And the "Run" entry on "2026-01-10" has note "later"

  Scenario: Delete the whole range of an entry that is not in a range
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-01-01" with note "solo"
    And I delete the range of the "Run" entry on "2026-01-01"
    Then the range delete is rejected because "not_in_range"
    And the "Run" entry on "2026-01-01" has note "solo"

  Scenario: Changing the date or the log type leaves the range
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I add a log type named "Walk" with color "lilac" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-03" with note "trip"
    And I move the "Run" entry on "2026-01-02" to date "2026-01-10"
    Then the "Run" entry on "2026-01-10" has no range id
    And the "Run" entry on "2026-01-10" has note "trip"
    And there is no "Run" entry on "2026-01-02"
    And the "Run" entries on "2026-01-01" and "2026-01-03" share a range id
    When I move the "Run" entry on "2026-01-03" to log type "Walk"
    Then the "Walk" entry on "2026-01-03" has no range id
    And the "Run" entry on "2026-01-01" has no range id

  Scenario: Changing only the note keeps the range id
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-03" with note "trip"
    And I set the note on "2026-01-02" to "edited"
    Then the "Run" entry on "2026-01-02" has note "edited"
    And the "Run" entries on "2026-01-01" and "2026-01-02" share a range id
    And the "Run" entry on "2026-01-03" has note "trip"
    And the "Run" entries on "2026-01-02" and "2026-01-03" share a range id

  Scenario: Export and import keep the range grouping without database ids
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-03" with note "trip"
    And I log "Run" on "2026-01-10" with note "solo"
    And I export the signed-in user's data
    Then the export groups "2026-01-01" through "2026-01-03" under one range index and omits "2026-01-10"
    When a user "bea@example.com" with password "correct-horse"
    And I import the export into "bea@example.com"
    Then "bea@example.com" has one shared range from "2026-01-01" through "2026-01-03"
    And "bea@example.com" has no range id on "2026-01-10"
    And the shared range id differs between "ada@example.com" and "bea@example.com"

  Scenario: An export without a range index imports as standalone entries
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" from "2026-01-01" until "2026-01-02" with note "trip"
    And I export the signed-in user's data
    And a user "bea@example.com" with password "correct-horse"
    And I import the export into "bea@example.com" without range indexes
    Then every entry owned by "bea@example.com" has no range id
    And "ada@example.com" has one shared range from "2026-01-01" through "2026-01-02"
