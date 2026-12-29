import os
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.routers import users, containers, networks, volumes, pods

load_dotenv()

app = FastAPI()

origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(users.router, prefix="/users", tags=["users"])
app.include_router(containers.router, prefix="/containers", tags=["containers"])
app.include_router(networks.router, prefix="/networks", tags=["networks"])
app.include_router(volumes.router, prefix="/volumes", tags=["volumes"])
app.include_router(pods.router, prefix="/pods", tags=["pods"])