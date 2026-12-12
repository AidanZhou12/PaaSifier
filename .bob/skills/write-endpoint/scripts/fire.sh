#!/bin/bash
# This script starts a PostgreSQL container, applies an alembic migration to it, and then starts the backend API server
podman run -d --rm --name postgres-psfr -e POSTGRES_PASSWORD=admin -e POSTGRES_USER=admin -e POSTGRES_DB=psfr-db -p 5432:5432 docker.io/library/postgresql:18
cd backend
uv run alembic upgrade head
uv run fastapi run ./src/backend/main.py
