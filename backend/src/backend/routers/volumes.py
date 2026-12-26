from fastapi import Depends, APIRouter, status, HTTPException
from backend import models
from typing import Annotated, Iterator
from backend.schemas import VolumeCreate
from backend.auth import get_current_user
from podman import PodmanClient
from podman.domain.volumes import Volume
from podman.errors.exceptions import APIError, ImageNotFound, NotFound

router = APIRouter()

@router.post(
    "",
    response_model=dict,
    status_code=status.HTTP_201_CREATED,
    summary="Create a named volume",
    description="Verifies the given volume name is valid and available and creates a named volume belonging to the user. Requires a valid Bearer token."
)
def create_volume(
    vol: VolumeCreate,
    user: Annotated[models.User, Depends(get_current_user)],
):
    try:
        with PodmanClient_from_env() as client:
            if client.volumes.exists(vol.name):
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")
            
            volume = client.volumes.create(name=vol.name, labels={"user": str(user.id)})

    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    return volume.attrs