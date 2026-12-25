---
name: write-endpoint
description: Write a FastAPI backend route — creates the endpoint, adds it to the Postman collection, and starts the dev server for testing
---

## Write endpoint

This skill is used when the user asks to write a backend API endpoint.
You need to follow the next steps:

### Workflow

1. Write the endpoint in the appropriate router file under `backend/src/backend/routers/`. Pick the file whose name matches the resource the endpoint is for (e.g. `containers.py` for container-related routes, `users.py` for user-related routes).

2. Use `postman collection request add` to create a request in the PaaSifier collection, then immediately use `postman collection request update` to set the correct method, URL, and headers on it. Put the request in the folder that matches the name of the Python router file. If no such folder exists in the PaaSifier collection, create one with the same name as the Python router file except with the first letter capitalised.

3. Run the [script](./scripts/fire.sh) from the project root (the script `cd`s into `backend/` itself) to start a database container, apply migrations, and start the FastAPI server so I can open the Postman app and test the new endpoint.