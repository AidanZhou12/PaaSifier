# Plan Mode Rules

## Non-obvious architectural constraints

- **Podman is the only source of truth for containers and networks**: there are no `Container` or `Network` tables, only `User` and `RefreshToken`. Ownership is a `user` label set at creation, and labels cannot be changed afterward, so reassigning ownership means recreating the resource. Anything per-user beyond that (quotas, history, settings) has nowhere to live without adding a table back.
- **Refresh token reuse revokes the whole family** — any plan involving token sharing or multiple browser tabs must account for the 10-second grace window (`REFRESH_TOKEN_REUSE_GRACE_SECONDS`).
- **The frontend has no global state management** — auth state is a module-level variable in `api/users.ts`, not React context or Zustand. Plans that require reactive auth state need to introduce a state solution.
- **No test infrastructure exists** — plans should budget for adding a test framework (`pytest` backend, `vitest` frontend) before writing tests.
- **Alembic migrations are the only schema change mechanism** — direct SQL against the DB will work in dev but isn't tracked, so it won't carry over to staging or production (where `alembic upgrade head` runs on every deploy). Schema changes must go through `alembic revision --autogenerate`.
- **At most one TCP port is published, with a random host port** — `create_container` maps only the optional `port` field of `ContainerCreate` (`ports={f"{port}/tcp": None}`), so Podman picks the host port; if `port` is omitted, nothing is published. `publish_all_ports` is not used. The UI reads `HostConfig.PortBindings` to find the host port. Plans for static host ports, UDP, or multiple ports require changes to `ContainerCreate`, the create route, and the UI.
- **CORS origins are runtime-configurable** via `CORS_ORIGINS` env var (comma-separated), but client `VITE_API_URL` is baked in at build time — changing the API URL requires a client rebuild.
