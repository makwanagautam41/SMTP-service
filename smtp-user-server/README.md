<div align="center">

# RESEND User Server 👤

**User Management & Authentication Service for RESEND**

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D%2018.0.0-brightgreen)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-blue)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-4.4%2B-green)](https://www.mongodb.com/)
[![JWT](https://img.shields.io/badge/JWT-Auth-orange)](https://jwt.io/)

</div>

---

## 📖 Overview

This is the **User Management Server** for RESEND, responsible for handling user authentication, API key management, app credentials, and dashboard analytics. Built with **Node.js**, **Express**, and **MongoDB**, it provides secure JWT-based authentication with cookie sessions.

### Key Capabilities

- 🔐 **User Authentication** - Register, login, logout with JWT tokens
- ✉️ **Email Verification** - Secure token-based email verification
- 🔑 **API Key Management** - Create, list, toggle, and delete API keys
- 🛡️ **App Credentials** - Secure SMTP credential storage with AES-256 encryption
- 📊 **User Dashboard** - Email statistics and activity tracking
- 🍪 **Cookie-Based Sessions** - HTTP-only secure cookies
- 🔒 **Password Hashing** - bcrypt for secure password storage
- 📧 **Email Integration** - SSE-based verification email tracking

---

## 🏗️ Architecture

### System Flow

```
┌─────────────────┐
│  Client Request │
│  (Web/Mobile)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Express Server │
│  (CORS Enabled) │
└────────┬────────┘
         │
         ├──▶ Public Routes (Register, Login, Verify)
         │
         └──▶ Protected Routes (JWT Middleware)
                    │
                    ▼
         ┌──────────────────────┐
         │  User Controller     │
         │  (Business Logic)    │
         └──────────┬───────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │  MongoDB Database    │
         │  (Users, API Keys,   │
         │   App Credentials)   │
         └──────────────────────┘
```

## 📁 Project Structure

```
resend-user-server/
├── config/
│   └── db.js                     # MongoDB connection setup
├── controllers/
│   └── userController.js         # All user-related business logic
├── middleware/
│   └── auth.js                   # JWT authentication middleware
├── models/
│   ├── ApiKey.js                 # API key schema
│   ├── AppCredential.js          # SMTP credentials schema
│   ├── Email.js                  # Email logs schema (reference)
│   └── User.js                   # User account schema
├── routes/
│   └── userRoutes.js             # API route definitions
├── utils/
│   └── encryption.util.js        # AES-256 encryption helpers
├── .env                          # Environment variables
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── server.js                     # Application entry point
└── vercel.json                   # Vercel deployment config
```

---

## 🔧 Core Components

### 1. User Controller (`userController.js`)

The main business logic handler for all user-related operations.

#### User Management Functions

**Register User:**
- Validates required fields (name, email, password)
- Checks for existing email
- Hashes password with bcrypt (10 salt rounds)
- Generates SHA-256 verification token
- Sends verification email via SMTP Service Server
- Uses Server-Sent Events (SSE) to track email delivery
- Returns success when verification email is sent

**Verify User:**
- Accepts verification token from URL
- Hashes token and matches with database
- Updates user status to verified
- Clears verification token
- Allows user to login

**Login User:**
- Validates email and password
- Checks password hash using bcrypt
- Verifies user email is confirmed
- Generates JWT token (7-day expiry)
- Sets HTTP-only cookie with token
- Returns user data (id, name, email)

**Get User Details:**
- Protected route (requires JWT)
- Returns current user profile
- Excludes sensitive fields (password, tokens)

**Logout User:**
- Clears authentication cookie
- Returns success message

#### API Key Management Functions

**Create API Key:**
- Protected route (requires JWT)
- Checks if user has App Credentials (required)
- Validates API key name
- Generates unique random key
- Saves to database with user reference
- Returns newly created API key

**List API Keys:**
- Protected route (requires JWT)
- Retrieves all API keys for current user
- Returns array of API key objects

**Delete API Key:**
- Protected route (requires JWT)
- Finds API key by ID and user ownership
- Deletes from database
- Returns success message

**Toggle API Key Status:**
- Protected route (requires JWT)
- Finds API key by ID and user ownership
- Toggles active status (true ↔ false)
- Saves updated status
- Returns new status and key details

#### App Credentials Management Functions

**Create App Credentials:**
- Protected route (requires JWT)
- Validates all fields (appName, appUserEmail, appPassword)
- Validates Google App Password format (4 groups of 4 lowercase letters)
- Checks for existing credentials (only one allowed per user)
- Encrypts password using AES-256-GCM
- Saves to database
- Returns credential details (password excluded)

**List App Credentials:**
- Protected route (requires JWT)
- Retrieves user's app credentials
- Returns credentials with encrypted password

**View Decrypted App Credential:**
- Protected route (requires JWT)
- Finds credential by ID
- Verifies ownership
- Decrypts password using AES-256-GCM
- Returns credential with decrypted password
- Used for viewing password in dashboard

**Delete App Credentials:**
- Protected route (requires JWT)
- Finds and deletes app credentials
- Cascades: Deletes all associated API keys
- Returns success message
- Ensures data integrity

#### Dashboard Analytics Function

**Get User Dashboard:**
- Protected route (requires JWT)
- Supports pagination (page, limit)
- Supports filtering by status (sent, failed, pending)
- Aggregates email statistics:
  - Total emails sent
  - Successful deliveries
  - Failed deliveries
  - Pending emails
  - Last sent email details
- Returns paginated recent emails
- Optimized with MongoDB aggregation pipeline

### 2. Authentication Middleware (`auth.js`)

**JWT Protection Middleware:**

**Flow:**
```
Request → Extract Cookie → Verify JWT → Find User → Attach to Request → Next()
```

**Security Features:**
- Reads JWT from HTTP-only cookie
- Verifies token signature using JWT_SECRET
- Validates token expiration (7 days)
- Loads user from database
- Attaches user object to request
- Returns 401 for invalid/missing tokens

**Usage Pattern:**
```
Public Route:  /register, /login, /verify
↓
Protected Route: protect middleware → /me, /api-keys, /dashboard
```

### 3. Database Configuration (`db.js`)

**MongoDB Connection:**
- Uses Mongoose ODM
- Connects to MongoDB Atlas or local instance
- Connection URI from environment variable
- Automatic reconnection on failure
- Exits process on connection error

### 4. User Routes (`userRoutes.js`)

**Public Routes (No Authentication):**

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/users/register` | Register new user |
| POST | `/api/users/verify/:token` | Verify email with token |
| POST | `/api/users/login` | Login user |
| POST | `/api/users/logout` | Logout user |

**Protected Routes (JWT Required):**

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/users/me` | Get current user details |
| POST | `/api/users/create-api-key` | Create new API key |
| GET | `/api/users/api-keys` | List all user API keys |
| DELETE | `/api/users/:id` | Delete API key by ID |
| PATCH | `/api/users/:id/toggle` | Toggle API key status |
| POST | `/api/users/app/create-credentials` | Create app credentials |
| GET | `/api/users/app/credentials` | Get app credentials |
| GET | `/api/users/app/credentials/:id/decrypted` | View decrypted password |
| DELETE | `/api/users/app/:id` | Delete app credentials |
| GET | `/api/users/dashboard` | Get dashboard analytics |


### 5. Encryption Utility (`encryption.util.js`)

**Algorithm:** AES-256-GCM (same as SMTP Service Server)

**Functions:**

**encrypt(plainText):**
- Generates random 12-byte IV
- Encrypts using AES-256-GCM
- Creates authentication tag
- Returns: `[IV:base64]:[Ciphertext:base64]:[AuthTag:base64]`

**decrypt(encryptedPayload):**
- Splits payload into IV, ciphertext, auth tag
- Verifies authentication tag
- Decrypts and returns plain text
- Throws error on invalid format or wrong key

**Usage:**
- Encrypt Google App Passwords before saving
- Decrypt only when viewing or sending emails
- Key stored in `APP_ENCRYPTION_KEY` environment variable

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18.0.0
- **MongoDB** ≥ 4.4 (Atlas or local)
- **SMTP Service Server** running (for email verification)
- **npm** or **yarn**

### Installation

**1. Clone the repository:**

```bash
git clone https://github.com/makwanagautam41/resend.git
cd resend-user-server
```

**2. Install dependencies:**

```bash
npm install
```

**3. Create `.env` file:**

Copy `.env.example` and fill in your values. Do not commit real secrets.

```env
# Server Configuration
PORT=4000
NODE_ENV=development

# MongoDB Connection
MONGO_URI=mongodb://localhost:27017/RESEND

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here

# Encryption Key (32 bytes base64)
APP_ENCRYPTION_KEY=your_base64_encoded_32_byte_key

# Browser origins
CLIENT_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:5173

# VPS email API (production uses the Docker service name or VPS IP)
SMTPLITE_API_URL=http://localhost:5000
SMTPLITE_RELAY_USER=smtplitee@gmail.com
INTERNAL_SERVER_SECRET=shared_secret_with_email_server

# Redis fallback (Docker: redis://redis:6379; empty uses memory fallback)
# Prefer Console → Redis: encrypted connections stored in MongoDB are tried
# first and apply to both APIs without a redeploy.
REDIS_URL=
REDIS_URLS=

# Administrative alerts and console sessions
ADMIN_ALERT_EMAILS=smtplitee@gmail.com
CONSOLE_OTP_TTL_MS=300000
CONSOLE_IDLE_MS=300000
CONSOLE_ABSOLUTE_MS=43200000
```

**Console-managed Redis:** open `/console/redis` as an `admin` to inspect the
live backend and test connections, or as `administrative` to add, edit, and
remove encrypted connections. Enter either a `redis://` / `rediss://` URL or
socket host and port with optional username, password, and TLS. Credentials
are encrypted before storage. Lower priority numbers are tried first and a
primary connection always wins. The email API reads the same list through
`GET /api/internal/redis-config`, authenticated with
`INTERNAL_SERVER_SECRET`, and decrypts it with the same
`APP_ENCRYPTION_KEY`. Both servers fall back to `REDIS_URL` / `REDIS_URLS` and
finally to in-process memory, so a missing or unreachable Redis never blocks an
API request.

**Console sessions and authenticator:** the console renews its five-minute idle
window only while the browser is visible and the user has recently interacted.
Protected API polling does not keep an idle session alive. The default absolute
session limit is 12 hours; remove an older `CONSOLE_ABSOLUTE_MS=900000`
deployment override or change it to `43200000` to allow a full work session.
Open `/console/security` to enroll a TOTP authenticator. The shared secret is
encrypted with `APP_ENCRYPTION_KEY`; opting to trust a browser stores only a
SHA-256 token hash in MongoDB and sets a persistent HTTP-only cookie for 30
days. Users can revoke all remembered browsers from the same page.

**Outbound email controls:** administrators can open `/console/email-settings`
to enable or pause user/API delivery and each system email category. Settings
default to enabled and are stored in the shared MongoDB database. The SMTP
service checks the policy when a message is enqueued and again before delivery;
workers suppress messages that were queued before a category was disabled.
Changes normally reach the service within a few seconds. Disabling account
verification, password reset, email-change, or console verification can prevent
account access; console verification is protected from being disabled until all
verified console users have enrolled an authenticator.

**Historical data archive:** only `administrative` console users can access
`/console/data-archive`. Archive databases are configured and encrypted on the
SMTP VPS. Set `USER_SERVER_MONGO_URI` on that VPS with limited read/write
access before selecting user-server data; do not put it in Vercel. Jobs run
only after an administrator starts them, and each eligible batch is verified
before source records are removed. Console email and log pages ask before
fetching archived results; email status API clients can opt in with
`includeArchive=true`.

**4. Generate encryption key:**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copy output to `APP_ENCRYPTION_KEY`


**5. Start the server:**

```bash
# Development
npm run dev

# Production
npm start
```

---

## 🔐 Security Features

### Authentication & Authorization

**JWT Tokens:**
- 7-day expiration
- Signed with secret key
- Stored in HTTP-only cookies
- Cannot be accessed via JavaScript

**Cookie Security:**
- HTTP-only flag (XSS protection)
- Secure flag in production (HTTPS only)
- SameSite attribute (CSRF protection)
- 7-day max age

**Password Security:**
- Hashed with bcrypt (10 salt rounds)
- Never stored in plain text
- Excluded from API responses
- Compared using constant-time algorithm

### Email Verification

**Token Generation:**
- 32-byte random token (crypto.randomBytes)
- SHA-256 hashed before storage
- Single-use (deleted after verification)
- Prevents token guessing attacks

**Verification Flow:**
```
1. Generate random token
2. Hash with SHA-256
3. Store hash in database
4. Send raw token in email link
5. User clicks link with token
6. Server hashes received token
7. Compare hashes
8. Verify if match
```

### App Credential Security

**Encryption:**
- AES-256-GCM algorithm
- Random IV per encryption
- Authentication tag for integrity
- Encrypted before database storage

**Access Control:**
- Only credential owner can view
- Only credential owner can delete
- Decryption requires authentication
- Deletion cascades to API keys

### API Key Security

**Generation:**
- Cryptographically random
- Unique per creation
- Stored in hashed form
- Cannot be recovered if lost

**Management:**
- Can be activated/deactivated
- Associated with single user
- Requires App Credentials first
- Can be deleted anytime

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

### Traditional Server Deployment

**Using PM2:**

```bash
# Install PM2
npm install -g pm2

# Start server
pm2 start server.js --name resend-user-server

# View logs
pm2 logs resend-user-server

# Monitor
pm2 monit

# Restart
pm2 restart resend-user-server
```

### Docker Deployment

The repository includes a production `Dockerfile` and a compose stack with a
private Redis instance:

```bash
cd smtp-user-server
docker build -t makwanagautam/smtp-user-server:latest .
cd deployment
cp ../.env .env
docker compose up -d --wait --wait-timeout 120
```

Only the nginx gateway's port 5000 is public in production. This API stays on
the internal `smtplite` Docker network, and Redis is never exposed. See
`docs/DEPLOYMENT.md` at the repository root.

**Run without compose (development only):**

```bash
docker build -t smtplite-user-server .
docker run --rm -p 4000:4000 --env-file .env smtplite-user-server
```

**Grant administrator access:**

```bash
npm run grant-admin -- smtplitee@gmail.com --create
```

---

## 📈 Monitoring & Logging

### Built-in Logging

**Console Output:**
- Registration events
- Login attempts
- API key operations
- Credential management
- Error stack traces

**Recommended Tools:**
- **APM:** New Relic, DataDog
- **Logging:** Winston, Pino, Morgan
- **Monitoring:** Prometheus + Grafana
- **Error Tracking:** Sentry

---

## 🧪 Testing

### Manual Testing with cURL

**Register:**
```bash
curl -X POST http://localhost:4000/api/users/register \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "password": "Test123456",
    "type": "register"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:4000/api/users/login \
  -H 'Content-Type: application/json' \
  -c cookies.txt \
  -d '{
    "email": "test@example.com",
    "password": "Test123456"
  }'
```

**Get User (with cookie):**
```bash
curl http://localhost:4000/api/users/me \
  -b cookies.txt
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

Contributions are welcome! Please:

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
- JWT & bcrypt
- AES-256 encryption

---
<div align="center">

<h2>🚀 Crucial Component of the <strong>RESEND Email API Platform</strong></h2>

<p><em>Built with ❤️ for developers who love clean, reliable, and scalable email delivery</em></p>

<p>
  <a href="../README.md"><strong>Main Documentation</strong></a> •
  <a href="../resend-client/README.md"><strong>Client README</strong></a> •
  <a href="../resend-service-server/README.md"><strong>Email Server README</strong></a>
</p>

</div>
