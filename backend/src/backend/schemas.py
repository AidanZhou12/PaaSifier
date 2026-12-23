from __future__ import annotations
from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field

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

PodmanName = Annotated[
    str,
    Field(min_length=1, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.-]*$"),
]

class ContainerBase(BaseModel):
    pass

class ContainerCreate(ContainerBase):
    name: PodmanName
    image: str
    envs: dict
    port: Annotated[int, Field(ge=1, le=65535)] | None = None
    network_id: int | None = None

class ContainerResponse(ContainerBase):
    id: int
    user_id: int
    envs: dict | None
    attributes: dict

class NetworkBase(BaseModel):
    pass

class NetworkCreate(NetworkBase):
    name: PodmanName

class NetworkResponse(NetworkBase):
    id: int
    user_id: int
    attributes: dict
    containers: list[ContainerResponse]