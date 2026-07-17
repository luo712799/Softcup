from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from fastapi.responses import StreamingResponse
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import (
    get_or_create_profile, update_profile, get_chat_history, save_message
)
from app.agents.profile_agent import ProfileAgent
from app.schemas.profile import ProfileChatRequest
from app.utils.sse import sse_event, sse_done

router = APIRouter(prefix="/api/profile", tags=["画像"])
security = HTTPBearer()

@router.post("/chat")
async def profile_chat(
    req: ProfileChatRequest,
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, token.credentials)
    agent = ProfileAgent()
    # 永久Token保护：只从DB拉取最近6条消息（3轮对话），多余历史绝不传送给大模型
    history = get_chat_history(db, user.id, limit=6)
    history_list = [{"role": h.role.value, "content": h.content} for h in reversed(history)]

    async def generate():
        full_response = ""
        # 立即保存用户消息，即使后续中断也能在历史中看到
        save_message(db, user.id, "user", req.message)
        try:
            yield sse_event("agent_status", {"agent": "profile_agent", "status": "thinking"})
            # Stream the chat response
            for chunk in agent.chat(req.message, history_list):
                full_response += chunk
                yield sse_event("chunk", {"content": chunk})

            # 立即保存助手回复，不等到画像提取完成
            save_message(db, user.id, "agent", full_response,
                         agent_name="profile_agent")

            # Extract profile from conversation (include full history for context)
            yield sse_event("agent_status", {"agent": "profile_agent", "status": "extracting"})
            history_text = "\n".join([f"{'学生' if h['role']=='user' else '助手'}: {h['content']}" for h in reversed(history_list)])
            conversation_text = f"{history_text}\n学生: {req.message}\n助手: {full_response}"
            profile_data = agent.extract_profile(conversation_text)

            if "error" not in profile_data:
                update_profile(db, user.id, profile_data)
                yield sse_event("profile_update", profile_data)

            yield sse_done()
        except Exception as e:
            import logging
            logging.getLogger("uvicorn").error(f"Profile chat error: {e}")
            yield sse_event("error", {"message": f"对话服务异常: {str(e)}"})
            yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")

import json

def _parse_json_field(value):
    """Parse JSON string fields back to dict/list for API response"""
    if isinstance(value, str):
        try:
            return json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return value
    return value

@router.get("")
def get_profile(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)
    return {
        "code": 200,
        "data": {
            "knowledge_base": _parse_json_field(profile.knowledge_base),
            "cognitive_style": profile.cognitive_style,
            "weak_point_pref": _parse_json_field(profile.weak_point_pref),
            "learning_goal": _parse_json_field(profile.learning_goal),
            "learning_pace": profile.learning_pace,
            "major_background": _parse_json_field(profile.major_background),
            "profile_version": profile.profile_version,
        },
        "message": "ok",
    }

@router.get("/version")
def get_profile_versions(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)
    return {
        "code": 200,
        "data": {"current_version": profile.profile_version, "updated_at": str(profile.updated_at)},
        "message": "ok",
    }

@router.get("/history")
def get_history(
    limit: int = 50,
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    """获取画像对话历史，前端用来自动恢复聊天记录"""
    user = get_current_user(db, token.credentials)
    history = get_chat_history(db, user.id, limit=limit)
    items = [{
        "id": h.id,
        "role": h.role.value,
        "agent_name": h.agent_name,
        "content": h.content,
        "created_at": str(h.created_at),
    } for h in reversed(history)]  # reversed = 时间正序
    return {"code": 200, "data": {"items": items, "total": len(items)}, "message": "ok"}

# ── 实时专注度 ──
_focus_data: dict = {}

@router.post("/focus")
async def report_focus(request: Request, token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    body = await request.json()
    score = min(100, max(0, int(body.get("score", 50))))
    _focus_data[str(user.id)] = {"score": score, "events": body.get("events", 0)}
    return {"code": 200, "data": {"score": score}, "message": "ok"}

@router.get("/focus")
def get_focus(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    return {"code": 200, "data": _focus_data.get(str(user.id), {"score": 50, "events": 0}), "message": "ok"}

# ── AI 学习摘要 ──
_summary_cache: dict = {}

@router.get("/summary")
def get_summary(period: str = "today", token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    cache_key = f"{user.id}_{period}"
    cached = _summary_cache.get(cache_key, {})
    from datetime import datetime, timedelta
    if cached and (datetime.now() - cached.get("ts", datetime.min)).seconds < 30:
        return {"code": 200, "data": {"summary": cached["text"], "period": period}, "message": "ok"}
    try:
        from openai import OpenAI
        from app.config import settings
        from app.services.evaluation_service import get_learning_stats
        client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
        stats = get_learning_stats(db, user.id)
        focus = _focus_data.get(str(user.id), {}).get("score", 50)
        quiz_count = stats.get('quiz_count', 0)
        avg_score = stats.get('average_quiz_score', 0)
        study_min = stats.get('total_study_time_seconds', 0) // 60
        period_label = "今日" if period == "today" else "本周"
        prompt = f"""请以"学习状态回顾"口吻用2-3句话总结学生{period_label}学习情况。数据：测评{quiz_count}次均分{avg_score}专注度{focus}学习{study_min}分钟。判断勤奋/懒散、节奏稳定性、整体趋势。直接回答不要JSON语气温暖。"""
        resp = client.chat.completions.create(model=settings.deepseek_model, messages=[{"role":"user","content":prompt}], max_tokens=200, temperature=0.5)
        text = resp.choices[0].message.content.strip()
    except Exception:
        text = f"{period_label}学习状态平稳，建议保持当前节奏。"
    _summary_cache[cache_key] = {"text": text, "ts": datetime.now()}
    return {"code": 200, "data": {"summary": text, "period": period}, "message": "ok"}

# ── 画像版本 ──
@router.get("/version")
def get_profile_versions(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)
    return {"code": 200, "data": {"current_version": profile.profile_version, "updated_at": str(profile.updated_at)}, "message": "ok"}

# ── 重置画像（开启新一轮构建）──
@router.post("/reset")
def reset_profile(token: str = Depends(security), db: Session = Depends(get_db)):
    """清空对话历史和画像数据，开启新一轮画像构建。学习资源和学习路径不受影响。"""
    user = get_current_user(db, token.credentials)
    from app.models.conversation import Conversation

    # 1. 清空对话历史
    db.query(Conversation).filter(Conversation.user_id == user.id).delete()

    # 2. 重置画像为默认值
    profile = get_or_create_profile(db, user.id)
    profile.knowledge_base = None
    profile.cognitive_style = None
    profile.weak_point_pref = None
    profile.learning_goal = None
    profile.learning_pace = None
    profile.major_background = None
    profile.profile_version = (profile.profile_version or 0) + 1

    db.commit()

    # 3. 归档活跃学习路径
    from app.models.learning_path import PathStatus
    from app.services.path_service import get_active_path as _get_active_path
    lp = _get_active_path(db, user.id)
    if lp:
        lp.status = PathStatus.archived
        db.commit()

    # 4. 清除内存缓存
    _focus_data.pop(str(user.id), None)
    _summary_cache_keys = [k for k in _summary_cache if k.startswith(f"{user.id}_")]
    for k in _summary_cache_keys:
        del _summary_cache[k]

    # 4. 清除画像快照缓存
    from app.api.portrait import _snapshot_store
    nonlocal_snaps = [s for s in _snapshot_store if s.get("user_id") != user.id]
    _snapshot_store.clear()
    _snapshot_store.extend(nonlocal_snaps)

    return {"code": 200, "data": {"profile_version": profile.profile_version}, "message": "画像已重置，开始新的对话吧"}  # 画像已重置
