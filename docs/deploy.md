# Deploying Atlas

Atlas runs on one server with Docker Compose. Neo4j, RabbitMQ and Redis stay on Docker's internal network. Only Caddy on ports 80 and 443 faces the internet.

## What you need

- A Linux server with [Docker Engine](https://docs.docker.com/engine/install/) and the Compose plugin. 2 CPUs and 4 GB of memory are enough for a few users.
- A domain, such as `atlas.example.com`, whose DNS A record points at the server.
- Ports 80 and 443 open. Port 80 is only used to obtain the certificate and to redirect to HTTPS.
- An OpenAI API key. A Groq key is optional.

## Install

```bash
git clone https://github.com/FAZ110/RAG-GraphDB.git && cd RAG-GraphDB
docker compose -f docker-compose.setup.yml run --rm setup
docker compose --profile https up -d
```

Answer `server` and give the domain. The setup writes `.env` with random passwords and a fresh encryption key. It sets `CORS_ORIGINS=https://<domain>` and `COOKIE_SECURE=true`, closes sign-up and stores only a hash of the admin's password. Caddy fetches the certificate on the first request, which can take up to a minute.

For an install without questions, pass the answers as variables:

```bash
docker compose -f docker-compose.setup.yml run --rm \
  -e ATLAS_MODE=server -e ATLAS_DOMAIN=atlas.example.com \
  -e ATLAS_ADMIN_EMAIL=you@example.com -e ATLAS_ADMIN_PASSWORD='…' \
  -e OPENAI_API_KEY=sk-… setup
```

## Your own reverse proxy

If the server already runs nginx, Traefik or another proxy, start without Caddy:

```bash
docker compose up -d
```

The app then listens on `127.0.0.1:5173` (`ATLAS_BIND` and `ATLAS_PORT` in `.env`). Have the proxy serve HTTPS and forward to that address, with these settings:

- **Replace** `X-Forwarded-For` with the client's address rather than appending to it. The sign-in limits count attempts per address, and an appended header lets a client pick its own.
- Pass `Host` through unchanged.
- Allow uploads of at least 20 MB.

## Updates

```bash
git pull
docker compose pull
docker compose --profile https up -d --build
```

Rebuild every few weeks even without new code. That picks up security fixes in the base images.

## Backups

All data lives in Neo4j's volume. Neo4j Community can only dump a stopped database, so a backup takes the app down for about a minute:

```bash
docker compose stop backend worker worker-custom neo4j
docker compose run --rm -v "$PWD/backups:/backups" neo4j \
  neo4j-admin database dump neo4j --to-path=/backups
docker compose --profile https up -d
```

To restore, stop the same services and load the dump in place of the data:

```bash
docker compose run --rm -v "$PWD/backups:/backups" neo4j \
  neo4j-admin database load neo4j --from-path=/backups --overwrite-destination=true
```

Keep a copy of `.env` with the backups. Without its `SECRETS_KEY`, users' own model keys cannot be read. The database password must also match the restored data.

## Security checklist

- **Firewall**: allow only SSH, 80 and 443. Docker writes its own firewall rules, so on Linux a published port is open even when `ufw` blocks it. Never add `ports:` to the databases, and never use `docker-compose.dev.yml` on a server.
- **`.env`**: readable only by its owner (`chmod 600 .env`, which the setup sets) and never committed.
- **Development switches off**: `DEV_ACCOUNTS`, `API_DOCS` and `ALLOW_PRIVATE_PROVIDER_URLS` stay unset. The app refuses `DEV_ACCOUNTS` when an origin is not localhost.
- **Registration**: closed after the setup, so strangers cannot create accounts. To let people in, open it in the admin panel (Administracja) for a while, or keep it open. New accounts cannot use the server's models until an admin allows it. Accounts can add their own models, and the worker calls their addresses from inside the server. Requests to private addresses are refused, but the check runs before the request is sent, so a hostile user could get past it by changing what their domain points to. Keep registration closed when you do not know who signs up.
- **Admin password**: a drawn password is shown in the terminal once. Change it after the first sign-in under Ustawienia → Konto.
- **Sign-in limits**: built in. After 5 wrong passwords for one e-mail, or 20 from one address, sign-in is blocked for 15 minutes.
- **Keys**: the OpenAI and Groq keys are spent by every user with access to server models. Set a monthly limit in each provider's dashboard.
- **Changing secrets**: the database passwords are fixed when their data is created. Change them inside the database first (Neo4j: `ALTER CURRENT USER SET PASSWORD`), then in `.env`. A new `SECRETS_KEY` makes users enter their own model keys again.
