# Administrative console

The console is a separate, short-lived operational surface for SMTPLite staff.
It is available at `/console` and only appears in the site header for accounts
with both `adminAccess: true` and a console role.

## Roles

| Role | Console access |
|------|----------------|
| `user` | none |
| `employee` | overview, email logs, support queue, incidents, system logs, health |
| `admin` | employee pages plus user directory, ticket assignment/resolution, email retry, incident management, email delivery policy |
| `administrative` | admin pages plus changing another account's role and console access, deleting email logs, and managing/moving archived data |

Role and `adminAccess` are stored on the `User` document. The backend enforces
permissions on every console route; the UI only hides controls for clarity.

## Authentication

1. `POST /api/console/auth/request-otp` with email and password.
2. Users without an authenticator receive a six-digit email code. Enrolled users
   verify a TOTP code instead. Both challenges are created only after password
   validation and are limited to five attempts. Unknown accounts receive a
   generic response.
3. `POST /api/console/auth/verify-otp` with email and the email or authenticator
   code.
4. An authenticator user may opt to trust the current browser for 30 days.
   The password is still required on later sign-ins; the persistent cookie is
   HTTP-only and the server stores only its SHA-256 token hash.
5. The server issues a random session token. Its SHA-256 hash is stored in `AdminSession`;
   the raw token is returned in an `HttpOnly` cookie and in the JSON response.
6. The client stores the session token in `sessionStorage` and sends it as
   `x-console-token` (plus the cookie when same-site). Closing the browser
   destroys `sessionStorage`; a trusted browser still requires a new password
   sign-in but can skip the authenticator code.

### Session limits

| Limit | Default | Environment |
|-------|---------|-------------|
| OTP lifetime | 5 minutes | `CONSOLE_OTP_TTL_MS` |
| Idle timeout | 5 minutes | `CONSOLE_IDLE_MS` |
| Absolute lifetime | 12 hours | `CONSOLE_ABSOLUTE_MS` |
| Heartbeat | every 15 seconds only after recent activity in a visible tab | client |
| OTP attempts | 5 | fixed |
| Trusted browser | 30 days | fixed |

Only explicit activity heartbeats extend `expiresAt`, capped by
`absoluteExpiresAt`; background API polling does not keep an idle session alive.
Logout revokes the session immediately. Changing a user's role or revoking
`adminAccess` revokes all of that user's active sessions.

## Pages

- **Overview** — users, email status totals, system mailbox totals, top accounts,
  tickets, incidents, 24-hour log volume, queue and infra health.
- **Users** — searchable directory with role/verified/console filters, per-account
  email counts, last login IP and time, and a detail view with API keys,
  credentials, templates, tickets, logs, and access editing.
- **Email logs** — filter by scope (user/system), status, date, account, and
  search; inspect the event timeline and SMTP error; retry or delete. Messages
  blocked by policy are marked `suppressed`.
- **Security** — scan a locally generated QR code or enter the setup key to
  enroll an authenticator, disable it, and revoke remembered browsers. Pending
  setup secrets and enabled authenticator secrets are encrypted with
  `APP_ENCRYPTION_KEY`; setup expires after ten minutes.
- **Email controls** — administrators can globally enable or pause user/API
  delivery and each system email category. Console email verification cannot be
  disabled until all verified console users have enrolled an authenticator.
- **Data archive** — `administrative` users manage encrypted MongoDB archive
  URLs, estimate eligible history, and manually start/resume verified moves on
  the SMTP VPS. Active deliveries and unresolved errors stay in the primary
  database. Archived data is retrieved only after an explicit request.
- **Support** — queue of contact requests; status and priority triage,
  assignment to self, internal/customer-visible notes, and resolution emails.
- **Incidents** — open critical incidents, change severity/status, add
  mitigation notes. Critical incidents email every administrator.
- **System logs** — request, error, security, auth, deliverability, support, and
  health events with timestamps, request IDs, IP, user agent, metadata, and stack.
- **Health** — process, memory, CPU, MongoDB latency, Redis backend/ping, SMTP
  queue counts, 24-hour uptime samples, and a deep email-service probe.

## Backend endpoints

```
POST   /api/console/auth/request-otp
POST   /api/console/auth/verify-otp
GET    /api/console/authenticator
POST   /api/console/authenticator/setup
POST   /api/console/authenticator/enable
POST   /api/console/authenticator/disable
DELETE /api/console/authenticator/devices
GET    /api/console/session
POST   /api/console/session/heartbeat
POST   /api/console/session/logout

GET    /api/console/overview
GET    /api/console/health
GET    /api/console/logs
GET    /api/console/users
GET    /api/console/users/:id
PATCH  /api/console/users/:id/access

GET    /api/console/emails
GET    /api/console/emails/:id
POST   /api/console/emails/:id/retry
DELETE /api/console/emails/:id
GET    /api/console/email-delivery
PATCH  /api/console/email-delivery
GET    /api/console/data-archive/status
GET    /api/console/data-archive/connections
POST   /api/console/data-archive/connections
PATCH  /api/console/data-archive/connections/:id
DELETE /api/console/data-archive/connections/:id
POST   /api/console/data-archive/connections/:id/test
POST   /api/console/data-archive/estimate
POST   /api/console/data-archive/jobs
GET    /api/console/data-archive/jobs
GET    /api/console/data-archive/jobs/:id
POST   /api/console/data-archive/jobs/:id/resume
GET    /api/console/data-archive/records

GET    /api/console/tickets
GET    /api/console/tickets/:id
PATCH  /api/console/tickets/:id
POST   /api/console/tickets/:id/notes
POST   /api/console/tickets/:id/resolve

GET    /api/console/incidents
POST   /api/console/incidents
PATCH  /api/console/incidents/:id
POST   /api/console/incidents/:id/notes
```

All routes except the two auth endpoints require a valid console session.
Every `/data-archive/*` endpoint additionally requires the `administrative`
role. Configure `USER_SERVER_MONGO_URI` on the SMTP VPS before selecting
user-server datasets; do not put that URI in Vercel or the browser bundle.
Console email and log pages ask before looking up archived records. API-key
clients can opt into archived SMTP email status with `includeArchive=true`.

## Granting access

```bash
cd smtp-user-server
npm run grant-admin -- smtplitee@gmail.com
```

Add `--create` when the account does not exist yet. The script marks the account
verified, sets the role (default `administrative`), enables `adminAccess`, and
prints a one-time password. Change the password after first sign-in.

Optional role override:

```bash
npm run grant-admin -- person@example.com --role=admin
```

## Support and contact flow

- Public contact form: `POST /api/support/contact`.
- Authenticated users see their tickets and issue log at `/support`.
- Urgent/security tickets automatically open a critical incident and email
  administrators (`ADMIN_ALERT_EMAILS` plus all verified admin users).
- Customers receive an acknowledgment email and a resolution email.
- Public incidents are exposed at `GET /api/support/incidents`.

## Security controls

- Password + email OTP or authenticator TOTP, password-bound challenges,
  single-use TOTP counters, hashed remembered-device tokens, and generic auth
  responses to avoid account enumeration.
- Redis-backed limits on console auth, console API, contact, auth, IP, UA, and
  bots; repeated abuse creates temporary IP bans.
- CSRF origin checks for cookie-authenticated mutations; bearer/console-token
  requests are unaffected.
- Request body sanitization strips Mongo operators, `__proto__`, and null bytes.
- All console actions are written to `SystemLog` with actor, IP, and request ID.
