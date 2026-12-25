# Plan Mode Rules

## Non-obvious architectural constraints

- **Container state is duplicated**: Podman holds the live state; the DB `Container.attributes` JSONB column caches the full Podman inspect dict. Any plan that reads container state must decide which source of truth to use — the DB cache is stale until explicitly synced via `target.reload()` + `flag_modified()`.
- **Refresh token reuse revokes the whole family** — any plan involving token sharing or multiple browser tabs must account for the 10-second grace window (`REFRESH_TOKEN_REUSE_GRACE_SECONDS`).
- **The frontend has no global state management** — auth state is a module-level variable in `api/users.ts`, not React context or Zustand. Plans that require reactive auth state need to introduce a state solution.
- **No test infrastructure exists** — plans should budget for adding a test framework (`pytest` backend, `vitest` frontend) before writing tests.
- **Alembic migrations are the only schema change mechanism** — direct SQL against the DB will work in dev but isn't tracked, so it won't carry over to staging or production (where `alembic upgrade head` runs on every deploy). Schema changes must go through `alembic revision --autogenerate`.
- **`publish_all_ports=True` is the only port strategy** — containers get random host ports; the UI reads `HostConfig.PortBindings` to find them. Plans for static port assignment require model and UI changes.
- **CORS origins are runtime-configurable** via `CORS_ORIGINS` env var (comma-separated), but client `VITE_API_URL` is baked in at build time — changing the API URL requires a client rebuild.
