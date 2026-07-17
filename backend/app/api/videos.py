"""Serve generated video HTML files."""
from fastapi import APIRouter
from fastapi.responses import FileResponse, HTMLResponse
from pathlib import Path

router = APIRouter(prefix="/api/videos", tags=["视频"])

VIDEO_DIR = Path(__file__).resolve().parent.parent.parent.parent / "data" / "videos"


@router.get("/stream/{filename}")
async def stream_video(filename: str):
    """Serve a generated video HTML file."""
    filepath = VIDEO_DIR / filename
    if not filepath.exists() or not filepath.suffix == ".html":
        return HTMLResponse("<h1>Video not found</h1>", status_code=404)
    return FileResponse(filepath, media_type="text/html")
