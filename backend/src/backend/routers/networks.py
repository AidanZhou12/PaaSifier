from fastapi import Depends, APIRouter, status, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified
from backend.database import get_db
from backend import models
from typing import Annotated
from backend.schemas import NetworkCreate, NetworkResponse
from backend.auth import get_current_user
from podman import PodmanClient
from podman.errors.exceptions import APIError

router = APIRouter()