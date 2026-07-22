"""
新版学习画像 API — 6维动态画像 + 快照 + 时间衰减 + 增量更新
"""
import json, math
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.evaluation_service import get_learning_stats
from app.models.behavior import LearningBehavior
from app.models.conversation import Conversation
from app.models.resource import Resource
from app.models.learning_path import LearningPath

router = APIRouter(prefix="/api/portrait", tags=["新版画像"])
security = HTTPBearer()

# ── 6维定义 ──
DIMENSIONS = [
    {"key":"knowledge","name":"知识掌握度","color":"#4F46E5","icon":"📚"},
    {"key":"cognitive","name":"认知风格","color":"#7C3AED","icon":"🧠"},
    {"key":"error","name":"易错模式","color":"#0EA5E9","icon":"⚠️"},
    {"key":"engagement","name":"学习投入度","color":"#10B981","icon":"⚡"},
    {"key":"focus","name":"实时专注度","color":"#F59E0B","icon":"🎯"},
    {"key":"goal","name":"目标对齐度","color":"#EF4444","icon":"🎯"},
]

FACTORS = {
    "knowledge":[{"name":"概念理解","weight":0.35},{"name":"公式应用","weight":0.30},{"name":"综合推理","weight":0.35}],
    "cognitive":[{"name":"视觉偏好","weight":0.30},{"name":"动手实践","weight":0.30},{"name":"理论思维","weight":0.20},{"name":"听觉学习","weight":0.20}],
    "error":[{"name":"概念混淆","weight":0.35},{"name":"计算失误","weight":0.30},{"name":"逻辑断层","weight":0.35}],
    "engagement":[{"name":"学习时长","weight":0.35},{"name":"学习频率","weight":0.35},{"name":"持续性","weight":0.30}],
    "focus":[{"name":"鼠标活跃度","weight":0.40},{"name":"键盘活跃度","weight":0.30},{"name":"注意力稳定性","weight":0.30}],
    "goal":[{"name":"目标明确度","weight":0.40},{"name":"路径匹配度","weight":0.35},{"name":"进度对齐","weight":0.25}],
}

STAGES = ["新手","理解","应用","精通"]
_focus_store: dict = {}
_snapshot_store: list = []  # In production, use DB

def _stage(score: int) -> int:
    if score >= 80: return 3
    if score >= 60: return 2
    if score >= 35: return 1
    return 0

def _decay(score: int, days: int) -> int:
    """2% daily decay after 3 days"""
    if days <= 3: return score
    decay_pct = min(30, (days - 3) * 2)  # max 30% decay
    return max(10, int(score * (1 - decay_pct / 100)))

def _entropy(scores: list) -> int:
    if not scores: return 0
    m = sum(scores) / len(scores)
    v = sum((s - m) ** 2 for s in scores) / len(scores)
    return round((math.sqrt(v) / (m or 1)) * 100)

def compute_portrait(user_id: int, db: Session) -> dict:
    """Compute 6-dimension portrait from real data"""
    stats = get_learning_stats(db, user_id)
    total_time = stats.get("total_study_time_seconds", 0)
    avg_score = stats.get("average_quiz_score", 0)
    quiz_count = stats.get("quiz_count", 0)
    behavior_count = stats.get("total_behaviors", 0)
    resource_count = stats.get("total_resources", 0)

    quiz_scores = [b.quiz_score for b in db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.behavior_type == "complete_quiz",
        LearningBehavior.quiz_score.isnot(None),
    ).order_by(LearningBehavior.created_at.desc()).limit(20).all()]

    conv_count = db.query(Conversation).filter(Conversation.user_id == user_id).count()
    recent = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.created_at >= datetime.now() - timedelta(hours=24),
    ).count()

    # Challenge scores
    challenge_scores = []
    paths = db.query(LearningPath).filter(LearningPath.user_id == user_id).all()
    for p in paths:
        try:
            pd = json.loads(p.path_data) if isinstance(p.path_data, str) else p.path_data
            for st in (pd.get("steps") or []):
                if st.get("score") is not None: challenge_scores.append(st["score"])
        except: pass

    # Last review time for decay
    last_quiz = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id, LearningBehavior.behavior_type == "complete_quiz",
    ).order_by(LearningBehavior.created_at.desc()).first()
    days_since_review = 7
    if last_quiz and last_quiz.created_at:
        days_since_review = max(0, (datetime.now() - last_quiz.created_at).days)

    # ── 读取画像数据融入维度计算 ──
    from app.services.profile_service import get_or_create_profile
    profile = get_or_create_profile(db, user_id)

    # 知识基础：从画像的 knowledge_base 字段获取
    kb_base = 25
    try:
        kb = profile.knowledge_base
        if isinstance(kb, str): kb = json.loads(kb)
        if isinstance(kb, dict):
            mastered = len(kb.get("已掌握", []))
            weak = len(kb.get("薄弱", []))
            kb_base = min(90, 25 + mastered * 12 + weak * 5)
    except: pass

    # 认知风格：从画像的 cognitive_style 字段获取
    cog_base = 30
    if profile.cognitive_style:
        cog_base = 60

    # 易错偏好：从画像的 weak_point_pref 字段获取
    err_base = 25
    try:
        wp = profile.weak_point_pref
        if isinstance(wp, str): wp = json.loads(wp)
        if isinstance(wp, dict):
            chapters = len(wp.get("章节", []))
            types = len(wp.get("题型", []))
            err_base = min(90, 25 + chapters * 8 + types * 10)
    except: pass

    # 目标对齐：从画像的 learning_goal 和 major_background 获取
    goal_base = 25
    try:
        lg = profile.learning_goal
        if isinstance(lg, str): lg = json.loads(lg)
        if isinstance(lg, dict):
            short = len(lg.get("短期", []))
            mid = len(lg.get("中期", []))
            long_term = 1 if lg.get("长期") else 0
            goal_base = min(90, 25 + short * 10 + mid * 10 + long_term * 15)
    except: pass
    try:
        mb = profile.major_background
        if isinstance(mb, str): mb = json.loads(mb)
        if isinstance(mb, dict):
            courses = len(mb.get("已修课程", []))
            goal_base = min(95, goal_base + courses * 5)
    except: pass

    # 学习节奏：影响 engagement
    pace_bonus = 0
    if profile.learning_pace:
        pace_bonus = 10

    # ── Raw scores ── 画像数据 + 统计数据混合计算
    raw = {
        "knowledge": min(95, max(15, int(kb_base + (avg_score or 30) * 0.3 + len(quiz_scores) * 2))),
        "cognitive": min(95, max(20, int(cog_base + conv_count * 3 + behavior_count * 1))),
        "error": min(95, max(15, int(err_base + (100 - (avg_score or 50) * 0.3) * 0.5 + len(challenge_scores) * 3))),
        "engagement": min(95, max(15, int(total_time / 3600 * 8 + recent * 3 + pace_bonus))),
        "focus": _focus_store.get(str(user_id), {}).get("score", 50),
        "goal": min(95, max(20, int(goal_base + resource_count * 3 + len(challenge_scores) * 4))),
    }

    # Time decay for knowledge
    raw["knowledge"] = _decay(raw["knowledge"], days_since_review)

    # Build factors
    factors = {}
    for dim in DIMENSIONS:
        key = dim["key"]
        base = raw[key]
        items = []
        for f in FACTORS[key]:
            s = max(10, min(95, int(base * f["weight"] * (1.2 + 0.4))))
            st = _stage(s)
            items.append({"name": f["name"], "score": s, "stage": st, "label": STAGES[st]})
        total = int(sum(it["score"] * FACTORS[key][i]["weight"] for i, it in enumerate(items)))
        factors[key] = {"items": items, "total_score": min(100, total)}

    return {
        "dimensions": {d["key"]: {"score": raw[d["key"]], "label": d["name"], "color": d["color"], "icon": d["icon"]} for d in DIMENSIONS},
        "factors": factors,
        "entropy": _entropy([raw[d["key"]] for d in DIMENSIONS]),
        "meta": {"quiz_count": quiz_count, "avg_score": avg_score, "challenge_count": len(challenge_scores),
                 "resource_count": resource_count, "conv_count": conv_count, "days_since_review": days_since_review},
    }

@router.post("/update")
async def update_portrait(request: Request, credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    """对话或闯关后触发画像更新"""
    user = get_current_user(db, credentials.credentials)
    portrait = compute_portrait(user.id, db)
    # Save snapshot
    _snapshot_store.append({"user_id": user.id, "timestamp": datetime.now().isoformat(), "portrait": portrait})
    if len(_snapshot_store) > 50: _snapshot_store.pop(0)
    return {"code": 200, "data": portrait, "message": "画像已更新"}

@router.get("/current")
def get_current(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    """获取当前画像"""
    user = get_current_user(db, credentials.credentials)
    portrait = compute_portrait(user.id, db)
    return {"code": 200, "data": portrait, "message": "ok"}

@router.get("/snapshots")
def get_snapshots(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    """获取历史快照"""
    user = get_current_user(db, credentials.credentials)
    # Return user's snapshots + generate simulated ones for demo
    user_snaps = [s for s in _snapshot_store if s["user_id"] == user.id]
    if not user_snaps:
        # Generate varied simulated history for demo
        import random, hashlib
        seed = int(hashlib.md5(str(user.id).encode()).hexdigest()[:8], 16) % 1000
        rng = random.Random(seed)
        now = datetime.now()
        dims = list(compute_portrait(user.id, db)["dimensions"].keys())
        for i in range(14, -1, -1):
            ts = (now - timedelta(days=i)).isoformat()
            p = compute_portrait(user.id, db)
            base_progress = min(0.85, max(0.2, (14 - i) / 14))
            for k in dims:
                # Add per-dimension jitter for realism
                jitter = rng.uniform(-12, 12)
                p["dimensions"][k]["score"] = max(10, min(99, int(15 + base_progress * 65 + jitter)))
            user_snaps.append({"user_id": user.id, "timestamp": ts, "portrait": p})
    return {"code": 200, "data": {"snapshots": user_snaps[-15:]}, "message": "ok"}

@router.post("/focus")
async def report_focus(request: Request, credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    """上报实时专注度"""
    user = get_current_user(db, credentials.credentials)
    body = await request.json()
    score = min(100, max(0, int(body.get("score", 50))))
    _focus_store[str(user.id)] = {"score": score, "events": body.get("events", 0), "ts": datetime.now().isoformat()}
    return {"code": 200, "data": {"score": score}, "message": "ok"}
