# Security baseline

Part of the [project instructions](../../AGENTS.md). Account and session rules. How the routes run is in [Authentication flow](auth-flow.md). The decision is [ADR 0002](adr-0002-auth-email-password.md).

- Passwords are hashed with `PasswordHasher<T>`. Never log a password, a refresh token, or a reset token outside the Development email fallback.
- Access tokens last 15 minutes. Refresh tokens last 30 days, are stored as hashes, and rotate. Reuse revokes every session of that user.
- Rate limit sign-in, registration, and forgot-password.
- Forgot-password and a bad sign-in do not reveal whether the email exists.
- Reset tokens are hashed, single use, and short-lived. Changing or resetting a password signs out other sessions.
- Outside Development the process refuses to start without `YALA_JWT_SIGNING_KEY`.
- Missing SMTP fails password reset closed outside Development. It does not stop the app.
- Everything except `/health` and `/api/v1/auth/*` requires a signed-in user.
- A user cannot read or change another user's rows. Those ids return 404.
- HTTPS is the reverse proxy's job. The app trusts forwarded headers. See the [self-hosting guide](../guides/self-hosting.md).
- Registration can be closed with `YALA_ALLOW_REGISTRATION`. It stays open while the user table is empty.
