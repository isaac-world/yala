Feature: Password reset by email

  Scenario: A registered email receives one reset link
    Given a user "ada@example.com" with password "correct-horse"
    When I request a password reset for "Ada@Example.com"
    Then the reset request is accepted
    And one reset email is sent to "ada@example.com"

  Scenario: An unknown email gets the same response and no extra email
    Given a user "ada@example.com" with password "correct-horse"
    When I request a password reset for "ada@example.com"
    And I request a password reset for "missing@example.com"
    Then both reset requests were accepted
    And the number of reset emails is 1

  Scenario: A valid reset link sets the new password and revokes other sessions
    Given a user "ada@example.com" with password "correct-horse"
    And I sign in as "ada@example.com" with password "correct-horse"
    When I request a password reset for "ada@example.com"
    And I reset the password with the emailed link to "new-password-1"
    Then the reset succeeds
    And every session for that user is revoked
    And I can sign in as "ada@example.com" with password "new-password-1"

  Scenario: An expired reset link is rejected
    Given a user "ada@example.com" with password "correct-horse"
    When I request a password reset for "ada@example.com"
    And the clock moves forward 2 hours
    And I reset the password with the emailed link to "new-password-1"
    Then the reset fails because the link is invalid
    And I can sign in as "ada@example.com" with password "correct-horse"

  Scenario: A reset link can be used only once
    Given a user "ada@example.com" with password "correct-horse"
    When I request a password reset for "ada@example.com"
    And I reset the password with the emailed link to "new-password-1"
    Then the reset succeeds
    When I reset the password with the emailed link to "another-password"
    Then the reset fails because the link is invalid
    And I can sign in as "ada@example.com" with password "new-password-1"

  Scenario: SMTP is not configured outside Development
    Given password reset email is unavailable
    And a user "ada@example.com" with password "correct-horse"
    When I request a password reset for "ada@example.com"
    Then the reset request fails because email is not configured
    And the number of reset emails is 0
