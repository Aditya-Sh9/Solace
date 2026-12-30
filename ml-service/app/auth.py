import hmac
from fastapi import Header, HTTPException, status
from .config import settings


async def verify_api_key(x_api_key: str = Header(..., alias="X-API-Key")) -> None:
    # constant-time compare prevents timing-based key enumeration
    # (as bytes: comparing text raises on an accented letter, which answered 500 instead of 401)
    if not hmac.compare_digest(x_api_key.encode(), settings.ml_api_key.encode()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )
