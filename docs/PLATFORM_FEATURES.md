# SMTPLite production platform features

This document is the single reference for the production and security overhaul.

## 1. Deliverability and spam safety

Every outbound message now goes through `smtp-service-server/utils/deliverability.js`
before Nodemailer sends it.

- **Mailbox-aligned identity** — the envelope sender, `From`, `Sender`, `Reply-To`,
  and `Message-ID` domain always match the authenticated SMTP mailbox. This
  prevents DMARC misalignment from sending as an unauthenticated domain.
- **Plain-text alternative** — if a caller only supplies HTML, a readable text
  part is generated. Inbox providers penalize HTML-only mail.
- **HTML sanitization** — scripts, iframes, objects, embeds, forms, meta refresh,
  inline event handlers, and `javascript:` URLs are removed. No harmless copy
  is rewritten.
- **Header hygiene** — a sanitized display name, bounded subject, `Date`,
  `Content-Language`, `X-Mailer`, and a unique `Message-ID` are set.
- **Bulk vs transactional intent** — transactional messages add
  `Auto-Submitted: auto-generated` and `X-Auto-Response-Suppress: All`; bulk
  messages opt into `List-Unsubscribe` and `List-Unsubscribe-Post`.
- **Diagnostic scoring** — subject shouting, spam phrases, missing text parts,
  shorteners, excessive links, and active content produce a score and warning
  list. Scores are logged for review and never block legitimate senders.
- **Encrypted credential routing** — each API key remains bound to its own
  AES-256-GCM-encrypted App Credential, so the relay signs as the correct mailbox.

For best inbox placement, users should add SPF, DKIM, and DMARC records for their
sending domain. The platform performs the parts it can control server-side.

## 2. Abuse and rate limiting

Both servers use `utils/redis.js` with a Redis client and an in-memory fallback.

### Email API

- Per-IP, per-user-agent, per-API-key, and bot sliding-window limits.
- Status/event polling has a separate, tighter limit.
- An adaptive abuse engine scores:
  - malformed recipients and header injection attempts
  - recipient bursts and sustained volume
  - byte-identical replays
  - repeated authentication failures
  - suspicious payload structure
- Decisions are `allow`, `delay`, or `block`. Hard caps are intentionally high
  so a real high-volume sender is not limited like an attacker.
- Scanner user agents (`sqlmap`, `nikto`, `nmap`, `gobuster`, `wpscan`, etc.) are
  banned temporarily. Known API clients (`axios`, `node-fetch`, `python-requests`,
  `curl`, server SDKs) are exempt from bot throttles.

### User API

- Per-IP, per-UA, bot, auth, contact, console-auth, console-API, and write-action
  limits.
- Failed logins create IP counters; repeat failure bans the IP.
- Contact requests are limited and honeypot-protected.
- Request body sanitization removes Mongo operators (`$...`), dotted keys,
  `__proto__`, `constructor`, and null bytes before controllers run.
- CSRF protection rejects cookie-authenticated mutations from unapproved origins.
- Security headers, request IDs, and CORS allowlists are applied globally.

### Redis

- Shared Redis container on the internal Docker network `smtplite`.
- No Redis port is published.
- Both services connect through `REDIS_URL=redis://redis:6379`.
- Memory fallback keeps the API available if Redis is temporarily down.

## 3. VPS Docker deployment

- `smtp-service-server` and `smtp-user-server` both have production Dockerfiles.
- The user-server compose stack starts a private Redis; the API is attached to
  the internal `smtplite` network and is not published on the host.
- The email-server compose stack adds an nginx gateway that publishes only port
  5000. It routes `/user-api/*` to the user API and everything else to the email
  API, so the cloud firewall never needs a second public port.
- Images are built locally and pushed to Docker Hub, then pulled on the VPS.
- GitHub Actions workflows deploy either stack over SSH without building on the
  1 GB VPS.
- Firewall policy: only 22 and 5000 are public; Redis and both Node ports are
  internal.
- Vercel deployments remain as a warm backup; the browser client can fall back
  through `VITE_API_BASE_URL_BACKUP`.

See `docs/DEPLOYMENT.md` for the exact commands and environment values.

## 4. Administrative console

Available at `/console` and linked in the header for authorized accounts.

- **Console two-factor login** — password plus an email OTP until the user
  enrolls an authenticator, then password plus TOTP; trusted browsers may skip
  TOTP for 30 days while still requiring the password.
- **One-time codes** — stored hashed in Redis with a five-minute lifetime and
  five attempts.
- **Activity-aware sessions** — five-minute idle timeout with renewal only from
  recent user activity in a visible tab, a twelve-hour absolute lifetime,
  server-side hashed tokens, and `sessionStorage` session tokens.
- **Roles** — `employee`, `admin`, `administrative`, enforced server-side.
- **Email controls** — admin switches for user/API email delivery and each
  system email category, enforced both at enqueue and before SMTP delivery.
- **Overview** — users, email totals, system mailbox totals, top accounts,
  tickets, incidents, log volume, queue and infrastructure health.
- **Users** — search/filter, email counts, verification, last login IP/time,
  API keys, credentials, templates, tickets, logs, and access editing.
- **Email logs** — user/system scope, status filters, search, event timelines,
  SMTP errors, retry, and administrative deletion.
- **Support** — ticket queue, priority/status triage, assignment, internal and
  customer-visible notes, and resolution with email notification.
- **Incidents** — severity/status management, mitigation notes, and automatic
  administrator alerts for critical incidents.
- **System logs** — timestamps, request IDs, actor, IP, user agent, path,
  status code, duration, metadata, and stack traces.
- **Health** — process, memory, CPU, MongoDB latency, Redis backend/ping, queue
  counts, 24-hour uptime samples, and deep email-service probing.

Administrator provisioning:

```bash
cd smtp-user-server
npm run grant-admin -- smtplitee@gmail.com
```

See `docs/ADMIN_CONSOLE.md` for the complete auth and endpoint reference.

## 5. Contact and support workflow

- Public `/contact` page with category, urgency, validation, honeypot, and FAQ.
- Authenticated `/support` page with ticket list, status filters, replies, and a
  personal issue log (incidents, failed emails, recent account events).
- Every ticket gets a ticket number, category, priority, and status.
- Urgent or security requests automatically open a critical incident and notify
  every administrator.
- Customers receive an acknowledgment email, reply notifications, and a
  resolution email.
- Public incidents are available through `GET /api/support/incidents`.

## 6. Observability and system email

- `SystemLog` records requests, errors, auth failures, security blocks, email
  events, deliverability warnings, support actions, console actions, and health
  probes.
- The user server runs a background health monitor that probes the email API,
  Redis, and MongoDB every minute and stores an uptime sample.
- Detailed `/health` responses are protected by `x-internal-secret`; public
  callers only receive `ok` and a timestamp.
- The system mailbox `smtplitee@gmail.com` is visible in the console email logs
  via the `system` scope, including queue status, attempts, and delivery events.
- Log retention is controlled by normal MongoDB operations; the console provides
  timestamps, search, date filters, request IDs, and exportable detail views.

## 7. Documentation driven by environment

The in-app documentation reads deployment values from Vite environment variables
instead of hard-coded IPs:

- `VITE_API_BASE_URL`
- `VITE_SMTP_SERVER_API_BASE_URL`
- `VITE_PUBLIC_API_HOST`
- `VITE_PUBLIC_USER_API_PORT`
- `VITE_PUBLIC_SMTP_API_PORT`
- `VITE_PUBLIC_SITE_URL`

The Docs page renders live endpoint values, deliverability guidance, security
limits, and health URL from that configuration.

## 8. Authentication hardening

- Strong password policy: 8+ characters, upper/lower/number/special, bcrypt
  cost 12.
- Email verification and email-change OTP remain required.
- Login responses include a bearer token in addition to the cookie, because the
  HTTPS Vercel client cannot rely on cross-site cookies to an HTTP VPS API.
- Last login time and IP are stored and visible in the console.
- Logout clears both user and console cookies.
- 401 handling in the client clears tokens and redirects to the correct login.

## 9. Operational scripts

- `smtp-user-server/scripts/grant-admin.mjs` grants console access to a specific
  email, can create the account, and prints a one-time password.
- `smtp-user-server/deployment/docker-compose.yml` starts Redis plus the user API.
- `smtp-service-server/deployment/docker-compose.yml` starts the email API on the
  shared network.
- `.github/workflows/smtp-service-server-deploy.yml` and
  `.github/workflows/smtp-user-server-deploy.yml` deploy prebuilt images.

## 10. Verification checklist

- Both Node servers pass `node --check`.
- The client passes `npm run build` and ESLint with zero errors.
- Login, bearer auth, console OTP, ticket creation, ticket resolution, email
  queueing, retries, health checks, and log filters were exercised end-to-end.
- Light and dark mode, keyboard focus states, and responsive layouts are covered
  by the shared shadcn components and page shell.
