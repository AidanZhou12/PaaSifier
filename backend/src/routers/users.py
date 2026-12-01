from fastapi import Cookie, Depends, APIRouter, Response, status, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from database import get_db
import models
from typing import Annotated
from schemas import UserBase, UserCreate, UserLogin, UserResponse, TokenResponse
from auth import (
    REFRESH_COOKIE_NAME,
    clear_refresh_cookie,
    create_access_token,
    get_current_user,
    revoke_refresh_token,
    rotate_refresh_token,
    set_refresh_cookie,
    start_refresh_family,
)
import hashlib
import hmac

router = APIRouter()