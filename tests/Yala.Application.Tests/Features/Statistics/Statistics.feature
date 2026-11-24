Feature: Statistics

  Scenario: Counts for a month
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I add a log type named "Rest" with no icon
    And I add a log type named "Walk" with no icon
    And I log "Run" on "2026-10-31" with no note
    And I log "Run" on "2026-11-02" with no note
    And I log "Run" on "2026-11-02" with note "evening"
    And I log "Rest" on "2026-11-15" with no note
    And I log "Run" on "2026-12-01" with no note
    And I ask for "month" statistics on "2026-11-24" for "2026-11-15"
    Then the statistics period is "month" from "2026-11-01" to "2026-11-30"
    And the statistics log types are:
      | name |
      | Run  |
      | Rest |
      | Walk |
    And "Run" has a count of 2
    And "Rest" has a count of 1
    And "Walk" has a count of 0

  Scenario: Counts for a year
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2025-12-31" with no note
    And I log "Run" on "2026-01-01" with no note
    And I log "Run" on "2026-11-02" with no note
    And I log "Run" on "2027-01-01" with no note
    And I ask for "year" statistics on "2026-11-24" for "2026-06-01"
    Then the statistics period is "year" from "2026-01-01" to "2026-12-31"
    And "Run" has a count of 2

  Scenario: Counts for all time
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2025-12-31" with no note
    And I log "Run" on "2026-11-02" with no note
    And I log "Run" on "2027-01-01" with no note
    And I ask for "all" statistics on "2026-11-24"
    Then the statistics period is "all" and open
    And "Run" has a count of 3

  Scenario: Last date and days since when nothing is logged
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I ask for statistics on "2026-11-24"
    Then the statistics period is "month" from "2026-11-01" to "2026-11-30"
    And "Run" has a count of 0
    And "Run" has no last date
    And "Run" has no days since

  Scenario: Last date and days since use the whole history
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-20" with no note
    And I ask for "month" statistics on "2026-11-24" for "2026-10-01"
    Then "Run" has a count of 0
    And "Run" was last logged on "2026-11-20"
    And "Run" has days since 4

  Scenario: Current streak is alive when the last entry is today
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-22" with no note
    And I log "Run" on "2026-11-23" with no note
    And I log "Run" on "2026-11-24" with no note
    And I ask for "month" statistics on "2026-11-24"
    Then "Run" has a current streak of 3
    And "Run" has a longest streak of 3
    And "Run" has days since 0

  Scenario: Current streak is alive when the last entry is yesterday
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-22" with no note
    And I log "Run" on "2026-11-23" with no note
    And I ask for "month" statistics on "2026-11-24"
    Then "Run" has a current streak of 2
    And "Run" has days since 1

  Scenario: Current streak is broken when the last entry was two days ago
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-22" with no note
    And I ask for "month" statistics on "2026-11-24"
    Then "Run" has a current streak of 0
    And "Run" has a longest streak of 1
    And "Run" has days since 2

  Scenario: Two entries on one day count as one streak day
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-23" with note "morning"
    And I log "Run" on "2026-11-23" with note "evening"
    And I log "Run" on "2026-11-24" with no note
    And I ask for "month" statistics on "2026-11-24"
    Then "Run" has a count of 3
    And "Run" has a current streak of 2
    And "Run" has a longest streak of 2

  Scenario: Longest streak reaches across a gap
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-01" with no note
    And I log "Run" on "2026-11-02" with no note
    And I log "Run" on "2026-11-03" with no note
    And I log "Run" on "2026-11-04" with no note
    And I log "Run" on "2026-11-05" with no note
    And I log "Run" on "2026-11-23" with no note
    And I log "Run" on "2026-11-24" with no note
    And I ask for "all" statistics on "2026-11-24"
    Then "Run" has a current streak of 2
    And "Run" has a longest streak of 5

  Scenario: A future entry does not count as the last date
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I log "Run" on "2026-11-20" with no note
    And I log "Run" on "2026-11-30" with no note
    And I ask for "month" statistics on "2026-11-24"
    Then "Run" has a count of 2
    And "Run" was last logged on "2026-11-20"
    And "Run" has days since 4
    And "Run" has a current streak of 0
    And "Run" has a longest streak of 1

  Scenario: A log type without streaks shows only count and days since
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Filter" with color "slate" and no icon
    And I stop tracking streaks for "Filter"
    And I log "Filter" on "2026-11-22" with no note
    And I log "Filter" on "2026-11-23" with no note
    And I log "Filter" on "2026-11-24" with no note
    And I ask for "month" statistics on "2026-11-24"
    Then "Filter" has a count of 3
    And "Filter" was last logged on "2026-11-24"
    And "Filter" has days since 0
    And "Filter" does not show streaks
