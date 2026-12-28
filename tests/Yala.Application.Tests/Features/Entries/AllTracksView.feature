Feature: All tracks view

  Scenario: List entries across every track
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I log "Run" on "2026-10-31" with note "before"
    And I log "Swim" on "2026-11-02" with note "laps"
    And I log "Run" on "2026-11-02" with note "later"
    And I log "Swim" on "2026-12-01" with note "after"
    And I list entries from "2026-11-01" to "2026-11-30" across every track
    Then the listed entries are:
      | date       | logType | note  | track    |
      | 2026-11-02 | Swim    | laps  | Health   |
      | 2026-11-02 | Run     | later | My Track |

  Scenario: Listing one track stays limited to that track
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I log "Run" on "2026-11-02" with note "easy"
    And I log "Swim" on "2026-11-03" with note "laps"
    And I list entries from "2026-11-01" to "2026-11-30" on track "Health"
    Then the listed entries are:
      | date       | logType | note | track  |
      | 2026-11-03 | Swim    | laps | Health |

  Scenario: A log type filter works without a track
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I log "Run" on "2026-11-02" with note "easy"
    And I log "Swim" on "2026-11-03" with note "laps"
    And I log "Swim" on "2026-12-01" with note "after"
    And I list entries of "Swim" from "2026-11-01" to "2026-11-30" across every track
    Then the listed entries are:
      | date       | logType | note | track  |
      | 2026-11-03 | Swim    | laps | Health |

  Scenario: A log type without dates returns that type's full history
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Filter" with color "slate" and no icon
    And I add a log type named "Run" with color "sage" and no icon
    And I log "Filter" on "2024-01-01" with note "first"
    And I log "Run" on "2025-06-01" with note "other"
    And I log "Filter" on "2026-11-24" with note "latest"
    And I list every entry of "Filter" across every track
    Then the listed entries are:
      | date       | logType | note   | track    |
      | 2024-01-01 | Filter  | first  | My Track |
      | 2026-11-24 | Filter  | latest | My Track |

  Scenario: A start date after the end date is rejected without a track
    Given a user "ada@example.com" with password "correct-horse"
    When I try to list entries from "2026-11-30" to "2026-11-01" across every track
    Then the list is rejected because the date range is invalid

  Scenario: A range longer than 366 days is rejected without a track
    Given a user "ada@example.com" with password "correct-horse"
    When I try to list entries from "2024-01-01" to "2025-01-01" across every track
    Then the list is rejected because the date range is too long

  Scenario: Statistics across every track
    Given a user "ada@example.com" with password "correct-horse"
    When I create a track named "Health"
    And I create a track named "Empty"
    And I reorder the tracks to:
      | name     |
      | Health   |
      | My Track |
      | Empty    |
    And I add a log type named "Walk" on track "Health"
    And I add a log type named "Swim" on track "Health"
    And I add a log type named "Rest" with no icon
    And I add a log type named "Run" with color "sage" and no icon
    And I log "Swim" on "2026-11-02" with no note
    And I log "Run" on "2026-11-03" with no note
    And I ask for statistics on "2026-11-24" across every track
    Then the statistics have no track
    And the statistics period is "month" from "2026-11-01" to "2026-11-30"
    And the statistics log types across tracks are:
      | name | track    |
      | Walk | Health   |
      | Swim | Health   |
      | Rest | My Track |
      | Run  | My Track |
    And "Walk" has a count of 0
    And "Swim" has a count of 1
    And "Rest" has a count of 0
    And "Run" has a count of 1

  Scenario: Statistics for one track stay on that track
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I log "Swim" on "2026-11-02" with no note
    And I log "Run" on "2026-11-03" with no note
    And I ask for statistics on "2026-11-24" for track "Health"
    Then the statistics track is "Health"
    And the statistics log types are:
      | name |
      | Swim |
    And "Swim" belongs to track "Health"
    And "Swim" has a count of 1

  Scenario: Checked tracks combine and an unchecked track is left out
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I create a track named "Home"
    And I add a log type named "Cook" on track "Home"
    And I log "Cook" on "2026-11-02" with note "soup"
    And I log "Swim" on "2026-11-02" with note "laps"
    And I log "Run" on "2026-11-03" with note "later"
    And I list entries from "2026-11-01" to "2026-11-30" on tracks:
      | name     |
      | Health   |
      | My Track |
    Then the listed entries are:
      | date       | logType | note  | track    |
      | 2026-11-02 | Swim    | laps  | Health   |
      | 2026-11-03 | Run     | later | My Track |

  Scenario: A log type filter stays inside the checked tracks
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I create a track named "Health"
    And I add a log type named "Swim" on track "Health"
    And I create a track named "Home"
    And I add a log type named "Cook" on track "Home"
    And I log "Run" on "2026-11-02" with note "easy"
    And I log "Swim" on "2026-11-03" with note "laps"
    And I log "Cook" on "2026-11-04" with note "soup"
    And I list entries of "Swim" from "2026-11-01" to "2026-11-30" on tracks:
      | name     |
      | My Track |
      | Health   |
    Then the listed entries are:
      | date       | logType | note | track  |
      | 2026-11-03 | Swim    | laps | Health |
    When I try to list entries of "Cook" from "2026-11-01" to "2026-11-30" on tracks:
      | name     |
      | My Track |
      | Health   |
    Then the list is rejected because the log type is on another track

  Scenario: Statistics for checked tracks leave the others out
    Given a user "ada@example.com" with password "correct-horse"
    When I create a track named "Health"
    And I create a track named "Home"
    And I create a track named "Empty"
    And I reorder the tracks to:
      | name     |
      | Home     |
      | Health   |
      | My Track |
      | Empty    |
    And I add a log type named "Cook" on track "Home"
    And I add a log type named "Walk" on track "Health"
    And I add a log type named "Swim" on track "Health"
    And I add a log type named "Rest" with no icon
    And I add a log type named "Run" with color "sage" and no icon
    And I log "Cook" on "2026-11-02" with no note
    And I log "Swim" on "2026-11-02" with no note
    And I log "Run" on "2026-11-03" with no note
    And I ask for statistics on "2026-11-24" for tracks:
      | name     |
      | My Track |
      | Health   |
    Then the statistics have no track
    And the statistics log types across tracks are:
      | name | track    |
      | Walk | Health   |
      | Swim | Health   |
      | Rest | My Track |
      | Run  | My Track |
    And "Walk" has a count of 0
    And "Swim" has a count of 1
    And "Rest" has a count of 0
    And "Run" has a count of 1

  Scenario: One user does not see another user's entries or statistics
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-02" with note "easy"
    And a user "bea@example.com" with password "correct-horse"
    And I list entries from "2026-11-01" to "2026-11-30" across every track for "ada@example.com"
    Then the listed entries for "ada@example.com" are:
      | date       | logType | note | track    |
      | 2026-11-02 | Run     | easy | My Track |
    When I list entries from "2026-11-01" to "2026-11-30" across every track for "bea@example.com"
    Then the listed entries are empty
    When I ask for statistics on "2026-11-24" across every track for "bea@example.com"
    Then the statistics have no track
    And the statistics log types are empty
    When I ask for statistics on "2026-11-24" across every track for "ada@example.com"
    Then the statistics have no track
    And the statistics log types are:
      | name |
      | Run  |
    And "Run" belongs to track "My Track"
