# Agent Mode Rules

## Non-obvious coding requirements

- **Never call `fetch()` directly** in the frontend — all API calls must go through `request<T>()` in [`client/src/api/users.ts`](../../client/src/api/users.ts). This handles token injection, 401 → refresh → retry, and 204 no-content handling.
- **JSONB mutation requires `flag_modified()`** — after updating `container.attributes` in-place, call `flag_modified(container, "attributes")` before `db.commit()` or the change will be silently dropped.
- **Alembic autogenerate needs both `Base` and `models` imported in `env.py`** — the `import backend.models` line is load-bearing even though it appears unused; removing it breaks migration generation.
- **All `uv run alembic` commands must run from `backend/`** — `alembic.ini` sets `prepend_sys_path = src` relative to its own location.
- **`DATABASE_URL` and `JWT_SECRET` are validated at import time** — missing env vars raise `ValueError` on startup, not at request time. Provide a `.env` file for local dev.
- **Linter is oxlint, not eslint** — running `npx eslint` does nothing; use `npm run lint` from `client/`.
- **TypeScript uses `verbatimModuleSyntax`** — type-only imports must use `import type`, or the build will fail.
- **New backend routers must be registered in `main.py`** — `app.include_router(...)` with prefix and tags.
- **Container `attributes["Id"]` is the Podman container ID** used for all Podman SDK operations; the DB `id` is only the row PK.
