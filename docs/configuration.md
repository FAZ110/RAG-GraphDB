# Configuration

Atlas reads every setting from `.env` in the project folder. Docker Compose and the backend both use it. The setup (`docker compose -f docker-compose.setup.yml run --rm setup`) writes it for you. By hand, copy [`.env.example`](../.env.example) and fill in the required lines. After a change, run `docker compose up -d` again.

Unset settings use the default shown. Keep `.env` out of git and readable only by you (`chmod 600 .env`).

## Required

| Setting | Description |
| --- | --- |
| `OPENAI_API_KEY` | Used for embeddings and for the OpenAI model. [Get a key](https://platform.openai.com/api-keys). |
| `NEO4J_PASSWORD` | Password of the Neo4j graph database. |
| `RABBITMQ_USER`, `RABBITMQ_PASSWORD` | Login to the RabbitMQ task queue. The user defaults to `atlas`. |
| `REDIS_PASSWORD` | Password of Redis, which holds sessions and sign-in limits. |
| `SECRETS_KEY` | Encrypts the API keys of users' own models. Changing it makes stored keys unreadable, so users have to enter them again. |

Use long random values for the passwords. Hex needs no escaping inside the addresses:

```bash
python3 -c "import secrets; print(secrets.token_hex(24))"
```

For `SECRETS_KEY`:

```bash
python3 -c "import base64, os; print(base64.urlsafe_b64encode(os.urandom(32)).decode())"
```

The database passwords take effect when the data is first created. Changing them later locks the app out of its data, unless you change them inside the database first.

## Address

| Setting | Default | Description |
| --- | --- | --- |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Every address the app is opened at, exactly as in the browser bar. Requests that change data from any other origin are refused. On a server, `https://<domain>`. |
| `COOKIE_SECURE` | `true` | Sends the session cookie over HTTPS only. Set it to `false` only on this computer over plain `http://localhost`. |
| `ATLAS_DOMAIN` | | Server only. Caddy gets and renews a Let's Encrypt certificate for this domain (`docker compose --profile https up -d`). |
| `ATLAS_BIND` | `127.0.0.1` | Interface the app listens on. `0.0.0.0` opens it to the network without HTTPS. |
| `ATLAS_PORT` | `5173` | Port the app listens on. Change `CORS_ORIGINS` to match. |
| `SESSION_TTL_HOURS` | `168` | How long a sign-in lasts. |
| `VITE_API_URL` | `/api` | Where the browser sends API requests. Built into the frontend, so not read from `.env`. Change it under the frontend's build `args` in `docker-compose.yml` only when the API runs at another address. |

## Accounts

| Setting | Default | Description |
| --- | --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` | | The admin created on the first start. The setup writes the argon2 hash. An existing account is never changed. Without them, run `docker compose exec backend python create_admin.py you@example.com`. |
| `REGISTRATION_OPEN` | `true` | Whether anyone may sign up. This is only the starting value; after the first start the admin panel (Administracja) decides. The setup sets it to `false` on a server. |

## Models

The app offers three server models, and each one needs its key. Users can also add their own OpenAI-compatible models in Settings.

| Setting | Default | Description |
| --- | --- | --- |
| `OPENAI_MODEL` | `gpt-4o-mini` | Model behind the OpenAI option. |
| `GROQ_API_KEY` | | Groq, free with limits and the default model in the app. [Get a key](https://console.groq.com/keys). Without it, pick OpenAI in the model selector. |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Model behind the Groq option. |
| `LLM_BASE_URL` | `http://127.0.0.1:1234/v1` | Any OpenAI-compatible server, shown as "Lokalny", such as LM Studio. From Docker, use `host.docker.internal` for this computer. |
| `LLM_API_KEY`, `LLM_MODEL` | `lm-studio`, `local-model` | Key and model for that server. |
| `SERVER_LLM_PER_MINUTE` | | Calls per minute to the server models across all workers. Unset, each worker makes 10 a minute. |
| `ALLOW_PRIVATE_PROVIDER_URLS` | `false` | Development only. Lets users' own models use localhost or private addresses. On a server it would expose the internal services. |

## Embeddings

Embeddings are the vectors used to find similar entities. If you change the model or its size later, the graphs have to be extracted again.

| Setting | Default | Description |
| --- | --- | --- |
| `EMBEDDING_PROVIDER` | `openai` | `openai` uses `OPENAI_API_KEY`. `local` uses the endpoint below. |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | Embedding model. |
| `EMBEDDING_DIM` | `1536` | The model's vector size. |
| `EMBEDDING_BASE_URL`, `EMBEDDING_API_KEY` | `LLM_BASE_URL`, `LLM_API_KEY` | Endpoint and key for `local`. |

## Merging duplicates

Scores are the cosine similarity of the entities' embeddings, from 0 to 1. Lower values merge more eagerly, higher values more cautiously.

| Setting | Default | Description |
| --- | --- | --- |
| `DEDUP_ENABLED` | `true` | During extraction, merge each new entity into an existing one of the same type. |
| `DEDUP_NAME_MIN_SCORE` | `0.5` | Entities with the same name (or alias) merge only above this score. That keeps one name with two meanings as two entities. |
| `DEDUP_THRESHOLD` | `0.75` | Entities with different names merge above this score... |
| `DEDUP_LEXICAL_MIN` | `0.85` | ...when their spelling is at least this alike. |
| `DEDUP_SUGGEST_MIN` | `0.5` | Pairs that do not merge but score above this are kept as possible duplicates. |
| `DEDUP_SUGGEST_LEXICAL_MIN` | `0.8` | A possible duplicate is shown when the names are this alike... |
| `DEDUP_SUGGEST_ANY_NAME_MIN` | `0.9` | ...or when the embeddings alone are this close. |
| `DEDUP_TOP_K` | `5` | Nearest entities compared with each new one. |

## Bigger server

| Setting | Default | Description |
| --- | --- | --- |
| `WEB_CONCURRENCY` | `1` | API processes. |
| `WORKER_CONCURRENCY` | `2` | Extractions at once with the server models, per worker. |
| `CUSTOM_WORKER_CONCURRENCY` | `6` | Extractions at once with users' own models, per worker. |
| `NEO4J_HEAP_INITIAL`, `NEO4J_HEAP_MAX` | `512m`, `1G` | Neo4j heap memory. |
| `NEO4J_PAGECACHE` | | Neo4j page cache. When unset, Neo4j sizes it itself. |
| `NEO4J_POOL_SIZE` | `100` | Neo4j connections per process. |
| `QUERY_TIMEOUT_SECONDS` | `30` | Longest graph query in the API. |
| `TASK_QUERY_TIMEOUT_SECONDS` | `60` | Longest graph query in background tasks. |
| `STALE_PROCESSING_MINUTES` | `15` | An article still processing after this long, or waiting while no worker of its queue is alive, is marked as failed. |

## Outside Docker

Docker Compose points these at its own containers and ignores your values. They are for `npm start`, which uses localhost, or for hosted services.

| Setting | Default |
| --- | --- |
| `NEO4J_URI`, `NEO4J_USER` | `bolt://localhost:7687`, `neo4j` |
| `RABBITMQ_URL` | `amqp://<RABBITMQ_USER>:<RABBITMQ_PASSWORD>@localhost:5672//` |
| `REDIS_URL` | `redis://:<REDIS_PASSWORD>@localhost:6379/0` |

## Development only

Never set these on a server.

| Setting | Default | Description |
| --- | --- | --- |
| `DEV_ACCOUNTS` | `false` | Three test accounts with one-click sign-in. Refused unless every `CORS_ORIGINS` address is localhost. |
| `API_DOCS` | `false` | API documentation at `/docs`. |
