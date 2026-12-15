# VPS deployment (Docker + Redis)

Both Node services run as containers on the VPS behind a single nginx gateway.
Vercel remains a warm backup for the client and the user API, but the production
client points at the VPS.

> Replace `<VPS_IP>` in the commands and examples below with the public address
> of the instance. Do not commit real deployment addresses or secrets.

## Required ports

| Port | Service | Exposure |
|------|---------|----------|
| 22/tcp | SSH | deploy only |
| 5000/tcp | nginx gateway | public HTTP |

The gateway publishes port 5000 and routes:

| Path | Upstream |
|------|----------|
| `/user-api/*` | `smtp-user-server:4000` (prefix stripped) |
| `/*` | `smtp-service-server:5000` |

The user API and email API are **not published** on the host. Redis is **never
published** either. Both services and Redis are reachable only over the internal
Docker network `smtplite`.

The OCI cloud security list for this instance only exposes port 5000, so the
gateway is the public entry point. If the security list is later widened, the
compose file can publish 4000 without changing application code.

```bash
# Run as a user with sudo (for example ubuntu@VPS):
sudo ufw allow 22/tcp
sudo ufw allow 5000/tcp
sudo ufw --force enable
sudo ufw status
```

## Layout on the VPS

```
/home/oci-2/smtp-service-server/  # docker-compose.yml + nginx.conf + .env
/home/oci-2/smtp-user-server/     # docker-compose.yml + .env
```

The user-server compose owns the Redis container. The email-server compose owns
the nginx gateway and joins the same named network `smtplite`. Redis stays
private and is addressed as `redis://redis:6379`.
For hosted Redis providers, enable TLS at the provider and use its `rediss://`
endpoint. Do not send credentials over plaintext Redis connections on public
networks or disable TLS certificate verification.

## First-time setup

```bash
ssh -i ~/.ssh/oracle_vps oci-2@<VPS_IP>

mkdir -p ~/smtp-user-server ~/smtp-service-server
# copy each deployment/docker-compose.yml, deployment/nginx.conf, and .env
# into the matching folder
```

Set these values in `/home/oci-2/smtp-user-server/.env`:

```env
PORT=4000
NODE_ENV=production
MONGO_URI=...
JWT_SECRET=...
APP_ENCRYPTION_KEY=...
INTERNAL_SERVER_SECRET=...
SMTPLITE_API_URL=http://smtp-server:5000
SMTPLITE_RELAY_USER=smtplitee@gmail.com
CLIENT_URL=https://smtplite.vercel.app
CORS_ORIGIN=https://smtplite.vercel.app,http://localhost:5173
ADMIN_ALERT_EMAILS=smtplitee@gmail.com
HEALTH_MONITOR_ENABLED=true
```

`REDIS_URL=redis://redis:6379` is injected by the compose file. Do not add a
public Redis port.

Set these values in `/home/oci-2/smtp-service-server/.env`:

```env
PORT=5000
NODE_ENV=production
VPS=true
REDIS_URL=redis://redis:6379
INTERNAL_SERVER_SECRET=...          # same value as the user server
SMTP_RELAY_USER=smtplitee@gmail.com
SMTP_RELAY_PASS=...
CLIENT_URL=https://smtplite.vercel.app
```

## Build and push images locally

```bash
docker build -t makwanagautam/smtp-user-server:latest smtp-user-server
docker push makwanagautam/smtp-user-server:latest

docker build -t makwanagautam/smtp-service-server:latest smtp-service-server
docker push makwanagautam/smtp-service-server:latest
```

## Deploy

Start the user stack first so the shared network and Redis exist, then start
the email stack and gateway:

```bash
cd ~/smtp-user-server
docker compose pull
docker compose up -d --wait --wait-timeout 120

cd ~/smtp-service-server
docker compose pull
docker compose up -d --wait --wait-timeout 120
```

The user-server compose starts Redis first and waits for a healthy `redis-cli
ping` before the API starts. The gateway waits for the email API container to
start and resolves both upstreams through Docker DNS.

## Health checks

```bash
curl http://127.0.0.1:5000/                    # email API liveness
curl http://127.0.0.1:5000/health              # email API health
curl http://127.0.0.1:5000/user-api/           # user API liveness
```

Detailed health requires the shared internal secret and is used by the admin
console:

```bash
curl -H "x-internal-secret: $INTERNAL_SERVER_SECRET" \
  http://127.0.0.1:5000/user-api/health
curl -H "x-internal-secret: $INTERNAL_SERVER_SECRET" \
  http://127.0.0.1:5000/health
```

The user-server container is also reachable directly from the VPS host only if
the compose file is temporarily changed to publish 4000; the default deployment
keeps it internal.

## Client environment

The browser client points at the gateway:

```env
VITE_API_BASE_URL=http://<VPS_IP>:5000/user-api/api
VITE_SMTP_SERVER_API_BASE_URL=http://<VPS_IP>:5000
VITE_PUBLIC_API_HOST=<VPS_IP>
VITE_PUBLIC_USER_API_PORT=5000
VITE_PUBLIC_SMTP_API_PORT=5000
```

Set `VITE_API_BASE_URL_BACKUP` to the Vercel user API URL to keep a warm
fallback when the VPS is unreachable.

## Granting administrator access

Run the script against the production database from the user-server container:

```bash
docker exec -it smtp-user-server-user-server-1 \
  npm run grant-admin -- smtplitee@gmail.com --create
```

The script prints a one-time password when `--create` is used. Sign in to
`/console/login` with that password; a six-digit code is then emailed before
the session opens. Change the password after the first sign-in.
