from fastapi import Cookie, Depends, APIRouter, Response, status, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from backend.database import get_db
from backend import models
from typing import Annotated
from backend.schemas import ContainerBase, ContainerCreate, ContainerResponse
from backend.auth import get_current_user
from podman import PodmanClient

router = APIRouter()

@router.post("/create", response_model=ContainerResponse, status_code=status.HTTP_201_CREATED)
def create_container(
    cont: ContainerCreate,
    user: Annotated[models.User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)]
):
    with PodmanClient() as client:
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