from fastapi import Depends, APIRouter, status, HTTPException
from backend import models
from typing import Annotated, Iterator
from backend.schemas import NetworkCreate, NetworkResponse
from backend.auth import get_current_user
from podman import PodmanClient
from podman.domain.networks import Network
from podman.errors.exceptions import APIError, NotFound

router = APIRouter()


def get_owned_network(
    name: str,
    user: Annotated[models.User, Depends(get_current_user)],
) -> Iterator[Network]:
    with PodmanClient.from_env() as client:
        try:
            network = client.networks.get(name)
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That network does not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        labels = network.attrs.get("labels") or {}
        if labels.get("user") != str(user.id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That network does not exist")

        yield network

OwnedNetwork = Annotated[Network, Depends(get_owned_network)]

@router.get(
    "",
    response_model=list[dict],
    status_code=status.HTTP_200_OK,
    summary="Get your networks",
    description="Finds and returns all networks owned by the authenticated user. Requires a valid Bearer token."
)
def get_networks(user: Annotated[models.User, Depends(get_current_user)]):
    try:
        with PodmanClient.from_env() as client:
            networks = client.networks.list(filters={"label": f"user={user.id}"})
            return [network.attrs for network in networks]
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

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
):
    with PodmanClient.from_env() as client:
        if client.networks.exists(net.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

        try:
            network = client.networks.create(
                name=net.name,
                driver="bridge",
                dns_enabled=True,
                labels={"user": str(user.id)},
            )
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        return NetworkResponse(attributes=network.attrs, containers=[], pods=[])

@router.get(
    "/{name}",
    response_model=NetworkResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a network",
    description="Finds and returns a bridge network belonging to the specified user. Requires a valid Bearer token."
)
def get_network(
    network: OwnedNetwork,
    user: Annotated[models.User, Depends(get_current_user)],
):
    try:
        with PodmanClient.from_env() as client:
            containers = client.containers.list(
                all=True,
                sparse=False,
                filters={"label": f"user={user.id}", "network": network.name},
            )
            pods = client.pods.list(filters={"label": f"user={user.id}", "network": network.name})
            pod_attrs = [client.pods.get(pod.id).attrs for pod in pods]
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

    return NetworkResponse(
        attributes=network.attrs,
        containers=[container.attrs for container in containers if not container.attrs.get("Pod")],
        pods=pod_attrs,
    )

@router.delete(
    "/{name}/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a network",
    description="Removes the specified network unless there are still containers on it. Requires a valid Bearer token."
)
def delete_network(network: OwnedNetwork):
    try:
        network.remove()
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))


@router.post(
    "/{name}/disconnect/{container_name}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Disconnect a container from a network",
    description="Force disconnects the specified container from the specified network. Both must belong to the authenticated user. Requires a valid Bearer token."
)
def disconnect_container(
    container_name: str,
    network: OwnedNetwork,
    user: Annotated[models.User, Depends(get_current_user)],
):
    try:
        with PodmanClient.from_env() as client:
            container = client.containers.get(container_name)
            labels = container.attrs.get("Config", {}).get("Labels") or {}
            if labels.get("user") != str(user.id):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")

            connected = container.attrs.get("NetworkSettings", {}).get("Networks") or {}
            if network.name not in connected:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That container is not connected to this network")
            network.disconnect(container.id, force=True)
    except NotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That container does not exist")
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

@router.post(
    "/{name}/disconnect/pod/{pod_name}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Disconnect a pod from a network",
    description="Force disconnects the specified pod from the specified network by disconnecting its infra container, which owns the network for every container in the pod. Both must belong to the authenticated user. Requires a valid Bearer token."
)
def disconnect_pod(
    pod_name: str,
    network: OwnedNetwork,
    user: Annotated[models.User, Depends(get_current_user)],
):
    try:
        with PodmanClient.from_env() as client:
            pod = client.pods.get(pod_name)
            labels = pod.attrs.get("Labels") or {}
            if labels.get("user") != str(user.id):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That pod does not exist")

            infra = client.containers.get(pod.attrs["InfraContainerID"])
            connected = infra.attrs.get("NetworkSettings", {}).get("Networks") or {}
            if network.name not in connected:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That pod is not connected to this network")
            network.disconnect(infra.id, force=True)
    except NotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That pod does not exist")
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

