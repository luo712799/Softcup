import os
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.models.user import User, UserRole
from app.schemas.auth import RegisterRequest, LoginRequest
from app.utils.security import hash_password, verify_password, create_access_token

TEACHER_SECRET = os.getenv("TEACHER_SECRET", "888888")

def register(db: Session, req: RegisterRequest) -> dict:
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(status_code=400, detail="用户名已存在")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=400, detail="邮箱已注册")

    # 邀请码匹配 → 注册为教师
    role = UserRole.student
    if req.invite_code and req.invite_code == TEACHER_SECRET:
        role = UserRole.teacher

    user = User(
        username=req.username,
        email=req.email,
        password_hash=hash_password(req.password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "code": 200,
        "data": {"id": user.id, "username": user.username, "role": user.role.value},
        "message": "注册成功",
    }

def login(db: Session, req: LoginRequest) -> dict:
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    token = create_access_token({
        "sub": str(user.id),
        "username": user.username,
        "role": user.role.value,
    })
    return {
        "code": 200,
        "data": {"token": token, "username": user.username, "role": user.role.value},
        "message": "登录成功",
    }

def get_current_user(db: Session, token_str: str) -> User:
    from app.utils.security import decode_access_token
    try:
        payload = decode_access_token(token_str)
        user_id = int(payload["sub"])
    except Exception:
        raise HTTPException(status_code=401, detail="认证已过期，请重新登录")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="用户不存在")
    return user
