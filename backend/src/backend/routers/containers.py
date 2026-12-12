from fastapi import Cookie, Depends, APIRouter, Response, status, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified
from backend.database import get_db
from backend import models
from typing import Annotated
from backend.schemas import ContainerBase, ContainerCreate, ContainerResponse
from backend.auth import get_current_user
from podman import PodmanClient

router = APIRouter()

@router.post(
    "",
    response_model=ContainerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a container",
    description="Pulls the specified image via Podman and creates a new named container owned by the authenticated user. Requires a valid Bearer token.",
)
def create_container(
    cont: ContainerCreate,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    """Pull an image and create a Podman container for the current user.

    Checks that no container with the given name already exists, pulls the
    image, creates the container with all ports published, and persists the
    container record to the database linked to the authenticated user.
    """
    with PodmanClient.from_env() as client:
        if client.containers.exists(cont.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

        try:
            client.images.pull(cont.image)
            container = client.containers.create(image=cont.image, name=cont.name, publish_all_ports=True)
            new_container = models.Container(
                user_id = user.id,
                attributes = container.attrs,
            )
            db.add(new_container)
            db.commit()
            db.refresh(new_container)
            return new_container
        except:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Container could not be created")

@router.post(
    "/{id}/start",
    response_model=ContainerResponse,
    status_code=status.HTTP_200_OK,
    summary="Start a container",
    description="Verifies the container instance and starts the container owned by the authenticated user. Requires a valid Bearer token.",
)
def start_container(
    id: int,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    """Starts an instance of the container specified by the user.

    Checks that the container exists, makes sure it belongs to the user, and updates the attributes in the database.
    """
    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")

    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    container_id = container.attributes["Id"]

    try:
        with PodmanClient.from_env() as client:
            target = client.containers.get(container_id)
            target.start()
            target.wait(condition="running")
            target.reload()
            new_attributes = target.attrs
            container.attributes = new_attributes
            flag_modified(container, "attributes")
            db.commit()
            db.refresh(container)
        return container
    except:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Container could not be started")

@router.get(
    "",
    response_model=list[ContainerResponse],
    status_code=status.HTTP_200_OK,
    summary="Get your containers",
    description="Finds and returns all containers owned by the authenticated user. Requires a valid Bearer token."
)
def get_containers(    
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    """Gets the containers owned by the authenticated user

    Checks that the containers exist and belong to the user.
    """

    containers = db.execute(select(models.Container).where(models.Container.user_id == user.id)).scalars().all()
    return containers

@router.delete(
    "/{id}/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a container",
    description="Finds and removes specified container belonging to authenticated user. Requires a valid Bearer token."
)
def delete_container(
    id: int,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    """Deletes container owned by authenticated user

    Checks that the container exists and belongs to the user.
    """
    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    container_id = container.attributes["Id"]

    try:
        with PodmanClient.from_env() as client:
            victim = client.containers.get(container_id)
            victim.remove(force=True)
    except:
        raise HTTPException(status_code=HTTP_400_BAD_REQUEST, detail="Container could not be deleted")

    db.delete(container)
    db.commit()

@router.post(
    "/{id}/stop",
    response_model=ContainerResponse,
    status_code=status.HTTP_200_OK,
    summary="Stops a running container",
    description="Verifies the container instance and stops the container owned by the authenticated user. Requires a valid Bearer token.",
)
def stop_container(
    id: int,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    """Stops an instance of the container specified by the user.

    Checks that the container exists, makes sure it belongs to the user, and updates the attributes in the database.

    If container is already stopped then this does nothing.
    """
    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    container_id = container.attributes["Id"]

    try:
        with PodmanClient.from_env() as client:
            target = client.containers.get(container_id)
            target.stop(ignore=True)
            target.wait(condition="exited")
            target.reload()
            new_attributes = target.attrs
            container.attributes = new_attributes
            flag_modified(container, "attributes")
            db.commit()
            db.refresh(container)
        return container
    except:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Container could not be stopped")

@router.get(
    "/{id}",
    response_model=ContainerResponse,
    status_code=status.HTTP_200_OK,
    summary="Get one container",
    description="Finds and returns container specified by the authenticated user. Requires a valid bearer token"
)
def get_container(
    id: int,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    """Gets the container owned by the authenticated user

    Checks that the container exists and belongs to the user.
    """

    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    return container

