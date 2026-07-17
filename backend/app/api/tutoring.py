import base64
import json
import os
import uuid
import jwt
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import func as sa_func
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, field_validator
from app.database import get_db, SessionLocal
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile, get_chat_history, save_message
from app.services.resource_service import get_resources
from app.agents.tutor_agent import TutorAgent
from app.schemas.tutoring import TutoringAskRequest
from app.utils.sse import sse_event, sse_done
from app.utils.content_filter import filter_content, sanitize_content
from app.utils.vision_helper import extract_text_from_image
from app.models.behavior import LearningBehavior, BehaviorType
from app.models.conversation import ChatSession, Conversation
from app.config import settings as app_settings

router = APIRouter(prefix="/api/tutoring", tags=["智能辅导"])
security = HTTPBearer()

MAX_IMAGE_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


# ── Request models ──
class FeedbackRequest(BaseModel):
    feedback_type: str
    feedback_content: str = ""
    context: str = ""

    @field_validator("feedback_type")
    @classmethod
    def validate_type(cls, v):
        if v not in ("positive", "correction"):
            raise ValueError("feedback_type 必须是 positive 或 correction")
        return v


class AskRequest(BaseModel):
    question: str
    session_id: str = ""  # 会话ID，空则自动创建

    @field_validator("question")
    @classmethod
    def validate_question(cls, v):
        if not v or not v.strip():
            raise ValueError("问题不能为空")
        if len(v.strip()) > 2000:
            raise ValueError("问题太长")
        return v.strip()


# ── Session helpers ──
def create_session(db: Session, user_id: int, title: str = "新对话") -> ChatSession:
    sess = ChatSession(user_id=user_id, title=title[:100])
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return sess


def update_session_title(db: Session, session_id: int, title: str):
    db.query(ChatSession).filter(ChatSession.id == session_id).update({"title": title[:100], "updated_at": sa_func.now()})
    db.commit()


def get_time_label(dt: datetime) -> str:
    """根据时间返回中文分组标签"""
    now = datetime.utcnow()
    today = now.date()
    d = dt.date() if hasattr(dt, 'date') else dt

    if d == today:
        return "今天"
    elif d == today - timedelta(days=1):
        return "昨天"
    elif d >= today - timedelta(days=7):
        return "7天内"
    elif d >= today - timedelta(days=30):
        return "30天内"
    else:
        return f"{d.year}年{d.month}月"


def format_relative_time(dt: datetime) -> str:
    """格式化为相对时间"""
    now = datetime.utcnow()
    diff = now - dt if hasattr(dt, '__sub__') else now - dt
    if diff.total_seconds() < 0 and hasattr(dt, '__sub__'):
        # Sometimes stored datetime might be slightly in the future; treat as "刚刚"
        return "刚刚"
    mins = int(diff.total_seconds() / 60)
    if mins < 1:
        return "刚刚"
    if mins < 60:
        return f"{mins}分钟前"
    hours = mins // 60
    if hours < 24:
        return f"{hours}小时前"
    return dt.strftime("%H:%M")  # fallback: show time


def get_grouped_sessions(db: Session, user_id: int) -> list[dict]:
    """获取按时间分组的会话列表"""
    sessions = db.query(ChatSession).filter(
        ChatSession.user_id == user_id,
        ChatSession.is_deleted == False
    ).order_by(ChatSession.updated_at.desc()).all()

    groups: dict[str, list[dict]] = {}
    for s in sessions:
        label = get_time_label(s.updated_at or s.created_at)
        if label not in groups:
            groups[label] = []
        groups[label].append({
            "id": str(s.id),
            "title": s.title or "新对话",
            "last_time": format_relative_time(s.updated_at or s.created_at),
            "updated_at": f"{(s.updated_at or s.created_at).isoformat()}Z",
            "created_at": f"{s.created_at.isoformat()}Z",
        })

    # 按固定顺序输出分组
    order = ["今天", "昨天", "7天内", "30天内"]
    result = []
    for label in order:
        if label in groups:
            result.append({"label": label, "sessions": groups[label]})
            del groups[label]
    # 剩余月份分组按名称倒序
    for label in sorted(groups.keys(), reverse=True):
        result.append({"label": label, "sessions": groups[label]})
    return result


# ── Helpers ──
def _get_profile_dict(db, user_id):
    profile = get_or_create_profile(db, user_id)
    return {
        "knowledge_base": profile.knowledge_base,
        "cognitive_style": profile.cognitive_style,
        "weak_point_pref": profile.weak_point_pref,
        "learning_goal": profile.learning_goal,
        "learning_pace": profile.learning_pace,
    }

def _get_resources_list(db, user_id):
    result = get_resources(db, user_id, page_size=10)
    return [{"id": r.id, "type": r.resource_type.value, "title": r.title} for r in result["items"]]


# ── Session API ──
@router.post("/session/new")
def new_session(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    sess = create_session(db, user.id)
    return {"code": 200, "data": {"session_id": str(sess.id), "title": sess.title}, "message": "ok"}


# ── History APIs ──
@router.get("/history/groups")
def get_history_groups(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    groups = get_grouped_sessions(db, user.id)
    return {"code": 200, "data": {"groups": groups}, "message": "ok"}


@router.get("/history/{session_id}")
def get_session_history(
    session_id: str,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    try:
        sid = int(session_id)
    except ValueError:
        return {"code": 400, "data": None, "message": "无效的session_id"}

    sess = db.query(ChatSession).filter(ChatSession.id == sid, ChatSession.user_id == user.id, ChatSession.is_deleted == False).first()
    if not sess:
        return {"code": 404, "data": None, "message": "会话不存在"}

    msgs = db.query(Conversation).filter(
        Conversation.session_id == sid, Conversation.user_id == user.id
    ).order_by(Conversation.created_at.asc()).all()

    items = [{
        "id": m.id, "role": m.role.value, "content": m.content,
        "agent_name": m.agent_name, "created_at": str(m.created_at),
    } for m in msgs]

    return {"code": 200, "data": {"session_id": str(sess.id), "title": sess.title, "messages": items}, "message": "ok"}


@router.delete("/session/{session_id}")
def delete_session(
    session_id: str,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    try:
        sid = int(session_id)
    except ValueError:
        return {"code": 400, "data": None, "message": "无效的session_id"}

    sess = db.query(ChatSession).filter(ChatSession.id == sid, ChatSession.user_id == user.id).first()
    if not sess:
        return {"code": 404, "data": None, "message": "会话不存在"}
    sess.is_deleted = True
    db.commit()
    return {"code": 200, "data": None, "message": "已删除"}


# ── Ask API (SSE) ──
@router.post("/ask")
async def ask_question(
    req: AskRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)
    question = req.question

    # 解析或创建 session
    session_id = None
    if req.session_id:
        try:
            sid = int(req.session_id)
            sess = db.query(ChatSession).filter(ChatSession.id == sid, ChatSession.user_id == user.id, ChatSession.is_deleted == False).first()
            if sess:
                session_id = sid
        except ValueError:
            pass
    if session_id is None:
        sess = create_session(db, user.id, question[:30] if len(question) > 30 else question)
        session_id = sess.id

    profile_dict = _get_profile_dict(db, user.id)
    resources = _get_resources_list(db, user.id)
    agent = TutorAgent()

    async def generate():
        yield sse_event("session_id", {"session_id": str(session_id)})
        yield sse_event("agent_status", {"agent": "tutor_agent", "status": "thinking"})

        full_answer = ""
        try:
            for chunk in agent.ask(question, profile_dict, resources):
                full_answer += chunk
                yield sse_event("chunk", {"content": chunk, "agent": "tutor_agent"})
        except Exception as e:
            yield sse_event("error", {"message": f"生成回答时出错: {str(e)}"})
            yield sse_done()
            return

        check = filter_content(full_answer)
        if not check["passed"]:
            full_answer = sanitize_content(full_answer)
            yield sse_event("warning", {"message": "回答中部分内容已被过滤"})

        save_message(db, user.id, "user", question, session_id=session_id)
        save_message(db, user.id, "agent", full_answer, agent_name="tutor_agent", session_id=session_id)

        # 用 LLM 提取关键知识点作为会话标题
        try:
            from openai import OpenAI
            title_client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
            title_resp = title_client.chat.completions.create(
                model=settings.deepseek_model,
                messages=[{"role": "system", "content": "从用户问题中提取1-2个最核心的知识点关键词，用中文回答，不超过10个字。直接回答，不要任何额外文字。"},
                           {"role": "user", "content": question[:200]}],
                temperature=0.3, max_tokens=30,
            )
            kp_title = title_resp.choices[0].message.content.strip()[:30]
            update_session_title(db, session_id, kp_title)
        except Exception:
            update_session_title(db, session_id, question[:30] if len(question) > 30 else question)

        yield sse_event("agent_status", {"agent": "tutor_agent", "status": "completed"})
        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")


# ── Ask with Image (SSE) ──
@router.post("/ask_with_image")
async def ask_question_with_image(
    file: UploadFile = File(...),
    text: str = Form(""),
    session_id: str = Form(""),
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, credentials.credentials)

    # 校验文件
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        return {"code": 400, "data": None, "message": "仅支持 JPG/PNG/WebP"}
    contents = await file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        return {"code": 400, "data": None, "message": "图片不能超过5MB"}

    # 保存图片
    os.makedirs("data/tutoring_images", exist_ok=True)
    ext = file.filename.split(".")[-1] if file.filename and "." in file.filename else "png"
    filename = f"{uuid.uuid4().hex}.{ext}"
    with open(os.path.join("data/tutoring_images", filename), "wb") as f:
        f.write(contents)

    # OCR
    img_base64 = base64.b64encode(contents).decode("utf-8")
    ocr_text = extract_text_from_image(img_base64)

    # 解析 session
    sid_db = None
    if session_id:
        try:
            s = db.query(ChatSession).filter(ChatSession.id == int(session_id), ChatSession.user_id == user.id, ChatSession.is_deleted == False).first()
            if s: sid_db = int(session_id)
        except ValueError: pass
    if sid_db is None:
        title = (text or "拍题答疑")[:30]
        sess = create_session(db, user.id, title)
        sid_db = sess.id

    profile_dict = _get_profile_dict(db, user.id)
    resources = _get_resources_list(db, user.id)
    agent = TutorAgent()

    async def generate():
        yield sse_event("session_id", {"session_id": str(sid_db)})
        yield sse_event("agent_status", {"agent": "tutor_agent", "status": "analyzing"})
        if ocr_text:
            yield sse_event("ocr_result", {"text": ocr_text, "status": "ok"})
        else:
            yield sse_event("ocr_result", {"text": "OCR未能识别到文字", "status": "failed"})

        full_answer = ""
        try:
            for chunk in agent.ask_with_image(text, ocr_text or "", profile_dict, resources):
                full_answer += chunk
                yield sse_event("chunk", {"content": chunk, "agent": "tutor_agent"})
        except Exception as e:
            yield sse_event("error", {"message": f"生成回答时出错: {str(e)}"})
            yield sse_done()
            return

        check = filter_content(full_answer)
        if not check["passed"]:
            full_answer = sanitize_content(full_answer)

        q_text = f"[拍题] {text}" if text else "[拍题]"
        if ocr_text: q_text += f"\n[OCR: {ocr_text[:300]}]"
        save_message(db, user.id, "user", q_text, session_id=sid_db)
        save_message(db, user.id, "agent", full_answer, agent_name="tutor_agent", session_id=sid_db)

        # LLM 提取关键知识点作为会话标题
        try:
            from openai import OpenAI
            title_client = OpenAI(api_key=settings.deepseek_api_key, base_url=settings.deepseek_base_url)
            title_resp = title_client.chat.completions.create(
                model=settings.deepseek_model,
                messages=[{"role": "system", "content": "从问题中提取1-2个核心知识点关键词，中文不超过10字。直接回答。"},
                           {"role": "user", "content": (text or ocr_text or "拍题")[:200]}],
                temperature=0.3, max_tokens=30,
            )
            kp_title = title_resp.choices[0].message.content.strip()[:30]
            update_session_title(db, sid_db, kp_title)
        except Exception:
            pass

        yield sse_event("agent_status", {"agent": "tutor_agent", "status": "completed"})
        yield sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")


# ── Feedback ──
@router.post("/feedback")
def submit_feedback(
    req: FeedbackRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    try:
        payload = jwt.decode(credentials.credentials, app_settings.secret_key, algorithms=[app_settings.algorithm])
        user_id = payload.get("sub")
        if not user_id: return {"code": 401, "data": None, "message": "Token无效"}
    except jwt.PyJWTError:
        return {"code": 401, "data": None, "message": "Token无效"}

    session_db = SessionLocal()
    try:
        behavior = LearningBehavior(
            user_id=int(user_id), behavior_type=BehaviorType.ask_question,
            feedback_type=req.feedback_type, feedback_content=req.feedback_content or "",
            context_data=req.context or "{}",
        )
        session_db.add(behavior)
        session_db.commit()
        return {"code": 200, "data": {"id": behavior.id}, "message": "反馈已记录"}
    except Exception as e:
        session_db.rollback()
        return {"code": 500, "data": None, "message": f"保存反馈失败: {str(e)}"}
    finally:
        session_db.close()


# ── History (legacy flat list, kept for compat) ──
@router.get("/history")
def get_history(
    limit: int = 20,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """只返回智能辅导对话（有 session_id），不包含画像构建对话"""
    user = get_current_user(db, credentials.credentials)
    history = db.query(Conversation).filter(
        Conversation.user_id == user.id,
        Conversation.session_id.isnot(None),  # 只要辅导对话
    ).order_by(Conversation.created_at.desc()).limit(limit).all()
    items = [{"id": h.id, "role": h.role.value, "agent_name": h.agent_name, "content": h.content, "created_at": str(h.created_at)} for h in reversed(history)]
    return {"code": 200, "data": {"items": items, "total": len(items)}, "message": "ok"}
