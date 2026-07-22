from datetime import datetime, timedelta, timezone
import hashlib, os
import bcrypt
import jwt as pyjwt
from app.config import settings

def hash_password(password: str) -> str:
    """bcrypt 加密（兼容已有用户）"""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    """验证密码，同时兼容 bcrypt 和 PBKDF2 两种格式"""
    # bcrypt 格式: $2b$...
    if hashed.startswith("$2"):
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    # PBKDF2 格式: salt$hash
    if "$" in hashed:
        salt, h = hashed.split("$", 1)
        return hashlib.pbkdf2_hmac("sha256", plain.encode(), salt.encode(), 100000).hex() == h
    return False

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    to_encode.update({"exp": expire})
    return pyjwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)

def decode_access_token(token: str) -> dict:
    return pyjwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
