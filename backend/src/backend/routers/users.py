from fastapi import Cookie, Depends, APIRouter, Response, status, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from backend.database import get_db
from backend import models
from typing import Annotated
from backend.schemas import UserBase, UserCreate, UserLogin, UserResponse, TokenResponse
from backend.auth import (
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

def _login_response(db: Session, response: Response, user: models.User) -> TokenResponse:
    refresh_token = start_refresh_family(db, user.id)
    db.commit()
    set_refresh_cookie(response, refresh_token)
    return TokenResponse(access_token=create_access_token(user.id), user=UserResponse.model_validate(user))


@router.post(
    "/create",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user",
    description="Creates a new user account with the given username and password. Returns an access token and sets a refresh token cookie.",
)
def create_user(user: UserCreate, response: Response, db: Annotated[Session, Depends(get_db)]):
    """Register a new user account.

    Checks that the username is not already taken, hashes the password,
    persists the new user, then issues a fresh access/refresh token pair.
    """
    account = db.execute(select(models.User).where(models.User.username == user.username)).scalar_one_or_none()
    if account:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="That username is taken")
    data = user.password.encode("utf-8")
    hash_result = hashlib.sha256(data).hexdigest()
    new_user = models.User(
        username=user.username,
        password_hash=hash_result
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return _login_response(db, response, new_user)

@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Log in",
    description="Authenticates an existing user. Returns an access token and sets a refresh token cookie.",
)
def login(creds: UserLogin, response: Response, db: Annotated[Session, Depends(get_db)]):
    """Authenticate a user and issue tokens.

    Looks up the user by username, verifies the password hash using a
    constant-time comparison, then issues a fresh access/refresh token pair.
    """
    account = db.execute(select(models.User).where(models.User.username == creds.username)).scalar_one_or_none()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="That username does not exist")
    data = creds.password.encode("utf-8")
    hash_result = hashlib.sha256(data).hexdigest()
    if hmac.compare_digest(account.password_hash, hash_result):
        return _login_response(db, response, account)
    else:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password")


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current user",
    description="Returns the profile of the currently authenticated user. Requires a valid Bearer token.",
)
def read_current_user(user: Annotated[models.User, Depends(get_current_user)]):
    """Return the authenticated user's profile.

    The user is resolved from the Bearer token by the get_current_user dependency.
    """
    return user


@router.post(
    "/refresh",
    response_model=TokenResponse,
    summary="Refresh access token",
    description="Rotates the refresh token cookie and returns a new access token. The old refresh token is invalidated. If the token has been reused outside the grace period, the entire token family is revoked.",
)
def refresh(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE_NAME)] = None,
):
    """Rotate the refresh token and issue a new access token.

    Reads the refresh token from the HTTP-only cookie, validates it, marks it
    as used, and issues a new refresh token in the same family. On reuse
    outside the grace window the whole family is revoked as a theft signal.
    """
    try:
        user, new_refresh_token = rotate_refresh_token(db, refresh_token)
    except HTTPException as exc:
        cleanup = Response()
        clear_refresh_cookie(cleanup)
        exc.headers = {**(exc.headers or {}), "set-cookie": cleanup.headers["set-cookie"]}
        raise
    set_refresh_cookie(response, new_refresh_token)
    return TokenResponse(access_token=create_access_token(user.id), user=UserResponse.model_validate(user))


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Log out",
    description="Revokes the refresh token family associated with the current session and clears the refresh token cookie.",
)
def logout(
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE_NAME)] = None,
):
    """Log out the current session.

    Revokes all refresh tokens in the family tied to the current cookie,
    then clears the cookie from the response.
    """
    revoke_refresh_token(db, refresh_token)
    clear_refresh_cookie(response)