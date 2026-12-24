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
from podman.errors.exceptions import APIError, NotFound

router = APIRouter()


def get_owned_network(
    id: int,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> models.Network:
    network = db.execute(select(models.Network).where(models.Network.id == id)).scalar_one_or_none()

    if not network:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That network does not exist")
    if network.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That network does not belong to you")

    return network

OwnedNetwork = Annotated[models.Network, Depends(get_owned_network)]

@router.get(
    "",
    response_model=list[NetworkResponse],
    status_code=status.HTTP_200_OK,
    summary="Get your networks",
    description="Finds and returns all networks owned by the authenticated user. Requires a valid Bearer token."
)
def get_networks(
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    networks = db.execute(select(models.Network).where(models.Network.user_id == user.id)).scalars().all()
    return networks

@router.post(
    "",
    response_model=NetworkResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a network",
    description="Creates a named bridge network owned by the authenticated user. Requires a valid Bearer token.",
)
def create_network(
    net: NetworkCreate,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    with PodmanClient.from_env() as client:
        if client.networks.exists(net.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

        try:
            network = client.networks.create(name=net.name, driver="bridge", dns_enabled=True)
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        new_network = models.Network(
            user_id = user.id,
            attributes = network.attrs,
        )
        try:
            db.add(new_network)
            db.commit()
        except Exception:
            db.rollback()
            network.remove()
            raise
        db.refresh(new_network)
        return new_network

@router.get(
    "/{id}",
    response_model=NetworkResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a network",
    description="Finds and returns a bridge network belonging to the specified user. Requires a valid Bearer token."
)
def get_network(
    network: OwnedNetwork,
    db: Annotated[Session, Depends(get_db)]
):
    try:
        with PodmanClient.from_env() as client:
            updated = client.networks.get(network.attributes["name"])
            connected_ids = [
                c.id for c in client.containers.list(all=True)
                if updated.name in (c.attrs.get("Networks") or [])
            ]
    except NotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found on Podman service")
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    network.attributes = updated.attrs
    network.containers = db.execute(
        select(models.Container).where(
            models.Container.user_id == network.user_id,
            models.Container.attributes["Id"].astext.in_(connected_ids),
        )
    ).scalars().all()
    db.commit()
    db.refresh(network)

    return network

@router.delete(
    "/{id}/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a network",
    description="Force removes the specified network, and any Podman containers attached to it, belonging to the authenticated user. Requires a valid Bearer token."
)
def delete_network(
    network: OwnedNetwork,
    db: Annotated[Session, Depends(get_db)]
):
    network_name = network.attributes["name"]

    with PodmanClient.from_env() as client:
        if client.networks.exists(network_name):
            try:
                client.networks.remove(network_name, force=True)
            except APIError as e:
                raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    db.delete(network)
    db.commit()


@router.post(
    "/{id}/disconnect/{container_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Disconnect a container from a network",
    description="Force disconnects the specified container from the specified network. Both must belong to the authenticated user. Requires a valid Bearer token."
)
def disconnect_container(
    container_id: int,
    network: OwnedNetwork,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    container = db.execute(select(models.Container).where(models.Container.id == container_id)).scalar_one_or_none()
    if not container:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    if container.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="That container does not belong to you")

    try:
        with PodmanClient.from_env() as client:
            connected = client.containers.get(container.attributes["Id"]).attrs.get("NetworkSettings", {}).get("Networks") or {}
            if network.attributes["name"] not in connected:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That container is not connected to this network")
            client.networks.get(network.attributes["name"]).disconnect(container.attributes["Id"], force=True)
    except NotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found on Podman service")
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    if container in network.containers:
        network.containers.remove(container)
        db.commit()
