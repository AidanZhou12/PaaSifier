# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Stack

- **Backend**: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Podman SDK — managed by `uv` (not pip/poetry)
- **Frontend**: React 19, TypeScript 7, Vite 8, React Router 8 — no test framework present
- **Database**: PostgreSQL via `psycopg` (v3, asyncpg-style DSN: `postgresql+psycopg://`)
- **Container runtime**: Podman (not Docker) — accessed via Unix socket `/run/user/1000/podman/podman.sock`

## Commands

### Backend (run from `backend/`)
```bash
uv run fastapi dev src/backend/main.py          # dev server
uv run alembic upgrade head                      # apply migrations
uv run alembic revision --autogenerate -m "msg"  # generate migration
```
> No test suite exists yet. `pyproject.toml` has no test tool configured.

### Frontend (run from `client/`)
```bash
npm run dev      # Vite dev server → http://localhost:5173
npm run build    # tsc -b && vite build
npm run lint     # oxlint (not eslint)
```

### Full stack
The app runs natively (no Compose). To test the whole stack manually:

1. Start a database container (from anywhere):
   ```bash
   podman run -d --rm --name postgres-psfr -e POSTGRES_PASSWORD=admin -e POSTGRES_USER=admin -e POSTGRES_DB=psfr-db -p 5432:5432 docker.io/library/postgres:18
   ```
2. In a terminal in `backend/`, apply migrations and start the API server:
   ```bash
   uv run alembic upgrade head
   uv run fastapi dev src/backend/main.py
   ```
3. In a second terminal in `client/`, start the Vite dev server:
   ```bash
   npm run dev
   ```

See [`fire.sh`](.bob/skills/write-endpoint/scripts/fire.sh) for the database container + migrations + backend steps as a script.

### Deployment
Staging and production servers run the backend as the `psfr-backend` systemd service and serve the React build (`client/dist`) with nginx. [`deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main`: it SSHes in, runs `git pull`, `uv run alembic upgrade head`, `sudo systemctl reload-or-restart psfr-backend`, `npm ci && npm run build` (with `VITE_API_URL` and `VITE_IP_ADDRESS` supplied from secrets), then `sudo systemctl reload nginx`. Staging deploys first, then production. `VITE_*` values are baked in at build time, so changing them requires a client rebuild.

## Critical Patterns

### Alembic requires `prepend_sys_path = src`
`alembic.ini` sets `prepend_sys_path = src`, so Alembic can resolve `from backend.database import Base`. All `uv run alembic` commands **must be run from `backend/`**.

### Alembic `env.py` reads `DATABASE_URL` from env — not `alembic.ini`
`sqlalchemy.url` in `alembic.ini` is intentionally blank; `env.py` sets it from `os.environ["DATABASE_URL"]`. A `.env` file (or exported env var) is required for local migration commands.

### `import backend.models` must stay in `alembic/env.py`
The `# noqa: F401` import of `models` in [`env.py`](backend/alembic/env.py) is load-bearing — it registers all ORM models on `Base.metadata` for autogenerate to work. Do not remove it.

### Auth: access token is in-memory only (not persisted)
The access token is stored in a module-level variable in [`client/src/api/users.ts`](client/src/api/users.ts). It is lost on page refresh; the client auto-refreshes via the HttpOnly `refresh_token` cookie. All authenticated API calls go through the `request()` helper which handles 401 → refresh → retry automatically.

### Refresh token uses token-family rotation with reuse detection
Reusing a refresh token outside the 10-second grace window revokes the **entire family** (theft signal). Logic lives in [`auth.py`](backend/src/backend/auth.py).

### Containers and networks live only in Podman — ownership is the `user` label
There are no `Container` or `Network` tables; the database holds only `User` and `RefreshToken`. Podman is the single source of truth.
- Resources are created with `labels={"user": str(user.id)}` (label values must be strings). Labels cannot be changed after creation, and a resource without the label is invisible to every user. A container's label is at `attrs["Config"]["Labels"]`; a network's is at `attrs["labels"]`.
- URLs identify containers and networks by Podman **name** (`/containers/{name}/start`, `/networks/{name}`), not by a database id. The client routes are `/container/:name` and `/network/:name`. The name `create` (any case) is rejected by `PodmanName` in [`schemas.py`](backend/src/backend/schemas.py) and by `CONTAINER_NAME_PATTERN` in the client, because `/container/create` is the new-container page and React Router matches case-insensitively.
- `OwnedContainer` ([`containers.py`](backend/src/backend/routers/containers.py)) and `OwnedNetwork` ([`networks.py`](backend/src/backend/routers/networks.py)) are `yield` dependencies: they fetch the resource, check the label, and keep the `PodmanClient` open for the whole request. A missing resource and one owned by someone else both return the same 404, so other users' names are not revealed.
- List routes filter on the Podman side: `client.containers.list(all=True, sparse=False, filters={"label": f"user={user.id}"})`. A network's containers add `"network": name`. `sparse=False` makes the SDK inspect each container so list items have the same shape as the get-one route (`State` is a dict, `HostConfig` is present). The `network` filter is not in the `podman-py` docstring but is documented for `podman ps`.
- Routes return raw Podman `attrs` dicts (`response_model=dict` / `list[dict]`). The exceptions are the get-one and create network routes, which return `NetworkResponse` (`attributes` + `containers`). Consumers read nested keys directly, e.g. `["Id"]`, `["State"]["Status"]`, `["HostConfig"]["PortBindings"]`.

## Code Style

### Backend
- Use `Annotated[T, Depends(...)]` for all FastAPI dependency injection
- Schemas use Pydantic `Annotated` type aliases for validated fields (e.g. `AlphanumericUsername`, `PodmanName`)
- Models use SQLAlchemy 2 `Mapped[T]` / `mapped_column()` style — not `Column()` directly on class
- `load_dotenv()` is called at module level in every file that reads env vars
- Password hashing uses `hashlib.sha256` + `hmac.compare_digest` for constant-time comparison

### Frontend
- Linter is **oxlint** (config: [`client/.oxlintrc.json`](client/.oxlintrc.json)), not ESLint
- TypeScript uses `verbatimModuleSyntax` — use `import type` for type-only imports
- `noUnusedLocals` and `noUnusedParameters` are enforced by `tsc`
- API calls all go through `request<T>()` in `api/users.ts` — do not call `fetch()` directly
- `VITE_API_URL` and `VITE_IP_ADDRESS` are the only env vars consumed by the client (read by Vite at dev/build time)

## Environment Variables

| Variable | Where used | Notes |
|---|---|---|
| `DATABASE_URL` | backend | Must use `postgresql+psycopg://` driver prefix |
| `JWT_SECRET` | backend | Required at startup; raises `ValueError` if missing |
| `CORS_ORIGINS` | backend | Comma-separated; defaults to `http://localhost:5173` |
| `COOKIE_SECURE` | backend | Defaults `true` (used on the deployed servers); set to `false` for HTTP-only local dev |
| `VITE_API_URL` | client build | Read by Vite at dev/build time |
| `VITE_IP_ADDRESS` | client build | Used to construct container port links in the UI |
