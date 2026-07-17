from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from app.database import get_db
from app.schemas.auth import RegisterRequest, LoginRequest
from app.services.auth_service import register, login, get_current_user

router = APIRouter(prefix="/api/auth", tags=["认证"])
security = HTTPBearer()

@router.post("/register")
def api_register(req: RegisterRequest, db: Session = Depends(get_db)):
    return register(db, req)

@router.post("/login")
def api_login(req: LoginRequest, db: Session = Depends(get_db)):
    return login(db, req)

@router.get("/me")
def api_me(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    return {
        "code": 200,
        "data": {"id": user.id, "username": user.username, "email": user.email, "role": user.role.value},
        "message": "ok",
    }
