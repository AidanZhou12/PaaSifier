from fastapi import Depends, APIRouter, status, HTTPException
from backend import models
from typing import Annotated, Iterator
from backend.schemas import VolumeCreate
from backend.auth import get_current_user
from podman import PodmanClient
from podman.domain.volumes import Volume
from podman.errors.exceptions import APIError, ImageNotFound, NotFound

router = APIRouter()