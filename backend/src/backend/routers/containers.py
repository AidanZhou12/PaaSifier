from fastapi import Depends, APIRouter, status, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified
from backend.database import get_db
from backend import models
from typing import Annotated
from backend.schemas import ContainerCreate, ContainerResponse
from backend.auth import get_current_user
from podman import PodmanClient
from podman.errors.exceptions import APIError, ImageNotFound, NotFound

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
    network_ids = set(cont.networks)
    networks = db.execute(select(models.Network).where(models.Network.id.in_(network_ids))).scalars().all()
    if len(networks) != len(network_ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more networks do not exist")
    if any(network.user_id != user.id for network in networks):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="One or more networks do not belong to you")

    with PodmanClient.from_env() as client:
        if client.containers.exists(cont.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

        try:
            client.images.pull(cont.image)
            ports = {f"{cont.port}/tcp": None} if cont.port else {}
            network_args = {
                "network_mode": "bridge",
                "networks": {network.attributes["name"]: {} for network in networks},
            } if networks else {}
            container = client.containers.create(image=cont.image, name=cont.name, environment=cont.envs, ports=ports, **network_args)
        except ImageNotFound:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image not found on Podman service")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        new_container = models.Container(
            user_id = user.id,
            envs = cont.envs,
            attributes = container.attrs,
            networks = networks,
        )
        try:
            db.add(new_container)
            db.commit()
        except Exception:
            db.rollback()
            container.remove(force=True)
            raise
        db.refresh(new_container)
        return new_container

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
    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    container_id = container.attributes["Id"]

    with PodmanClient.from_env() as client:
        if client.containers.exists(container_id):
            victim = client.containers.get(container_id)
            victim.remove(force=True)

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
    "/{id}/logs",
    response_model=list[str],
    status_code=status.HTTP_200_OK,
    summary="Get container logs",
    description="Returns all logs for the specified container. Pass 'since' as a Unix timestamp (seconds) to fetch only new lines since that time. Requires a valid Bearer token.",
)
def get_container_logs(
    id: int,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    since: int = 0,
):
    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    try:
        with PodmanClient.from_env() as client:
            target = client.containers.get(container.attributes["Id"])
            result = target.logs(stdout=True, stderr=True, timestamps=True, since=since)
        if isinstance(result, bytes):
            raw_lines = result.decode().splitlines()
        else:
            raw_lines = [chunk.decode() for chunk in result]
        return [line.rstrip("\n") for line in raw_lines]
    except NotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found on Podman service")
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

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
    container = db.execute(select(models.Container).where(models.Container.id == id)).scalar_one_or_none()

    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    try:
        with PodmanClient.from_env() as client:
            updated = client.containers.get(container.attributes["Id"])
    
    except NotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found on Podman service")
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    container.attributes = updated.attrs
    flag_modified(container, "attributes")
    db.commit()
    db.refresh(container)

    return container

