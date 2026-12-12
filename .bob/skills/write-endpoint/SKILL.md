---
name: write-endpoint
description: Use this skill to write backend API endpoints
---

## Write endpoint

This skill is used when the users asks to write a backend API endpoint.
You need to follow the next steps:

### Workflow

1. Write the endpoint in the appropriate router file in the backend directory

2. Use `postman collection request add` to create a request in the PaaSifier collection. Put the request in the folder that matches the name of the Python router file that you put the route in. If no such file exists in the PaaSifier collection then create a file with the same name as the Python router file except the first letter is capitalized

3. Use `postman collection request update` to update the request you just created with the proper method, URL, and headers

4. Run the [script](./scripts/fire.sh) from the project root (where `compose.yaml` lives) to start a database container and the FastAPI server so I can open the Postman app and test the new endpoint