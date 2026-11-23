Feature: Registration, sign-in, and sessions

  Scenario: A new email registers and is signed in
    When I register with email "ada@example.com" and password "correct-horse"
    Then the registration succeeds
    And I am signed in
    And the default track is named "My Track"

  Scenario: An email that is already used cannot register
    Given a user "ada@example.com" with password "correct-horse"
    When I register with email "Ada@Example.com" and password "another-password"
    Then the registration fails because the email is taken

  Scenario: Registration is closed when a user already exists
    Given registration is closed
    And a user "ada@example.com" with password "correct-horse"
    When I register with email "bea@example.com" and password "correct-horse"
    Then the registration fails because registration is closed

  Scenario: Registration stays open while no user exists
    Given registration is closed
    When I register with email "ada@example.com" and password "correct-horse"
    Then the registration succeeds

  Scenario: Sign in with the correct password
    Given a user "ada@example.com" with password "correct-horse"
    When I sign in as " ada@example.com " with password "correct-horse"
    Then the sign-in succeeds

  Scenario: A wrong email and a wrong password fail the same way
    Given a user "ada@example.com" with password "correct-horse"
    When I sign in as "ada@example.com" with password "wrong-password"
    And I sign in as "missing@example.com" with password "correct-horse"
    Then both sign-in attempts failed with the same error

  Scenario: Refresh rotates the token and reuse revokes every session
    Given a user "ada@example.com" with password "correct-horse"
    And I sign in as "ada@example.com" with password "correct-horse"
    When I refresh the first session
    Then the first session has a new refresh token
    And the other session is still signed in
    When I present the previous refresh token of the first session
    Then every session for that user is revoked

  Scenario: Changing the password signs out other sessions
    Given a user "ada@example.com" with password "correct-horse"
    And I sign in as "ada@example.com" with password "correct-horse"
    When I change the password on the first session from "correct-horse" to "new-password-1"
    Then the first session has new tokens
    And the other session is revoked
    And I can sign in as "ada@example.com" with password "new-password-1"
