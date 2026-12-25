# Ask Mode Rules

## Non-obvious project context

- **This is a PaaS — it manages Podman containers on behalf of users**, not Docker. The runtime socket is `/run/user/1000/podman/podman.sock` (rootless Podman).
- **`client/` is served by the Vite dev server on port 5173 in dev, and by nginx (serving the `npm run build` output) on the deployed servers** — the app runs natively (no Compose). The backend runs as the `psfr-backend` systemd service.
- **Container port links in the UI use `VITE_IP_ADDRESS`**, not `localhost`, because containers bind on the host and the IP is baked in by Vite at build time (`npm run build`).
- **No test framework is configured** — there are no unit or integration tests in either `backend/` or `client/`.
- **Auth uses dual-token pattern**: short-lived JWT access token (15 min, in-memory) + long-lived refresh token (7 days, HttpOnly cookie). The refresh token is never accessible from JS.
- **`client/src/api/users.ts` owns the in-memory token and all shared API infrastructure** — `containers.ts` just re-exports `request` from there.
- **Passwords are hashed with SHA-256** (not bcrypt), using `hmac.compare_digest` for constant-time comparison.
