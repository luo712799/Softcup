from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.database import engine, Base
from app.api.auth import router as auth_router

logger = logging.getLogger("uvicorn")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables verified/created successfully.")
    except Exception as e:
        logger.warning(f"Database connection failed, app will run without DB: {e}")
    yield


app = FastAPI(title="个性化学习多智能体系统", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": exc.status_code, "data": None, "message": str(exc.detail)},
    )

@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"code": 500, "data": None, "message": "服务器内部错误"},
    )

app.include_router(auth_router)

from app.api.profile import router as profile_router
app.include_router(profile_router)

from app.api.resource import router as resource_router
app.include_router(resource_router)

from app.api.path import router as path_router
app.include_router(path_router)

from app.api.tutoring import router as tutoring_router
app.include_router(tutoring_router)

from app.api.evaluation import router as evaluation_router
app.include_router(evaluation_router)
from app.api.kg import router as kg_router
app.include_router(kg_router)
from app.api.plan import router as plan_router
app.include_router(plan_router)
from app.api.profile_metrics import router as pm_router
app.include_router(pm_router)
from app.api.videos import router as video_router
app.include_router(video_router)
from app.api.checkin import router as checkin_router
from app.api.ai import router as ai_router
app.include_router(checkin_router)
app.include_router(ai_router)

from app.api.portrait import router as portrait_router
app.include_router(portrait_router)

from app.api.teacher import router as teacher_router
app.include_router(teacher_router)

@app.get("/api/health")
def health():
    return {"code": 200, "data": {"status": "ok"}, "message": "ok"}
