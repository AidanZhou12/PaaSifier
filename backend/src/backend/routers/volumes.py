from fastapi import Depends, APIRouter, status, HTTPException
from backend import models
from typing import Annotated, Iterator
from backend.schemas import VolumeCreate
from backend.auth import get_current_user
from podman import PodmanClient
from podman.domain.volumes import Volume
from podman.errors.exceptions import APIError, ImageNotFound, NotFound

router = APIRouter()


def get_owned_volume(
    name: str,
    user: Annotated[models.User, Depends(get_current_user)],
) -> Iterator[Volume]:
    with PodmanClient.from_env() as client:
        try:
            volume = client.volumes.get(name)
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That volume does not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        labels = volume.attrs.get("Labels") or {}
        if labels.get("user") != str(user.id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That volume does not exist")

        yield volume

OwnedVolume = Annotated[Volume, Depends(get_owned_volume)]

@router.get(
    "",
    response_model=list[dict],
    status_code=status.HTTP_200_OK,
    summary="Get your volumes",
    description="Finds and returns all volumes owned by the authenticated user. Requires a valid Bearer token."
)
def get_volumes(user: Annotated[models.User, Depends(get_current_user)]):
    try:
        with PodmanClient.from_env() as client:
            volumes = client.volumes.list(filters={"label": f"user={user.id}"})
            return [volume.attrs for volume in volumes]
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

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
        with PodmanClient.from_env() as client:
            if client.volumes.exists(vol.name):
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")
            
            volume = client.volumes.create(name=vol.name, labels={"user": str(user.id)})

    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    return volume.attrs


@router.delete(
    "/{name}/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a volume",
    description="Removes the specified volume. Requires a valid Bearer token."
)
def delete_volume(volume: OwnedVolume):
    try:
        volume.remove()
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))
