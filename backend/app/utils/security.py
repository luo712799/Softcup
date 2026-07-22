from datetime import datetime, timedelta, timezone
import hashlib, os
import bcrypt
import jwt as pyjwt
from app.config import settings

def hash_password(password: str) -> str:
    """使用 bcrypt 加密密码"""
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(plain: str, hashed: str) -> bool:
    """验证密码，兼容 bcrypt 和 PBKDF2 两种格式"""
    # bcrypt 格式：以 $2b$ 开头
    if hashed.startswith('$2b$'):
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    # PBKDF2 格式：salt$hash（旧格式兼容）
    parts = hashed.split('$', 1)
    if len(parts) == 2:
        salt, h = parts
        return hashlib.pbkdf2_hmac('sha256', plain.encode(), salt.encode(), 100000).hex() == h
    return False

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    to_encode.update({"exp": expire})
    return pyjwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)

def decode_access_token(token: str) -> dict:
    return pyjwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
