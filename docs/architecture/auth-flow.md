# Authentication flow

Accounts are email and password. The decision is [ADR 0002](adr-0002-auth-email-password.md). The routes live under `/api/v1/auth`. Settings are in [Self-hosting](../guides/self-hosting.md) and [`.env.example`](../../.env.example).

Everything except `/health` and `/api/v1/auth/*` requires a signed-in user. The fallback authorization policy does that. `/openapi/v1.json` requires an access token for the same reason. `POST /api/v1/auth/password` is the only auth route that requires a bearer token. The others accept the request without one.

| Route | Body | Success |
| --- | --- | --- |
| `GET /api/v1/auth/status` | none | `{ authenticated, email, registrationOpen }` |
| `POST /api/v1/auth/register` | `{ email, password }` | `201` and a token pair |
| `POST /api/v1/auth/login` | `{ email, password }` | `200` and a token pair |
| `POST /api/v1/auth/refresh` | `{ refreshToken }` | `200` and a new token pair |
| `POST /api/v1/auth/logout` | `{ refreshToken }` | `204` |
| `POST /api/v1/auth/password` | `{ currentPassword, newPassword }` | `200` and a new token pair |
| `POST /api/v1/auth/password/forgot` | `{ email }` | `204` |
| `POST /api/v1/auth/password/reset` | `{ token, newPassword }` | `204` |

A token pair is `{ accessToken, refreshToken, expiresIn }`. `expiresIn` is the access token lifetime in seconds (900).

| Failure | Status | `error` |
| --- | --- | --- |
| Body fails validation | 400 | validation problem |
| Wrong email or password | 401 | `invalid_credentials` |
| Bad, expired, or reused refresh token | 401 | `invalid_refresh_token` |
| Missing bearer token on change password | 401 | the framework challenge |
| Registration closed | 403 | `registration_closed` |
| Current password is wrong | 403 | `wrong_password` |
| Email already registered | 409 | `email_taken` |
| New password matches the current one | 422 | `password_unchanged` |
| Reset token is bad, expired, or already used | 422 | `invalid_reset_token` |
| Too many attempts | 429 | `rate_limited` |
| SMTP or the public URL is missing outside a working send | 503 | `email_not_configured` or `public_url_missing` |
| SMTP is configured and the send fails | 503 | `email_failed` |

Register, sign-in, and forgot-password share one fixed window: 10 requests per minute per client address. The app trusts one forwarded hop, so the reverse proxy's `X-Forwarded-For` is the address that is limited.

## Tokens

The access token is an HS256 JWT. It lasts 15 minutes. The claims are `sub` (the user id) and `email`. The signing key is `YALA_JWT_SIGNING_KEY` and must be at least 32 bytes. Outside Development the process refuses to start when the key is missing. Development uses a built-in local key and logs a warning that does not include the key.

The refresh token is 32 random bytes, encoded as base64url. The database stores the SHA-256 hash, the expiry (30 days), `revokedAt`, and `replacedByTokenId`. The raw secret is returned once and is not stored. `replacedByTokenId` is the id of the newer row. It is not a foreign key.

A refresh finds the hash. A live token is revoked, a new pair is issued, and the old row points at the new one. Presenting a token that was already rotated revokes every refresh token of that user. A token that expired or was signed out returns the same 401 and does not revoke the others. Changing or resetting the password revokes every refresh token, then the change-password route issues a new pair for the caller. Access tokens stay valid until they expire. They are not stored, so they cannot be revoked.

A password reset token is also 32 random bytes, stored only as a SHA-256 hash. It lasts 1 hour and can be used once. Issuing a new one marks the older unused tokens as used.

## Registration

The email is trimmed and stored in lowercase. The password is 8 to 128 characters and is stored only as a hash from ASP.NET Core `PasswordHasher<T>`. A new user is signed in and gets one default track named "My Track", at position 0.

`YALA_ALLOW_REGISTRATION` defaults to `true`. `false` closes registration only when at least one user already exists. The first account can always be created. `GET /api/v1/auth/status` reports `registrationOpen`.

```mermaid
sequenceDiagram
    actor Person
    participant API
    participant DB

    Person->>API: POST /api/v1/auth/register
    API->>DB: Is registration open?
    API->>DB: Is the email unused?
    API->>DB: Insert user, default track, refresh-token hash
    API-->>Person: Access token and refresh token
```

A duplicate email is 409. A closed registration is 403. A password outside 8 to 128 characters is 400.

## Sign-in, refresh, and sign-out

Wrong email and wrong password return the same 401. The message does not say which one failed.

```mermaid
sequenceDiagram
    actor Person
    participant API
    participant DB

    Person->>API: POST /api/v1/auth/login
    API->>DB: Find user and check the password hash
    API->>DB: Insert a refresh-token hash
    API-->>Person: Access token and refresh token

    Person->>API: POST /api/v1/auth/refresh
    API->>DB: Revoke the presented token and insert the next hash
    API-->>Person: A new access token and refresh token

    Person->>API: POST /api/v1/auth/refresh with the previous token
    API->>DB: Revoke every refresh token for that user
    API-->>Person: 401 invalid_refresh_token
```

Sign-out revokes the refresh token in the body. Repeating it is still 204.

## Password reset

Forgot-password returns 204 whether or not the email is registered. An invalid address is the same 204 and sends nothing. When the address belongs to a user, the email is plain text, in English, and the link is `{YALA_PUBLIC_URL}/reset-password?token=...`.

SMTP is read from `YALA_SMTP_HOST`, `YALA_SMTP_PORT`, `YALA_SMTP_USERNAME`, `YALA_SMTP_PASSWORD`, `YALA_SMTP_FROM`, and `YALA_SMTP_SECURITY` (`none`, `starttls`, or `tls`). An empty security value means `starttls`. An empty port uses 25, 587, or 465 for those three modes. A host is enough to turn SMTP on, and then the from address is required.

When SMTP is not configured, Development writes the email, including the link, to the log. Any other environment returns 503 `email_not_configured`, sends nothing, and does not log the token. A missing `YALA_PUBLIC_URL` returns 503 `public_url_missing` before the app looks up the user. Those two failures are the same for every caller. When SMTP is configured and the send throws, the response is 503 `email_failed`. The token is not written to the log.

```mermaid
sequenceDiagram
    actor Person
    participant API
    participant DB
    participant Mail

    Person->>API: POST /api/v1/auth/password/forgot
    API->>DB: Store the reset-token hash when the user exists
    API->>Mail: Send the link, or log it in Development
    API-->>Person: 204

    Person->>API: POST /api/v1/auth/password/reset
    API->>DB: Mark the token used, store the new hash, revoke every session
    API-->>Person: 204
```

A successful reset signs out every session. The person signs in again with the new password. An expired or already used token is 422, and the password does not change.

## Try it locally

From `src/Yala.Api`, `dotnet run` listens on `http://localhost:5080` in Development. The first three calls need no token.

```bash
curl -s http://localhost:5080/api/v1/auth/status

curl -s -X POST http://localhost:5080/api/v1/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse"}'

curl -s -X POST http://localhost:5080/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse"}'
```

Use the returned `refreshToken` and `accessToken` for the rest.

```bash
curl -s -X POST http://localhost:5080/api/v1/auth/refresh \
  -H 'content-type: application/json' \
  -d '{"refreshToken":"<refresh>"}'

curl -s -X POST http://localhost:5080/api/v1/auth/logout \
  -H 'content-type: application/json' \
  -d '{"refreshToken":"<refresh>"}'

curl -s -X POST http://localhost:5080/api/v1/auth/password \
  -H 'authorization: Bearer <access>' \
  -H 'content-type: application/json' \
  -d '{"currentPassword":"correct-horse","newPassword":"new-password-1"}'

curl -s -X POST http://localhost:5080/api/v1/auth/password/forgot \
  -H 'content-type: application/json' \
  -d '{"email":"ada@example.com"}'
```

Forgot-password needs `YALA_PUBLIC_URL` (for example `http://localhost:5080`). In Development the link is written to the API log. Copy the token from that link.

```bash
curl -s -X POST http://localhost:5080/api/v1/auth/password/reset \
  -H 'content-type: application/json' \
  -d '{"token":"<token>","newPassword":"new-password-1"}'
```

## Web app

The browser keeps the access token in memory and the refresh token in `localStorage` under `yala.refreshToken`. A reload sends that refresh token to `POST /api/v1/auth/refresh` before it paints a signed-in page, and shows a skeleton until that check finishes. Concurrent 401 responses share one refresh call. Each failed request is retried once with the new access token. If that refresh fails, the app clears the session and opens `/login`.

Sign-in, registration, forgot password, and reset password are the public screens. The reset page is `/reset-password?token=...`, the same path `PasswordResetEmail.BuildLink` writes into the email. `/`, `/settings`, and the rest of the signed-in shell redirect to `/login` until the session is restored, then return to the page the person asked for. Registration stays hidden when `registrationOpen` is false.
