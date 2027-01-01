from __future__ import annotations
from typing import Annotated, Literal
from pydantic import AfterValidator, BaseModel, ConfigDict, Field

AlphanumericUsername = Annotated[
    str,
    Field(min_length=1, max_length=50, pattern=r"^[a-zA-Z0-9]+$"),
]

class UserBase(BaseModel):
    username: AlphanumericUsername

class UserCreate(UserBase):
    password: str

class UserLogin(UserCreate):
    pass

class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

def reject_reserved_name(name: str) -> str:
    if name.lower() == "create":
        raise ValueError('The name "create" is reserved')
    return name

PodmanName = Annotated[
    str,
    Field(min_length=1, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.-]*$"),
    AfterValidator(reject_reserved_name),
]

class ContainerBase(BaseModel):
    pass

class VolumeMount(BaseModel):
    volume: PodmanName
    path: Annotated[str, Field(pattern=r"^/")]
    mode: Literal["rw", "ro"] = "rw"

class HealthCheck(BaseModel):
    command: str
    interval: int
    timeout: int
    retries: int

class ContainerCreate(ContainerBase):
    name: PodmanName
    image: str
    envs: dict | None = None
    port: Annotated[int, Field(ge=1, le=65535)] | None = None
    networks: list[PodmanName] = []
    volumes: list[VolumeMount] = []
    healthcheck: HealthCheck | None = None

class NetworkBase(BaseModel):
    pass

class NetworkCreate(NetworkBase):
    name: PodmanName

class NetworkResponse(NetworkBase):
    attributes: dict
    containers: list[dict]
    pods: list[dict]

class VolumeBase(BaseModel):
    pass

class VolumeCreate(VolumeBase):
    name: PodmanName

class PodBase(BaseModel):
    pass

class PodCreate(PodBase):
    name: PodmanName
    port: Annotated[int, Field(ge=1, le=65535)] | None = None
    networks: list[PodmanName] = []