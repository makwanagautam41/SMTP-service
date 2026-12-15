# RESEND Service Server 📧

<div align="center">

**Backend Email Processing Service for RESEND**

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D%2018.0.0-brightgreen)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-blue)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-4.4%2B-green)](https://www.mongodb.com/)
[![Nodemailer](https://img.shields.io/badge/Nodemailer-6.x-orange)](https://nodemailer.com/)

</div>

---

## 📖 Overview

This is the core backend service for RESEND that handles email queuing, processing, and delivery. Built with **Node.js**, **Express**, and **MongoDB**, it provides a robust worker-driven architecture for reliable email delivery at scale.

### Key Capabilities

- 🎯 **RESTful API** - Email sending and status tracking endpoints
- ⚡ **Worker-Based Processing** - Asynchronous background email processing
- 🔐 **Dual Authentication** - Public routes for system emails, API key auth for user emails
- 🔒 **AES-256 Encryption** - Secure storage of SMTP credentials
- 📊 **Real-Time Status** - Server-Sent Events (SSE) for live updates
- 🌐 **DNS Validation** - Email domain verification before sending
- ♻️ **Retry Logic** - Exponential backoff for failed deliveries
- 🎭 **Transporter Pooling** - Efficient SMTP connection management

---

## 🏗️ Architecture

### System Flow

```
┌─────────────────┐
│  Client Request │
│  (POST /send)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  API Endpoint   │
│  (emailRoutes)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Auth Middleware│
│ (apiKeyAuth.js) │
└────────┬────────┘
         │
         ▼
┌─────────────────┐      ┌──────────────┐
│  Queue Email    │─────▶│   MongoDB    │
│  (Email Model)  │      │   Database   │
└────────┬────────┘      └──────────────┘
         │
         ▼
┌─────────────────┐
│  Wake Worker    │
│ (setImmediate)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Background      │
│ Worker Process  │
│ (worker.js)     │
└────────┬────────┘
         │
         ├─────▶ DNS Validation (MX Records)
         │
         ├─────▶ Credential Decryption (AES-256)
         │
         ├─────▶ SMTP Connection (Nodemailer)
         │
         └─────▶ Status Update + Event Emission
```

### Worker Architecture

The worker system operates on a **claim-and-process** model:

1. **Claiming**: Worker queries MongoDB for newest pending email
2. **Processing**: Updates status to "sending" and processes email
3. **Delivery**: Sends via Google SMTP with Nodemailer
4. **Completion**: Updates final status (sent/failed) and emits event
5. **Retry**: Failed emails get exponential backoff for retry

---

## 📁 Project Structure

```
resend-service-server/
├── config/
│   └── db.js                 # MongoDB connection configuration
├── controllers/              # Business logic handlers (if needed)
├── middleware/
│   └── apiKeyAuth.js         # API key authentication middleware
├── models/
│   ├── ApiKey.js             # API key schema
│   ├── AppCredential.js      # User SMTP credentials schema
│   ├── Email.js              # Email queue schema
│   ├── Log.js                # System logs schema
│   └── User.js               # User account schema
├── routes/
│   ├── emailEventsRoutes.js  # Server-Sent Events (SSE) endpoint
│   └── emailRoutes.js        # Main email API routes
├── services/
│   ├── mailer.js             # Email sending service (future)
│   └── mxLookup.js           # DNS MX record lookup(future)
├── smtp/
│   └── smtpServer.js         # Optional SMTP server (future)
├── utils/
│   ├── encryption.util.js    # AES-256 encryption/decryption
│   └── logger.js             # Logging utility
├── workers/
│   └── worker.js             # Core background worker
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── server.js                 # Application entry point
└── vercel.json               # Vercel deployment config
```

---

## 🔧 Core Components

### 1. Authentication Middleware (`apiKeyAuth.js`)

Handles two types of requests:

**Public Routes** (No API Key Required):
- Type: `register`, `forgot-password`, `resend-verification`
- Uses system SMTP credentials from environment variables
- Automatically allowed without authentication

**Private Routes** (API Key Required):
- Validates `x-api-key` header
- Checks API key against database
- Loads associated user and SMTP credentials
- Attaches user context to request object

### 2. Email Routes (`emailRoutes.js`)

**POST `/api/email/send`**
- Queues email to MongoDB with status "pending"
- Wakes worker immediately via `setImmediate()`
- Returns email ID for status tracking
- Supports both public and private email types

**GET `/api/email/status/:id`**
- Returns current status of specific email
- Used for polling by clients
- Requires an API key or internal server secret
- API-key clients may pass `?includeArchive=true` to look up older archived status records.

**GET `/api/email/emails?limit=50`**
- Returns recent email logs
- Admin endpoint for monitoring
- Sorted by creation date (newest first)

### 3. Event Routes (`emailEventsRoutes.js`)

**GET `/api/email/events/:id`**
- Server-Sent Events (SSE) endpoint
- Provides real-time status updates
- Client subscribes to specific email ID
- Worker emits events on status changes

**Event Flow:**
```
Client subscribes → Server keeps connection open → Worker emits status
→ Server pushes to client → Client receives real-time update
```

### 4. Background Worker (`worker.js`)

The heart of the email processing system.

**Key Features:**

**Batch Processing:**
- Claims multiple emails per cycle (default: 10)
- Processes in parallel chunks (default: 5 concurrent)
- Efficient for high-volume scenarios

**DNS Validation:**
- Checks MX records before sending
- Caches results for 1 hour
- Fails fast for invalid domains

**Credential Management:**
- Public emails: Uses system SMTP (env variables)
- User emails: Loads and decrypts user credentials

### Manual historical data archive

The administrative console has a **Data archive** section restricted to the
`administrative` role. Archive database URLs are AES-256-GCM encrypted with
`APP_ENCRYPTION_KEY`; URLs are masked in console responses. The service server
must run as a long-lived VPS process with `VPS=true`. The console backend
forwards only signed internal requests to that VPS, so archive jobs never run
inside a Vercel function.

To include the user-server database, configure `USER_SERVER_MONGO_URI` on the
SMTP VPS with read/write privileges. Use a least-privilege account limited to
the application collections. This URI is an environment secret and is not
stored in the archive UI.

There is no scheduled archive task. An administrator selects a destination,
cutoff date, and datasets, previews eligible counts, and confirms the move.
Only sent/suppressed emails and routine or resolved logs older than the cutoff
are eligible; active email deliveries and unresolved errors/critical logs stay
in the primary database. The VPS copies bounded batches, verifies stored
checksums, and deletes only records whose source version has not changed.
Failed or interrupted jobs retain unverified source records and can be resumed
manually.

Archived records remain read-only and available to the console. Email status
clients may explicitly request an archive lookup by adding
`includeArchive=true` to `/api/email/status` or `/api/email/status/:id`.
The authenticated user scope is retained for API-key requests.
- Caches transporters for 10 minutes

**Retry Logic:**
- Exponential backoff: 30s, 60s, 120s, 240s (max 5 minutes)
- Tracks attempt count
- Stores error messages for debugging

**Status Updates:**
- `pending` → Email queued, waiting for worker
- `sending` → Worker claimed and processing
- `sent` → Successfully delivered via SMTP
- `failed` → Delivery failed (with retry scheduled)

### 5. Encryption Utility (`encryption.util.js`)

**Algorithm:** AES-256-GCM (Galois/Counter Mode)

**Security Features:**
- 256-bit encryption key from environment variable
- Random 12-byte initialization vector (IV) per encryption
- 16-byte authentication tag for integrity
- Base64 encoding for storage

**Storage Format:**
```
[IV:base64]:[Ciphertext:base64]:[AuthTag:base64]
```

**Usage:**
- Encrypts Google App Passwords before database storage
- Decrypts only in-memory during email sending
- Even admins cannot view original passwords
---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18.0.0
- **MongoDB** ≥ 4.4 (local or Atlas)
- **Google Account** with App Password
- **npm**

### Installation

**1. Clone the repository:**

```bash
git clone https://github.com/makwanagautam41/resend.git
cd resend-service-server
```

**2. Install dependencies:**

```bash
npm install
```

**3. Create `.env` file:**

```env
# Server Configuration
PORT=5000
API_PREFIX=/api

# MongoDB
MONGO_URI=mongodb://localhost:27017/RESEND

# Mailer mode: 'relay' or 'direct'
MAILER_MODE=relay

# Encryption Key (32 bytes base64-encoded)
APP_ENCRYPTION_KEY=your_base64_encoded_32_byte_key

# If using relay mode (example: Gmail App Password or any SMTP relay)
SMTP_RELAY_HOST=smtp.gmail.com
SMTP_RELAY_PORT=587
SMTP_RELAY_USER=your_email_where_you_generated_app_password
SMTP_RELAY_PASS=app_password_from_google
SMTP_RELAY_SECURE=false  # true for 465

# ============================================
# OPTIMIZED WORKER SETTINGS (UPDATED)
# ============================================
# Number of parallel worker instances (increase for more speed)
# Recommended: 3-5 for most use cases, 5-10 for high volume
WORKER_INSTANCES=3

# How often workers check for new emails (in milliseconds)
# Lower = faster but more CPU usage. Recommended: 1000-2000ms
WORKER_INTERVAL_MS=1000

# Number of emails each worker fetches per batch
# Higher = more throughput. Recommended: 10-20
WORKER_BATCH_SIZE=10

# Number of emails sent in parallel per worker
# Higher = faster but more connections. Recommended: 5-10
MAX_PARALLEL_EMAILS=5

# Maximum retry attempts for failed emails
MAX_RETRIES=3

# Base delay before first retry (exponential backoff applies)
BASE_RETRY_DELAY_MS=5000

# ============================================
# PERFORMANCE TUNING GUIDE
# ============================================
# LOW VOLUME (< 100 emails/hour):
#   WORKER_INSTANCES=2, WORKER_INTERVAL_MS=2000, WORKER_BATCH_SIZE=5, MAX_PARALLEL_EMAILS=3
#
# MEDIUM VOLUME (100-500 emails/hour):
#   WORKER_INSTANCES=3, WORKER_INTERVAL_MS=1000, WORKER_BATCH_SIZE=10, MAX_PARALLEL_EMAILS=5
#
# HIGH VOLUME (500-2000 emails/hour):
#   WORKER_INSTANCES=5, WORKER_INTERVAL_MS=1000, WORKER_BATCH_SIZE=20, MAX_PARALLEL_EMAILS=10
#
# VERY HIGH VOLUME (2000+ emails/hour):
#   WORKER_INSTANCES=10, WORKER_INTERVAL_MS=500, WORKER_BATCH_SIZE=30, MAX_PARALLEL_EMAILS=15
# ============================================

CLIENT_URL=http://localhost:5173
JWT_SECRET="jwtsecretkey"
NODE_ENV=development

APP_ENCRYPTION_KEY=your_app_encryption_key

# Redis is shared with the user server over the internal Docker network.
# Leave empty locally to use the in-memory rate-limit fallback.
# Console-managed connections are fetched from the user API and tried first;
# REDIS_URL/REDIS_URLS remain the fallback.
REDIS_URL=
REDIS_URLS=
SMTPLITE_USER_API_URL=https://your-user-api-domain.example
REDIS_CONFIG_REMOTE_ENABLED=true

# Generous rate limits and abuse-engine volume threshold
EMAIL_IP_RATE_LIMIT=1200
EMAIL_BURST_RATE_LIMIT=240
EMAIL_KEY_RATE_LIMIT=3000
EMAIL_STATUS_RATE_LIMIT=300
EMAIL_ABUSE_VOLUME_LIMIT=5000

# Internal health details for the admin console
INTERNAL_SERVER_SECRET=shared_secret_with_user_server
HEALTH_PUBLIC_DETAILS=false
```

### Console-managed outbound email policy

The user server and SMTP service must use the same `MONGO_URI` database. Admins
manage category switches in the console at `/console/email-settings`. The
service reads the global policy when accepting a message and checks it again
before SMTP delivery, so queued messages are marked `suppressed` if their
category is disabled before delivery. A missing policy record keeps all
categories enabled for backward compatibility; database read failures reject
new enqueue requests and cause workers to retry rather than bypassing policy.
The service caches successful policy reads for three seconds.

**4. Generate Encryption Key:**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copy output to `APP_ENCRYPTION_KEY` in `.env`

**5. Start the server:**

```bash
# Development
npm run dev

# Production
npm start
```
---

## 🔐 Security Features

### Encryption

**App Password Protection:**
- AES-256-GCM encryption before storage
- Random IV per encryption
- Authentication tag for integrity verification
- Key stored in environment variable (never in code)

**API Key Hashing:**
- Keys hashed using industry-standard algorithms
- Validation without decryption
- Unique keys per user/application

### Authentication

**Two-Tier System:**

1. **Public Routes** - No authentication for system emails
2. **Private Routes** - API key required for user emails

**Middleware Chain:**
```
Request → CORS → JSON Parser → apiKeyAuth → Route Handler
```

### Best Practices

- ✅ HTTPS/TLS for all API communication
- ✅ Environment variables for secrets
- ✅ No credentials in code or logs
- ✅ Minimal permission principle
- ✅ Regular key rotation recommended

---

## 📊 API Endpoints

### Health Check (VPS only)

**GET** `/health`

Returns service details only when `VPS=true` is set in the environment.
Without it, the route responds with `404 Not Found`. The `version` field is read
from `package.json`, so it always matches the deployed server build.

**Response:**
```json
{
  "ok": true,
  "service": "smtplite-service-server",
  "version": "1.0.0",
  "environment": "production",
  "uptimeSeconds": 3600,
  "database": "connected",
  "timestamp": "2025-01-15T10:00:00.000Z"
}
```

### Send Email

**POST** `/api/email/send`

**Headers:**
```
Content-Type: application/json
x-api-key: YOUR_API_KEY (for private emails)
```

**Request Body:**
```json
{
  "to": "recipient@example.com",
  "subject": "Test Email",
  "html": "<h1>Hello World</h1>",
  "text": "Hello World",
  "meta": {}
}
```

**Response:**
```json
{
  "success": true,
  "id": "507f1f77bcf86cd799439011"
}
```

### Get Email Status

**GET** `/api/email/status/:id`

**Response:**
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "from": "sender@example.com",
  "to": "recipient@example.com",
  "subject": "Test Email",
  "status": "sent",
  "attempts": 1,
  "createdAt": "2025-01-15T10:00:00.000Z",
  "updatedAt": "2025-01-15T10:00:05.000Z"
}
```

### Real-Time Updates (SSE)

**GET** `/api/email/events/:id`

**Response Stream:**
```
event: ping
data: connected

data: {"id":"507f...","status":"sending","time":"2025-01-15T10:00:02Z"}

data: {"id":"507f...","status":"sent","time":"2025-01-15T10:00:05Z"}
```

### Get Recent Emails

**GET** `/api/email/emails?limit=50`

**Response:**
```json
{
  "success": true,
  "emails": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "from": "sender@example.com",
      "to": "recipient@example.com",
      "subject": "Test Email",
      "status": "sent",
      "attempts": 1,
      "createdAt": "2025-01-15T10:00:00.000Z"
    }
  ]
}
```

---

## 🔄 Worker System

### Worker Lifecycle

**1. Initialization:**
- Worker created on server startup
- Stored in `globalThis.__emailWorker`
- Assigned unique ID (env or auto-generated)

**2. Trigger:**
- Called via `setImmediate()` after email queued
- Can be manually triggered via `getWorker().tick()`
- Runs asynchronously (non-blocking)

**3. Processing Cycle:**

```
1. Query MongoDB for pending emails (oldest first)
2. Claim emails by updating status to "sending"
3. Validate email domain via DNS MX lookup
4. Load and decrypt SMTP credentials
5. Create/reuse Nodemailer transporter
6. Send email via Google SMTP
7. Update status to "sent" or "failed"
8. Emit event for real-time updates
9. Schedule retry if failed (exponential backoff)
```

### Worker Configuration

**Batch Processing:**
- `WORKER_BATCH_SIZE`: How many emails to claim per cycle
- Default: `10`
- Higher values = more throughput, higher memory

**Parallel Processing:**
- `MAX_PARALLEL_EMAILS`: Concurrent sends per batch
- Default: `5`
- Higher values = faster processing, more SMTP connections

**Performance Tuning:**

| Scenario | BATCH_SIZE | MAX_PARALLEL | Result |
|----------|------------|--------------|--------|
| Low volume | 5 | 3 | Low resource usage |
| Medium volume | 10 | 5 | Balanced (default) |
| High volume | 20 | 10 | High throughput |
| Bulk sending | 50 | 20 | Maximum speed |

---

## 🛠️ Deployment

### Vercel Deployment

**Configuration (`vercel.json`):**

```json
{
  "version": 2,
  "builds": [
    {
      "src": "server.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "server.js"
    }
  ]
}
```

**Environment Variables:**
Set all required `.env` variables in Vercel dashboard. Leave `VPS` unset (or set
it to `false`) so `GET /health` stays hidden.

### Traditional VPS/Server

Set `VPS=true` in the server's `.env` to expose `GET /health`.

**Using PM2:**

```bash
# Install PM2
npm install -g pm2

# Start server
pm2 start server.js --name resend

# View logs
pm2 logs resend

# Monitor
pm2 monit

# Restart
pm2 restart resend
```

### Docker Deployment

#### Build and publish the production image locally

Build the image for the VPS and push the `latest` tag to Docker Hub before pushing the code to `main`:

```bash
cd smtp-service-server
docker login
npm run docker:publish
```

The `Deploy SMTP Service Server` GitHub Actions workflow does not build or publish the image. On every push to `main`, it connects to the VPS, pulls `latest` from `makwanagautam/smtp-service-server` using the existing Compose file in `VPS_DEPLOY_PATH`, takes the service down, and starts it again with the pulled image.

#### Configure the VPS and GitHub

Set `VPS_SSH_USER` to `oci-2` and `VPS_DEPLOY_PATH` to `/home/oci-2/smtp-service-server` for the current VPS. Its Compose file and runtime `.env` must already exist there; the workflow only runs Docker Compose and does not upload or replace either file.

Add these repository secrets under **Settings → Secrets and variables → Actions**:

- `VPS_HOST` — VPS hostname or IP address
- `VPS_SSH_USER` — VPS SSH account (currently `oci-2`)
- `VPS_SSH_PRIVATE_KEY` — private key matching a public key authorized for the VPS SSH account
- `VPS_SSH_KNOWN_HOSTS` — verified `known_hosts` entry for the VPS
- `VPS_SSH_PORT` — SSH port (optional; defaults to `22`)
- `VPS_DEPLOY_PATH` — absolute path containing the VPS `docker-compose.yml` and `.env`

Store the private key contents in `VPS_SSH_PRIVATE_KEY` (never the public key). Ensure its matching public key is in the SSH account's `~/.ssh/authorized_keys`, and that the account can run `docker compose` without an interactive password prompt. The Docker Hub image must be public so the VPS can pull it without credentials. For `VPS_SSH_KNOWN_HOSTS`, add the host key obtained and verified through a trusted channel; for a non-default SSH port, the entry should use `[host]:port`.

After publishing the image locally and pushing code to `main`, the workflow pulls and restarts the service using `latest`. To inspect the running service on the VPS:

```bash
cd /home/oci-2/smtp-service-server
docker compose ps
docker compose logs -f smtp-server
```

The gateway is available on port `HOST_PORT` (default `5000`). It routes
`/user-api/*` to the user API and everything else to this email API. The Compose
file joins the named Docker network `smtplite`, where the user-server stack runs
a private Redis instance. Set `REDIS_URL=redis://redis:6379` in this server's
`.env` as a fallback, or add the same endpoint under Console → Redis so both
services pick it up from the database without a redeploy. MongoDB runs outside
Docker and is not exposed by this Compose file.

---

## 📈 Monitoring & Logging

### Built-in Logging

**Logger Utility (`logger.js`):**
- `info()` - General information
- `error()` - Error messages
- Stores logs in MongoDB (optional)
- Console output for development

**Worker Logs:**

The console is intentionally quiet in production:

- Startup, database, and poll failures are logged.
- Delivery failures log one `[ERROR]` line with the email ID and reason.
- Per-email claim/send/queue messages and the idle "0 pending emails" poll are
  no longer logged, so an empty queue does not flood the console.

### Recommended Tools

- **APM:** New Relic, DataDog
- **Logging:** Winston, Pino
- **Monitoring:** Prometheus + Grafana
- **Alerts:** PagerDuty, Opsgenie

---

## 🧪 Testing

### Manual Testing

**Send Test Email:**

```bash
curl -X POST http://localhost:5000/api/email/send \
  -H 'Content-Type: application/json' \
  -H 'x-api-key: YOUR_API_KEY' \
  -d '{
    "to": "test@example.com",
    "subject": "Test Email",
    "html": "<h1>Hello World</h1>"
  }'
```

**Check Status:**

```bash
curl http://localhost:5000/api/email/status/EMAIL_ID
```

**Subscribe to Events:**

```bash
curl -N http://localhost:5000/api/email/events/EMAIL_ID
```

---

## 📚 Dependencies

### Core Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| express | ^4.18.0 | Web framework |
| mongoose | ^8.0.0 | MongoDB ODM |
| nodemailer | ^6.9.0 | Email sending |
| cors | ^2.8.5 | CORS middleware |
| dotenv | ^16.0.0 | Environment variables |
| cookie-parser | ^1.4.6 | Cookie parsing |
| bcryptjs | ^3.0.3 | encryption for jwt |
| crypto | ^1.0.1 | generate encrypted string |
| jsonwebtoken | ^9.0.2 | authentication token |
| axios | ^1.12.2 | send request |

### Development Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| nodemon | ^3.0.0 | Auto-restart on changes |

---

## 🤝 Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

---

## 📄 License

This project is part of the RESEND commercial SaaS platform.

---

## 🙏 Acknowledgments

Built with:
- Node.js & Express
- MongoDB & Mongoose
- Nodemailer
- Google SMTP

---

<div align="center">

<h2>🚀 Crucial Component of the <strong>RESEND Email API Platform</strong></h2>

<p><em>Built with ❤️ for developers who love clean, reliable, and scalable email delivery</em></p>

<p>
  <a href="../README.md"><strong>Main Documentation</strong></a> •
  <a href="../resend-client/README.md"><strong>Client README</strong></a> •
  <a href="../resend-user-server/README.md"><strong>User Server README</strong></a>
</p>

</div>
