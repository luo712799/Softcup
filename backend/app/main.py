import os
from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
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

from app.api.profile_metrics import router as metrics_router
app.include_router(metrics_router)

from app.api.wx_api import router as wx_router
app.include_router(wx_router)

@app.get("/api/health")
def health():
    return {"code": 200, "data": {"status": "ok"}, "message": "ok"}

# ── 前端静态文件服务 ──
FRONTEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "frontend", "dist")
if os.path.isdir(FRONTEND_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIR, "assets")), name="assets")
    fonts_dir = os.path.join(FRONTEND_DIR, "fonts")
    if os.path.isdir(fonts_dir):
        app.mount("/fonts", StaticFiles(directory=fonts_dir), name="fonts")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_frontend(full_path: str):
        """SPA fallback — 所有非 /api 请求返回 index.html"""
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        index_path = os.path.join(FRONTEND_DIR, "index.html")
        if os.path.isfile(index_path):
            return HTMLResponse(open(index_path, encoding="utf-8").read())
        return HTMLResponse("<h1>前端未构建，请运行 npm run build</h1>", status_code=404)

    # 也挂载根目录静态文件
    @app.get("/logo.png", include_in_schema=False)
    async def logo(): return FileResponse(os.path.join(FRONTEND_DIR, "logo.png"))
    @app.get("/logo.jpg", include_in_schema=False)
    async def logo_jpg(): return FileResponse(os.path.join(FRONTEND_DIR, "logo.jpg"))
    @app.get("/ai-avatar.png", include_in_schema=False)
    async def avatar(): return FileResponse(os.path.join(FRONTEND_DIR, "ai-avatar.png"))
    @app.get("/zhicheng-text.png", include_in_schema=False)
    async def zhicheng(): return FileResponse(os.path.join(FRONTEND_DIR, "zhicheng-text.png"))
