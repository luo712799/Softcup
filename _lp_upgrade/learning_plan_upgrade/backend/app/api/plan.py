"""未来学习规划 & 综合分析 API — 真实数据联动 + 智能笔记"""
import json as _json
from datetime import datetime
from pydantic import BaseModel
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.sql import func
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import get_db, Base
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.path_service import get_active_path
from app.services.resource_service import get_resources
from app.services.evaluation_service import get_learning_stats
from app.agents.plan_agent import PlanAgent, get_behaviors_by_week, get_activity_timeline
from app.models.behavior import LearningBehavior
from app.models.resource import Resource

router = APIRouter(prefix="/api/plan", tags=["学习规划"])
security = HTTPBearer()

# ── 缓存 ──
_explain_cache: dict[str, dict] = {}
_analyze_cache: dict[int, tuple[dict, datetime]] = {}
_plan_cache: dict[int, tuple[dict, float, datetime]] = {}


def _parse_json_field(value):
    if isinstance(value, str):
        try: return _json.loads(value)
        except: return value
    return value


# ═══════════════════════════════════════════════════════
# SmartNote 数据库模型
# ═══════════════════════════════════════════════════════
class SmartNote(Base):
    __tablename__ = "smart_notes"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    system_summary = Column(Text, default="")       # LLM 自动生成的摘要
    knowledge_points = Column(Text, default="[]")   # JSON: 核心知识点清单
    weak_points = Column(Text, default="[]")        # JSON: 薄弱项提示
    suggestions = Column(Text, default="[]")        # JSON: 学习建议
    user_notes = Column(Text, default="")           # 用户手写笔记（Markdown）
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "system_summary": self.system_summary or "",
            "knowledge_points": _json.loads(self.knowledge_points) if self.knowledge_points else [],
            "weak_points": _json.loads(self.weak_points) if self.weak_points else [],
            "suggestions": _json.loads(self.suggestions) if self.suggestions else [],
            "user_notes": self.user_notes or "",
            "created_at": str(self.created_at) if self.created_at else "",
            "updated_at": str(self.updated_at) if self.updated_at else "",
        }


# ═══════════════════════════════════════════════════════
# 分析
# ═══════════════════════════════════════════════════════
@router.post("/analyze")
async def analyze(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """深度学习综合分析 — 基于真实6维画像数据 + 历史行为时序"""
    user = get_current_user(db, credentials.credentials)

    # 旧版画像（LLM文案用）
    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "知识基础": str(profile.knowledge_base or "待构建")[:100],
        "学习风格": profile.cognitive_style or "待确定",
        "学习目标": profile.learning_goal or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
        "薄弱环节": profile.weak_point_pref or "待确定",
        "专业背景": profile.major_background or "待确定",
    }

    stats = get_learning_stats(db, user.id)

    # 闯关记录
    path = get_active_path(db, user.id)
    challenges = []
    completed_steps = 0
    total_steps = 0
    if path:
        pd = _parse_json_field(path.path_data)
        steps = pd.get("steps", []) if isinstance(pd, dict) else []
        total_steps = len(steps)
        for s in steps:
            if s.get("status") == "completed":
                completed_steps += 1
            if s.get("score") is not None:
                challenges.append({
                    "step": s.get("title", ""),
                    "score": s["score"],
                    "correct": s.get("correct", 0),
                    "total": s.get("total", 0),
                })

    # 测评历史
    quiz_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user.id,
        LearningBehavior.behavior_type == "complete_quiz",
    ).order_by(LearningBehavior.created_at.desc()).limit(20).all()
    quiz_history = [
        {"score": b.quiz_score, "time": str(b.created_at)}
        for b in quiz_behaviors if b.quiz_score is not None
    ]

    # ── 新版画像数据（真实数据源，不修改 portrait.py）──
    try:
        from app.api.portrait import compute_portrait
        portrait_data = compute_portrait(user.id, db)
    except Exception:
        portrait_data = None

    # ── 多源天级活动时间线（优先于周级数据）──
    behaviors_by_week = get_behaviors_by_week(db, user.id, weeks=6)
    activity_timeline = get_activity_timeline(db, user.id)

    # 30s 缓存
    now = datetime.now()
    if user.id in _analyze_cache:
        cached_result, cached_time = _analyze_cache[user.id]
        if (now - cached_time).seconds < 30:
            return {"code": 200, "data": cached_result, "message": "分析完成"}

    agent = PlanAgent()
    result = agent.analyze(
        profile=profile_dict,
        stats=stats,
        quiz_history=quiz_history,
        challenges=challenges,
        portrait_data=portrait_data,
        behaviors_by_week=behaviors_by_week,
        activity_timeline=activity_timeline,
        completed_steps=completed_steps,
        total_steps=total_steps,
    )

    result["meta"] = {
        "completed_steps": completed_steps,
        "total_steps": total_steps,
        "quiz_count": len(quiz_history),
        "challenge_count": len(challenges),
        "progress_pct": round(completed_steps / total_steps * 100) if total_steps > 0 else 0,
    }

    _analyze_cache[user.id] = (result, datetime.now())
    return {"code": 200, "data": result, "message": "分析完成"}


@router.post("/generate")
async def generate_plan(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """生成多阶段学习规划"""
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "知识基础": str(profile.knowledge_base or "待构建")[:100],
        "学习风格": profile.cognitive_style or "待确定",
        "学习目标": profile.learning_goal or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
        "薄弱环节": profile.weak_point_pref or "待确定",
        "专业背景": profile.major_background or "待确定",
    }
    path = get_active_path(db, user.id)
    path_progress = path.progress if path else 0
    res = get_resources(db, user.id, page_size=100)
    rc = res.get("total", 0) if isinstance(res, dict) else 0
    agent = PlanAgent()
    plan = agent.generate(profile_dict, path_progress, rc)
    return {"code": 200, "data": plan, "message": "规划生成成功"}


class HeatmapPlanRequest(BaseModel):
    knowledge_point: str
    mastery_level: int = 50


@router.post("/generate-from-heatmap")
def generate_from_heatmap(
    req: HeatmapPlanRequest,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """从热力图知识点生成专项突破计划"""
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "学习风格": profile.cognitive_style or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
    }
    agent = PlanAgent()
    plan = agent.generate_from_heatmap(req.knowledge_point, req.mastery_level, profile_dict)
    return {"code": 200, "data": plan, "message": "ok"}


@router.get("")
def get_plan(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """获取规划（快捷方式）"""
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    path = get_active_path(db, user.id)
    current_progress = path.progress if path else 0

    if user.id in _plan_cache:
        cached_plan, cached_progress, cached_time = _plan_cache[user.id]
        if cached_progress == current_progress and (datetime.now() - cached_time).seconds < 300:
            return {"code": 200, "data": cached_plan, "message": "ok"}

    profile_dict = {
        "知识基础": str(profile.knowledge_base or "待构建")[:100],
        "学习风格": profile.cognitive_style or "待确定",
        "学习目标": profile.learning_goal or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
    }
    agent = PlanAgent()
    plan = agent.generate(profile_dict, current_progress, 0)
    _plan_cache[user.id] = (plan, current_progress, datetime.now())
    return {"code": 200, "data": plan, "message": "ok"}


@router.post("/explain")
async def explain_topic(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """详细讲解知识点，标注重点难点"""
    user = get_current_user(db, credentials.credentials)
    profile = get_or_create_profile(db, user.id)
    try:
        body = await request.json()
    except Exception:
        return {"code": 400, "data": None, "message": "请求格式错误"}
    topic = body.get("topic", "").strip()
    if not topic:
        return {"code": 400, "data": None, "message": "知识点不能为空"}

    cache_key = topic.lower()
    if cache_key in _explain_cache:
        return {"code": 200, "data": _explain_cache[cache_key], "message": "ok"}

    profile_dict = {
        "学习风格": profile.cognitive_style or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
        "薄弱环节": profile.weak_point_pref or "待确定",
    }
    agent = PlanAgent()
    result = agent.explain_topic(topic, profile_dict)

    user_resources = db.query(Resource).filter(Resource.user_id == user.id).all()
    real_related = set()
    for r in user_resources:
        kps = r.knowledge_points
        if isinstance(kps, str):
            try: kps = _json.loads(kps)
            except: kps = []
        if isinstance(kps, list):
            for kp in kps:
                if isinstance(kp, str) and len(kp) >= 2:
                    real_related.add(kp[:15])
    llm_related = result.get('related', [])
    merged = list(real_related)[:6] + [r for r in llm_related if r not in real_related]
    result['related'] = merged[:8]

    return {"code": 200, "data": result, "message": "ok"}


# ═══════════════════════════════════════════════════════
# 智能笔记 API
# ═══════════════════════════════════════════════════════
@router.get("/notes")
def get_notes(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """获取用户的智能笔记"""
    user = get_current_user(db, credentials.credentials)
    note = db.query(SmartNote).filter(SmartNote.user_id == user.id).first()
    if not note:
        return {"code": 200, "data": None, "message": "暂无笔记，请先生成"}
    return {"code": 200, "data": note.to_dict(), "message": "ok"}


class SaveNotesRequest(BaseModel):
    user_notes: str = ""


@router.post("/notes")
async def save_notes(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """保存用户手写笔记"""
    user = get_current_user(db, credentials.credentials)
    body = await request.json()
    user_notes = body.get("user_notes", "") if body else ""

    note = db.query(SmartNote).filter(SmartNote.user_id == user.id).first()
    if note:
        note.user_notes = user_notes
        note.updated_at = datetime.now()
    else:
        note = SmartNote(user_id=user.id, user_notes=user_notes)
        db.add(note)
    db.commit()
    db.refresh(note)
    return {"code": 200, "data": note.to_dict(), "message": "笔记已保存"}


@router.post("/notes/summary")
async def generate_notes_summary(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """LLM 自动生成智能笔记摘要"""
    user = get_current_user(db, credentials.credentials)

    # 收集用户数据
    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "学习风格": profile.cognitive_style or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
        "薄弱环节": profile.weak_point_pref or "待确定",
    }
    stats = get_learning_stats(db, user.id)

    quiz_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user.id,
        LearningBehavior.behavior_type == "complete_quiz",
    ).order_by(LearningBehavior.created_at.desc()).limit(30).all()

    resources = db.query(Resource).filter(
        Resource.user_id == user.id
    ).order_by(Resource.created_at.desc()).limit(10).all()

    agent = PlanAgent()
    summary_data = agent.generate_notes_summary(
        profile=profile_dict,
        stats=stats,
        behaviors=quiz_behaviors,
        resources=resources,
    )

    # 保存到数据库
    note = db.query(SmartNote).filter(SmartNote.user_id == user.id).first()
    if not note:
        note = SmartNote(user_id=user.id)
        db.add(note)

    note.system_summary = summary_data.get("summary", "")
    note.knowledge_points = _json.dumps(summary_data.get("knowledge_points", []), ensure_ascii=False)
    note.weak_points = _json.dumps(summary_data.get("weak_points", []), ensure_ascii=False)
    note.suggestions = _json.dumps(summary_data.get("suggestions", []), ensure_ascii=False)
    note.updated_at = datetime.now()
    db.commit()
    db.refresh(note)

    return {"code": 200, "data": note.to_dict(), "message": "智能摘要已生成"}
