"""未来学习规划 & 综合分析 API"""
import json as _json
from datetime import datetime
from pydantic import BaseModel
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.path_service import get_active_path
from app.services.resource_service import get_resources
from app.services.evaluation_service import get_learning_stats
from app.agents.plan_agent import PlanAgent
from app.models.behavior import LearningBehavior

router = APIRouter(prefix="/api/plan", tags=["学习规划"])
security = HTTPBearer()


def _parse_json_field(value):
    if isinstance(value, str):
        try: return _json.loads(value)
        except: return value
    return value


@router.post("/analyze")
async def analyze(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """深度学习综合分析 — 生成雷达图、线性进度、薄弱点分析、个性化建议"""
    user = get_current_user(db, credentials.credentials)

    # 画像
    profile = get_or_create_profile(db, user.id)
    profile_dict = {
        "知识基础": str(profile.knowledge_base or "待构建")[:100],
        "学习风格": profile.cognitive_style or "待确定",
        "学习目标": profile.learning_goal or "待确定",
        "学习节奏": profile.learning_pace or "待确定",
        "薄弱环节": profile.weak_point_pref or "待确定",
        "专业背景": profile.major_background or "待确定",
    }

    # 统计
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
                challenges.append({"step": s.get("title",""), "score": s["score"], "correct": s.get("correct",0), "total": s.get("total",0)})

    # 测评历史
    quiz_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user.id,
        LearningBehavior.behavior_type == "complete_quiz",
    ).order_by(LearningBehavior.created_at.desc()).limit(20).all()
    quiz_history = [{"score": b.quiz_score, "time": str(b.created_at)} for b in quiz_behaviors if b.quiz_score is not None]

    # 30s 缓存避免重复分析
    now = datetime.now()
    if user.id in _analyze_cache:
        cached_result, cached_time = _analyze_cache[user.id]
        if (now - cached_time).seconds < 30:
            return {"code": 200, "data": cached_result, "message": "分析完成"}

    agent = PlanAgent()
    result = agent.analyze(profile_dict, stats, quiz_history, challenges, completed_steps, total_steps)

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

    # 5分钟缓存：进度没变就复用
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


# 知识点讲解缓存（内存，跨用户共享）
_explain_cache: dict[str, dict] = {}
# 分析结果缓存（按用户，30s TTL）
_analyze_cache: dict[int, tuple[dict, datetime]] = {}
# 规划缓存（按用户，按进度值缓存）
_plan_cache: dict[int, tuple[dict, float, datetime]] = {}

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
    except:
        return {"code": 400, "data": None, "message": "请求格式错误"}
    topic = body.get("topic", "").strip()
    if not topic:
        return {"code": 400, "data": None, "message": "知识点不能为空"}

    # 缓存命中直接返回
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

    # 注入真实关联知识点：从用户学习资源的 knowledge_points 提取
    from app.models.resource import Resource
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
    # 合并：真实资源知识点放前面
    llm_related = result.get('related', [])
    merged = list(real_related)[:6] + [r for r in llm_related if r not in real_related]
    result['related'] = merged[:8]

    # 不缓存（关联知识点因人而异）
    return {"code": 200, "data": result, "message": "ok"}
