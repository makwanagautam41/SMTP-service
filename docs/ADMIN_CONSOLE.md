# Administrative console

The console is a separate, short-lived operational surface for SMTPLite staff.
It is available at `/console` and only appears in the site header for accounts
with both `adminAccess: true` and a console role.

## Roles

| Role | Console access |
|------|----------------|
| `user` | none |
| `employee` | overview, email logs, support queue, incidents, system logs, health |
| `admin` | employee pages plus user directory, ticket assignment/resolution, email retry, incident management |
| `administrative` | admin pages plus changing another account's role and console access, deleting email logs |

Role and `adminAccess` are stored on the `User` document. The backend enforces
permissions on every console route; the UI only hides controls for clarity.

## Authentication

1. `POST /api/console/auth/request-otp` with email and password.
2. If the account exists, is verified, and has a console role, a six-digit code
   is emailed. Unknown accounts receive the same generic response.
3. `POST /api/console/auth/verify-otp` with email and code.
4. The server issues a random token. Its SHA-256 hash is stored in `AdminSession`;
   the raw token is returned in an `HttpOnly` cookie and in the JSON response.
5. The client stores the token in `sessionStorage` and sends it as
   `x-console-token` (plus the cookie when same-site). Closing the browser
   destroys `sessionStorage`, so the session cannot be resumed from a restart.

### Session limits

| Limit | Default | Environment |
|-------|---------|-------------|
| OTP lifetime | 5 minutes | `CONSOLE_OTP_TTL_MS` |
| Idle timeout | 5 minutes | `CONSOLE_IDLE_MS` |
| Absolute lifetime | 15 minutes | `CONSOLE_ABSOLUTE_MS` |
| Heartbeat | every 60 seconds | client |
| OTP attempts | 5 | fixed |

Each authenticated console request extends `expiresAt`, capped by
`absoluteExpiresAt`. Logout revokes the session immediately. Changing a user's
role or revoking `adminAccess` revokes all of that user's active sessions.

## Pages

- **Overview** — users, email status totals, system mailbox totals, top accounts,
  tickets, incidents, 24-hour log volume, queue and infra health.
- **Users** — searchable directory with role/verified/console filters, per-account
  email counts, last login IP and time, and a detail view with API keys,
  credentials, templates, tickets, logs, and access editing.
- **Email logs** — filter by scope (user/system), status, date, account, and
  search; inspect the event timeline and SMTP error; retry or delete.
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

- Password + OTP, generic responses to avoid account enumeration.
- Redis-backed limits on console auth, console API, contact, auth, IP, UA, and
  bots; repeated abuse creates temporary IP bans.
- CSRF origin checks for cookie-authenticated mutations; bearer/console-token
  requests are unaffected.
- Request body sanitization strips Mongo operators, `__proto__`, and null bytes.
- All console actions are written to `SystemLog` with actor, IP, and request ID.
