"""知识图谱生成 API"""
import json
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.resource_service import save_resource
from app.agents.kg_agent import KGAgent

router = APIRouter(prefix="/api/kg", tags=["知识图谱"])
security = HTTPBearer()


@router.post("/generate")
async def generate_kg(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """从文本生成知识图谱"""
    user = get_current_user(db, credentials.credentials)
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"code": 400, "data": None, "message": "请求体格式错误"}, status_code=400)

    text = body.get("text") or body.get("content") or ""
    title = body.get("title", "知识图谱")
    knowledge_points = body.get("knowledge_points", [])
    save = body.get("save", True)

    if not text.strip():
        return {"code": 400, "data": None, "message": "文本内容不能为空"}

    agent = KGAgent()
    result = agent.generate(text)

    resource_id = None
    if save and not result.get("error"):
        try:
            resource = save_resource(
                db, user.id, resource_type="knowledge_graph", title=title,
                content=json.dumps(result, ensure_ascii=False),
                knowledge_points=knowledge_points, difficulty="intermediate",
                generated_by="kg_agent",
            )
            resource_id = resource.id
        except Exception:
            pass

    return {
        "code": 200,
        "data": {**result, "resource_id": resource_id},
        "message": "生成完成" if not result.get("error") else result["error"],
    }
