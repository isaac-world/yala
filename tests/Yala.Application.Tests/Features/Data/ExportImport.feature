Feature: Export and import

  Scenario: Export then import into another account gives the same tracks, log types and entries
    Given a user "ada@example.com" with password "correct-horse"
    When I create a track named "Health"
    And I add a log type named "Run" with color "sage" and emoji icon "🏃"
    And I add a log type named "Filter" with color "slate" and no icon
    And I stop tracking streaks for "Filter"
    And I add a log type named "Swim" on track "Health"
    And I log "Run" on "2026-11-02" with note "  easy pace  "
    And I log "Run" on "2026-11-02" with note "evening"
    And I log "Filter" on "2026-01-15" with no note
    And I log "Swim" on "2026-11-04" with note "laps"
    And I export the signed-in user's data
    And a user "bea@example.com" with password "correct-horse"
    And I import the export into "bea@example.com"
    Then "bea@example.com" has the exported tracks, log types, and entries
    And "ada@example.com" still has the exported tracks, log types, and entries

  Scenario: Import replaces existing data
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-02" with note "keep"
    And I export the signed-in user's data
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I log "Swim" on "2026-11-04" with note "gone"
    And I import the export into "ada@example.com"
    Then "ada@example.com" has the exported tracks, log types, and entries
    And "ada@example.com" has no track named "Health"

  Scenario Outline: An invalid export changes nothing
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-02" with note "keep"
    And I import an export that is "<problem>"
    Then the import is rejected because "<code>"
    And "ada@example.com" still has the log type "Run" and the note "keep" on "2026-11-02"

    Examples:
      | problem                       | code                   |
      | missing a default track       | default_track_required |
      | using a bad color             | invalid_log_type_color |
      | using a note that is too long | note_too_long          |
      | using an unknown version      | unknown_version        |
      | referring to a missing log type | unknown_reference    |
