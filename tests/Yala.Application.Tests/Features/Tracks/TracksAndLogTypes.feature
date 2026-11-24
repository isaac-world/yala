Feature: Tracks and log types

  Scenario: A new user has one default track "My Track"
    Given a user "ada@example.com" with password "correct-horse"
    Then the default track is named "My Track"

  Scenario: Create and reorder tracks
    Given a user "ada@example.com" with password "correct-horse"
    When I create a track named "Health"
    And I create a track named "Workout"
    And I reorder the tracks to:
      | name    |
      | Workout |
      | Health  |
      | My Track |
    Then the tracks in order are "Workout", "Health", "My Track"

  Scenario: Change the default track
    Given a user "ada@example.com" with password "correct-horse"
    When I create a track named "Health"
    And I make "Health" the default track
    Then "Health" is the only default track

  Scenario: Delete the default track and the next track becomes the default
    Given a user "ada@example.com" with password "correct-horse"
    When I create a track named "Health"
    And I create a track named "Workout"
    And I make "Health" the default track
    And I delete the track "Health"
    Then "Workout" is the only default track
    And the tracks in order are "My Track", "Workout"

  Scenario: The only track cannot be deleted
    Given a user "ada@example.com" with password "correct-horse"
    When I delete the track "My Track"
    Then the deletion is rejected because it is the only track
    And the default track is named "My Track"

  Scenario: Create a log type with an emoji icon, a text icon, and no icon
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and emoji icon "🏃"
    And I add a log type named "Meds" with color "lilac" and text icon "Rx"
    And I add a log type named "Rest" with no icon
    Then the log types in order are "Run", "Meds", "Rest"
    And "Run" has an emoji icon "🏃"
    And "Meds" has a text icon "Rx"
    And "Rest" has no icon
    And "Rest" uses the palette color "amber"

  Scenario: An invalid icon or color is rejected
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "puce" and no icon
    Then the log type is rejected because the color is invalid
    When I add a log type named "Run" with color "sage" and text icon "ABC"
    Then the log type is rejected because the icon is invalid

  Scenario: Delete a log type
    # Entries do not exist yet (Epic #4). The step "its entries are gone" is omitted until then.
    # Deleting a log type removes that log type. Entry rows will cascade once they exist.
    Given a user "ada@example.com" with password "correct-horse"
    When I add a log type named "Run" with color "sage" and no icon
    And I delete the log type "Run"
    Then the default track has no log types
