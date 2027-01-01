from fastapi import Depends, APIRouter, status, HTTPException
from backend import models
from typing import Annotated, Iterator
from backend.schemas import ContainerCreate
from backend.auth import get_current_user
from podman import PodmanClient
from podman.domain.containers import Container
from podman.errors.exceptions import APIError, ImageNotFound, NotFound

router = APIRouter()


def get_owned_container(
    name: str,
    user: Annotated[models.User, Depends(get_current_user)],
) -> Iterator[Container]:
    with PodmanClient.from_env() as client:
        try:
            container = client.containers.get(name)
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        labels = container.attrs.get("Config", {}).get("Labels") or {}
        if labels.get("user") != str(user.id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")

        yield container

OwnedContainer = Annotated[Container, Depends(get_owned_container)]

@router.post(
    "",
    response_model=dict,
    status_code=status.HTTP_201_CREATED,
    summary="Create a container",
    description="Pulls the specified image via Podman and creates a new named container owned by the authenticated user. Requires a valid Bearer token.",
)
def create_container(
    cont: ContainerCreate,
    user: Annotated[models.User, Depends(get_current_user)],
):
    owner = str(user.id)
    network_names = set(cont.networks)

    with PodmanClient.from_env() as client:
        if client.containers.exists(cont.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

        try:
            for name in network_names:
                if (client.networks.get(name).attrs.get("labels") or {}).get("user") != owner:
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more networks do not exist")
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more networks do not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        try:
            for mount in cont.volumes:
                if (client.volumes.get(mount.volume).attrs.get("Labels") or {}).get("user") != owner:
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more volumes do not exist")
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more volumes do not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        try:
            client.images.pull(cont.image)
            ports = {f"{cont.port}/tcp": None} if cont.port else {}
            network_args = {
                "network_mode": "bridge",
                "networks": {name: {} for name in network_names},
            } if network_names else {}
            volume_args = {mount.volume: {"bind": mount.path, "mode": mount.mode} for mount in cont.volumes}
            health_arg = {
                "healthcheck": {
                    "Test": ["CMD"] + [word for word in cont.healthcheck.command.split()], 
                    "Interval": cont.healthcheck.interval * 10 ** 9, 
                    "Timeout": cont.healthcheck.timeout * 10 ** 9, 
                    "Retries": cont.healthcheck.retries}} if cont.healthcheck else {}
            container = client.containers.create(
                image=cont.image,
                name=cont.name,
                environment=cont.envs,
                ports=ports,
                volumes=volume_args,
                labels={"user": owner},
                **network_args,
                **health_arg,
            )
        except ImageNotFound:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image not found on Podman service")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        return container.attrs

@router.post(
    "/{name}/start",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Start a container",
    description="Verifies the container instance and starts the container owned by the authenticated user. Requires a valid Bearer token.",
)
def start_container(container: OwnedContainer):
    try:
        container.start()
        container.wait(condition="running")
        container.reload()
    except:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Container could not be started")
    return container.attrs

@router.get(
    "",
    response_model=list[dict],
    status_code=status.HTTP_200_OK,
    summary="Get your containers",
    description="Finds and returns all containers owned by the authenticated user. Requires a valid Bearer token."
)
def get_containers(user: Annotated[models.User, Depends(get_current_user)]):
    try:
        with PodmanClient.from_env() as client:
            containers = client.containers.list(
                all=True,
                sparse=False,
                filters={"label": f"user={user.id}"},
            )
            return [container.attrs for container in containers if not container.attrs.get("Pod")]
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

@router.delete(
    "/{name}/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a container",
    description="Finds and removes specified container belonging to authenticated user. Requires a valid Bearer token."
)
def delete_container(container: OwnedContainer):
    container.remove(force=True)

@router.post(
    "/{name}/stop",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Stops a running container",
    description="Verifies the container instance and stops the container owned by the authenticated user. Requires a valid Bearer token.",
)
def stop_container(container: OwnedContainer):
    try:
        container.stop(ignore=True)
        container.wait(condition="exited")
        container.reload()
    except:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Container could not be stopped")
    return container.attrs

@router.get(
    "/{name}/logs",
    response_model=list[str],
    status_code=status.HTTP_200_OK,
    summary="Get container logs",
    description="Returns all logs for the specified container. Pass 'since' as a Unix timestamp (seconds) to fetch only new lines since that time. Requires a valid Bearer token.",
)
def get_container_logs(container: OwnedContainer, since: int = 0):
    try:
        result = container.logs(stdout=True, stderr=True, timestamps=True, since=since)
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
    "/{name}",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Get one container",
    description="Finds and returns container specified by the authenticated user. Requires a valid bearer token"
)
def get_container(container: OwnedContainer):
    return container.attrs

