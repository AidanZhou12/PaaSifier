from fastapi import Depends, APIRouter, status, HTTPException
from backend import models
from typing import Annotated, Iterator
from backend.schemas import ContainerCreate, PodCreate
from backend.auth import get_current_user
from podman import PodmanClient
from podman.domain.pods import Pod
from podman.errors.exceptions import APIError, ImageNotFound, NotFound

router = APIRouter()


def get_owned_pod(
    name: str,
    user: Annotated[models.User, Depends(get_current_user)],
) -> Iterator[Pod]:
    with PodmanClient.from_env() as client:
        try:
            pod = client.pods.get(name)
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That pod does not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        labels = pod.attrs.get("Labels") or {}
        if labels.get("user") != str(user.id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That pod does not exist")

        yield pod

OwnedPod = Annotated[Pod, Depends(get_owned_pod)]

@router.post(
    "",
    response_model=dict,
    status_code=status.HTTP_201_CREATED,
    summary="Create a pod",
    description="Creates a new named pod owned by the authenticated user. Requires a valid Bearer token.",
)
def create_pod(
    pod: PodCreate,
    user: Annotated[models.User, Depends(get_current_user)],
):
    owner = str(user.id)
    network_names = set(pod.networks)

    with PodmanClient.from_env() as client:
        if client.pods.exists(pod.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

        try:
            for name in network_names:
                if (client.networks.get(name).attrs.get("labels") or {}).get("user") != owner:
                    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more networks do not exist")
        except NotFound:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="One or more networks do not exist")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        port_args = {"portmappings": [{"container_port": pod.port, "host_port": 0, "protocol": "tcp"}]} if pod.port else {}
        network_args = {
            "netns": {"nsmode": "bridge"},
            "networks": {name: {} for name in network_names},
        } if network_names else {}

        try:
            created = client.pods.create(
                name=pod.name,
                labels={"user": owner},
                **port_args,
                **network_args,
            )
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        return created.attrs

@router.get(
    "",
    response_model=list[dict],
    status_code=status.HTTP_200_OK,
    summary="Get your pods",
    description="Finds and returns all pods owned by the authenticated user. Requires a valid Bearer token."
)
def get_pods(user: Annotated[models.User, Depends(get_current_user)]):
    try:
        with PodmanClient.from_env() as client:
            pods = client.pods.list(filters={"label": f"user={user.id}"})
            return [client.pods.get(pod.id).attrs for pod in pods]
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

@router.get(
    "/{name}",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Get a pod",
    description="Finds and returns a pod owned by the authenticated user. Requires a valid Bearer token."
)
def get_pod(pod: OwnedPod):
    return pod.attrs

@router.post(
    "/{name}/start",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Start a pod",
    description="Verifies the pod instance and starts the pod owned by the authenticated user. Requires a valid Bearer token.",
)
def start_pod(pod: OwnedPod):
    try:
        pod.start()
        pod.reload()
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))
    return pod.attrs

@router.post(
    "/{name}/stop",
    response_model=dict,
    status_code=status.HTTP_200_OK,
    summary="Stop a pod",
    description="Verifies the pod instance and stops the pod owned by the authenticated user. Requires a valid Bearer token.",
)
def stop_pod(pod: OwnedPod):
    try:
        pod.stop()
        pod.reload()
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))
    return pod.attrs

@router.delete(
    "/{name}/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a pod",
    description="Finds and removes the specified pod belonging to the authenticated user, along with the containers in it. Requires a valid Bearer token."
)
def delete_pod(pod: OwnedPod):
    try:
        pod.remove(force=True)
    except APIError as e:
        raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

@router.post(
    "/{name}",
    response_model=dict,
    status_code=status.HTTP_201_CREATED,
    summary="Create a container in a pod",
    description="Pulls the specified image via Podman and creates a new named container inside the pod owned by the authenticated user. The pod provides the networks and ports, so they cannot be set on the container. Requires a valid Bearer token.",
)
def create_pod_container(
    cont: ContainerCreate,
    pod: OwnedPod,
    user: Annotated[models.User, Depends(get_current_user)],
):
    if cont.networks or cont.port:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Networks and ports are set on the pod, not on its containers")

    owner = str(user.id)

    with PodmanClient.from_env() as client:
        if client.containers.exists(cont.name):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That name is taken")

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
                volumes=volume_args,
                labels={"user": owner},
                pod=pod.id,
                **health_arg,
            )
        except ImageNotFound:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image not found on Podman service")
        except APIError as e:
            raise HTTPException(status_code=e.status_code or status.HTTP_502_BAD_GATEWAY, detail=str(e))

        return container.attrs
