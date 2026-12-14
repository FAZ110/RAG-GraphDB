<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.svg">
    <img src="docs/readme/banner.svg" alt="Atlas — Read less. See more." width="100%">
  </picture>
</p>

> Atlas is an engineering thesis project at AGH University of Krakow, developed by a team of Szymon Barczyk and Jan Dyląg.
>
> **Thesis topic:** Graph knowledge base using large language models

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12-0f172a?style=flat-square&logo=python&logoColor=white" alt="Python 3.12">
  <img src="https://img.shields.io/badge/FastAPI-0f172a?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Neo4j-5-1f5f5b?style=flat-square&logo=neo4j&logoColor=white" alt="Neo4j 5">
  <img src="https://img.shields.io/badge/Celery-RabbitMQ-834b20?style=flat-square&logo=celery&logoColor=white" alt="Celery and RabbitMQ">
  <img src="https://img.shields.io/badge/Redis-8c3843?style=flat-square&logo=redis&logoColor=white" alt="Redis">
  <img src="https://img.shields.io/badge/React-19-315c92?style=flat-square&logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-315c92?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
</p>

<p align="justify">
<b>Atlas</b> reads the articles you upload with a language model, picks out the people, organisations, places and events in them, and links everything into one knowledge graph per space. Explore that graph on a map, lay out analyses on a canvas, ask it questions in plain language, and follow any fact back to the sentence it came from.
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/pipeline-dark.svg">
    <img src="docs/readme/pipeline.svg" alt="Upload, extract, explore" width="100%">
  </picture>
</p>

## Getting started

All you need is [Docker](https://docs.docker.com/get-docker/) and an [OpenAI API key](https://platform.openai.com/api-keys). A [Groq key](https://console.groq.com/keys) is optional and free.

```bash
git clone https://github.com/FAZ110/RAG-GraphDB.git && cd RAG-GraphDB
docker compose -f docker-compose.setup.yml run --rm setup
docker compose up -d
```

The setup asks where Atlas runs, the admin's e-mail and the API keys. It then writes `.env` with random passwords and prints the address and the admin's password. The first start builds the images and takes a few minutes. Then open http://localhost:5173.

`docker compose stop` stops Atlas, `docker compose up -d` starts it again with the same data.

### On a server

Point a domain at the server and open ports 80 and 443. Then run the same setup, answer `server` and give the domain:

```bash
docker compose -f docker-compose.setup.yml run --rm setup
docker compose --profile https up -d
```

Caddy serves the app over HTTPS with a Let's Encrypt certificate. The databases are not reachable from outside. [docs/deploy.md](docs/deploy.md) covers your own reverse proxy, updates, backups and a security checklist.

### Configuration

Every setting is described in [docs/configuration.md](docs/configuration.md): models, embeddings, merging duplicates, workers and memory for a bigger server. Change `.env` and run `docker compose up -d` again.

## Development

Runs the databases in Docker and the rest on this computer with hot reload. You need Node.js and Python 3.12, and a `.env` from the setup above.

```bash
python3.12 -m venv backend/venv
backend/venv/bin/pip install -r backend/requirements.txt -r backend/requirements-dev.txt
npm install && npm --prefix frontend install
npm start
```

- frontend on http://localhost:5173
- API on http://localhost:8000
- two Celery workers, one for the server's models and one for users' own models

`Ctrl+C` stops the app. `DEV_ACCOUNTS=true` in `.env` adds three test accounts with one-click sign-in.

## Tests

```bash
npm test
```

Runs the backend tests (pytest) against throwaway Neo4j and Redis containers, then the frontend tests (Vitest). Models and the message broker are faked, so no API keys are needed. `npm run test:e2e` runs the Playwright smoke test against a running `npm start` with `DEV_ACCOUNTS=true`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/footer-dark.svg">
    <img src="docs/readme/footer.svg" alt="Atlas" width="100%">
  </picture>
</p>
