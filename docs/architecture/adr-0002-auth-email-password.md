# ADR 0002: Email and password authentication

- Status: Accepted
- Date: 2026-11-21
- Issues: [#2](https://github.com/isaac-world/yala/issues/2), [#17](https://github.com/isaac-world/yala/issues/17), [#18](https://github.com/isaac-world/yala/issues/18), [#19](https://github.com/isaac-world/yala/issues/19), [#20](https://github.com/isaac-world/yala/issues/20), [#21](https://github.com/isaac-world/yala/issues/21), [#24](https://github.com/isaac-world/yala/issues/24), [#25](https://github.com/isaac-world/yala/issues/25), [#26](https://github.com/isaac-world/yala/issues/26)

## Context

Each person's logs are private. Yala needs accounts that a self-hoster can run without a third-party identity service. The same model as Sendify is a short-lived access token plus rotating refresh tokens. The sign-in method is different: Yala uses email and a password, not a phone OTP.

There is no admin UI in v1. Closing registration is a setting, not a screen.

## Decision

Accounts are email and password. The app does not use ASP.NET Core Identity. Password hashing goes through a port, `IPasswordHasher`, implemented with `PasswordHasher<T>` (PBKDF2).

- Email is trimmed, stored lowercase, and unique. The password is 8 to 128 characters and is stored only as a hash.
- Registration creates the user, signs them in, and creates a default track named "My Track".
- `YALA_ALLOW_REGISTRATION=false` closes registration (the default is `true`). Registration stays open while no user exists, so a new install can always create the first account. `GET /api/v1/auth/status` tells the web app whether registration is open.
- Access tokens are HS256 JWTs signed with `YALA_JWT_SIGNING_KEY`, valid for 15 minutes. The process refuses to start outside Development when that key is missing.
- Refresh tokens are 32 random bytes, stored as a SHA-256 hash, and last 30 days. Refresh rotates the token. Presenting an already rotated token revokes every session of that user.
- Changing the password requires the current password and signs out every other session. The current session receives new tokens. A successful reset revokes every refresh token.
- Forgot-password sends a link built from `YALA_PUBLIC_URL`. The reset token is stored only as a hash, works once, and has a short expiry. The request returns the same response whether or not the email is registered.
- SMTP settings are `YALA_SMTP_HOST`, `YALA_SMTP_PORT`, `YALA_SMTP_USERNAME`, `YALA_SMTP_PASSWORD`, `YALA_SMTP_FROM`, and `YALA_SMTP_SECURITY` (`none`, `starttls`, or `tls`). When SMTP is not configured, Development writes the email, including the link, to the log. Every other environment fails closed: a clear error, nothing sent, and the token is never written to the log.
- Sign-in, registration, and forgot-password are rate limited. Wrong email and wrong password return the same 401.
- Every endpoint requires a signed-in user except `/health` and `/api/v1/auth/*`.

## Consequences

- Password reset needs working SMTP outside Development. Missing SMTP does not stop the rest of the app ([#63](https://github.com/isaac-world/yala/issues/63)).
- The web app keeps the access token in memory and the refresh token in persistent storage so a reload stays signed in ([#59](https://github.com/isaac-world/yala/issues/59)).
- Native apps, later, use the same `/api/v1` and store tokens in the platform key store ([#69](https://github.com/isaac-world/yala/issues/69), [#72](https://github.com/isaac-world/yala/issues/72)).
- Social login, magic links, and a full Identity setup are out of scope.
