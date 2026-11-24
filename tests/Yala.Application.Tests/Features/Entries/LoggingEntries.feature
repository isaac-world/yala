Feature: Logging entries

  Scenario: Log an entry with a note and without a note
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-02" with note "  easy pace  "
    And I log "Run" on "2026-11-03" with no note
    Then the entry on "2026-11-02" has note "easy pace"
    And the entry on "2026-11-03" has no note

  Scenario: Log two entries of the same log type on the same day
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-02" with note "morning"
    And I log "Run" on "2026-11-02" with note "evening"
    Then there are 2 entries of "Run" on "2026-11-02"
    And "Run" has 2 entries
    And the default track has 2 entries

  Scenario: Reject a note longer than 280 characters
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-02" with a note of 281 characters
    Then the entry is rejected because the note is too long
    And there are no entries

  Scenario: Move an entry to another log type in the same track
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I add a log type named "Walk" with color "lilac" and no icon
    And I log "Run" on "2026-11-02" with note "easy"
    And I move the latest entry to "Walk"
    Then the latest entry is a "Walk" entry

  Scenario: Reject a move to a log type on another track
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I log "Run" on "2026-11-02" with no note
    And I move the latest entry to "Swim"
    Then the move is rejected because the log type is on another track
    And the latest entry is a "Run" entry

  Scenario: List entries for a month
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I add a log type named "Rest" with no icon
    And I log "Run" on "2026-10-31" with note "before"
    And I log "Rest" on "2026-11-01" with note "first"
    And I log "Rest" on "2026-11-02" with note "morning"
    And I log "Run" on "2026-11-02" with note "evening"
    And I log "Run" on "2026-11-30" with note "last"
    And I log "Run" on "2026-12-01" with note "after"
    And I list entries from "2026-11-01" to "2026-11-30"
    Then the listed entries are:
      | date       | logType | note    |
      | 2026-11-01 | Rest    | first   |
      | 2026-11-02 | Rest    | morning |
      | 2026-11-02 | Run     | evening |
      | 2026-11-30 | Run     | last    |
