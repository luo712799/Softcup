"""
教师看板 API — 纯数据库聚合统计，不调用 LLM，不改动任何 Agent 与学生端逻辑。
"""
import json
from collections import Counter
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import get_db
from app.models.user import User, UserRole
from app.models.profile import StudentProfile
from app.models.learning_path import LearningPath
from app.models.resource import Resource
from app.models.conversation import Conversation
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/teacher", tags=["教师看板"])
security = HTTPBearer()

RES_TYPE_LABELS = {
    "doc": "课程文档", "quiz": "练习题", "mindmap": "思维导图",
    "code": "代码案例", "video": "视频推荐",
}

# ── student_profiles 文本字段 → 数值的安全回退映射 ──
COGNITIVE_STYLE_SCORES = {
    "视觉型": 65, "听觉型": 55, "动手型": 70, "理论型": 60, "": 50,
}
PACE_SCORES = {
    "快速": 75, "适中": 60, "细致": 50, "": 50,
}


def _extract_score(value, default=50) -> int:
    """
    安全回退逻辑：
    - dict → 递归提取 'score' 字段或取长度估算
    - list → 按元素数量估算（每个元素+10分，上限95）
    - str  → 查映射表，无匹配则默认值
    - None/empty → 默认值
    """
    if value is None:
        return default
    if isinstance(value, dict):
        if "score" in value:
            s = value["score"]
            return max(10, min(100, int(s))) if isinstance(s, (int, float)) else default
        if "已掌握" in value or "薄弱" in value:
            mastered = len(value.get("已掌握", []))
            weak = len(value.get("薄弱", []))
            return max(15, min(95, 25 + mastered * 10 + weak * 5))
        return max(15, min(95, len(value) * 10 + 20))
    if isinstance(value, list):
        return max(15, min(95, len(value) * 10 + 20))
    if isinstance(value, str):
        return default if len(value) < 2 else default  # 纯文本若无法映射则回退
    return default


def _require_teacher(user: User):
    if user.role != UserRole.teacher:
        raise HTTPException(status_code=403, detail="仅教师账号可访问此接口")


@router.get("/summary")
def teacher_summary(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """教师看板：聚合名下所有学生的学习数据（纯数据库查询，不调用LLM）"""
    teacher = get_current_user(db, credentials.credentials)
    _require_teacher(teacher)

    students = db.query(User).filter(User.teacher_id == teacher.id).all()
    student_ids = [s.id for s in students]
    student_count = len(student_ids)

    if student_count == 0:
        return {
            "code": 200,
            "data": {
                "student_count": 0,
                "avg_progress": 0,
                "avg_portrait": {},
                "resource_stats": [],
                "hot_questions": [],
                "stuck_steps": [],
            },
            "message": "ok",
        }

    # ── 1. 平均学习进度 ──
    avg_progress = db.query(func.avg(LearningPath.progress)).filter(
        LearningPath.user_id.in_(student_ids)
    ).scalar() or 0
    avg_progress = round(float(avg_progress), 1)

    # ── 2. 平均画像 ──
    # 优先使用 compute_portrait（真实计算），失败时回退到 student_profiles 安全估算
    from app.api.portrait import compute_portrait

    dim_keys = ["knowledge", "cognitive", "error", "engagement", "focus", "goal"]
    portrait_sums = {k: 0 for k in dim_keys}
    portrait_count = 0

    for sid in student_ids:
        try:
            p = compute_portrait(sid, db)
            dims = p.get("dimensions", {})
            for k in dim_keys:
                portrait_sums[k] += dims.get(k, {}).get("score", 25)
            portrait_count += 1
        except Exception:
            # 回退：直接从 student_profiles 估算
            sp = db.query(StudentProfile).filter(
                StudentProfile.user_id == sid
            ).first()
            if sp:
                portrait_sums["knowledge"] += _extract_score(sp.knowledge_base, 25)
                portrait_sums["cognitive"] += COGNITIVE_STYLE_SCORES.get(
                    sp.cognitive_style or "", 50
                )
                portrait_sums["error"] += _extract_score(sp.weak_point_pref, 30)
                portrait_sums["engagement"] += PACE_SCORES.get(
                    sp.learning_pace or "", 50
                )
                portrait_sums["goal"] += 60 if sp.learning_goal else 25
                portrait_sums["focus"] += 50  # focus 无直接映射
                portrait_count += 1

    avg_portrait = {}
    if portrait_count > 0:
        for k in dim_keys:
            avg_portrait[k] = round(portrait_sums[k] / portrait_count, 1)

    # ── 3. 资源统计（按类型汇总）──
    resource_rows = db.query(
        Resource.resource_type, func.count(Resource.id)
    ).filter(
        Resource.user_id.in_(student_ids)
    ).group_by(Resource.resource_type).all()
    resource_stats = [
        {"type": RES_TYPE_LABELS.get(rtype, rtype), "count": cnt}
        for rtype, cnt in resource_rows
    ]

    # ── 4. 高频提问（从 conversations，截取前30字作为问题摘要）──
    conv_rows = db.query(Conversation.content).filter(
        Conversation.user_id.in_(student_ids),
        Conversation.role == "user",
    ).all()
    question_counter = Counter()
    for (content,) in conv_rows:
        if content and len(content.strip()) > 2:
            q = content.strip()[:30]
            question_counter[q] += 1
    hot_questions = [
        {"question": q, "count": c}
        for q, c in question_counter.most_common(8)
    ]

    # ── 5. 关卡卡点（从 failed_steps 聚合，按 wrong_keywords + step title）──
    failed_rows = db.query(LearningPath.failed_steps, LearningPath.path_data).filter(
        LearningPath.user_id.in_(student_ids)
    ).all()

    stuck_counter = Counter()
    for failed_steps_raw, path_data_raw in failed_rows:
        # 从 failed_steps 提取 wrong_keywords
        try:
            fs = json.loads(failed_steps_raw) if isinstance(failed_steps_raw, str) else (failed_steps_raw or [])
        except (json.JSONDecodeError, TypeError):
            fs = []
        for f in (fs or []):
            for kw in f.get("wrong_keywords", []):
                if kw and len(kw) > 1:
                    stuck_counter[kw] += 1

        # 补充：从 path_data 提取 score<70 的 step 标题
        try:
            pd = json.loads(path_data_raw) if isinstance(path_data_raw, str) else (path_data_raw or {})
        except (json.JSONDecodeError, TypeError):
            pd = {}
        steps = pd.get("steps", []) if isinstance(pd, dict) else []
        for st in steps:
            score = st.get("score")
            if score is not None and score < 70:
                title = st.get("title", "")
                if title:
                    stuck_counter[title] += 1

    stuck_steps = [[kw, cnt] for kw, cnt in stuck_counter.most_common(6)]

    return {
        "code": 200,
        "data": {
            "student_count": student_count,
            "avg_progress": avg_progress,
            "avg_portrait": avg_portrait,
            "resource_stats": resource_stats,
            "hot_questions": hot_questions,
            "stuck_steps": stuck_steps,
        },
        "message": "ok",
    }


@router.post("/bind")
def bind_teacher(
    teacher_username: str,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """学生绑定教师"""
    student = get_current_user(db, credentials.credentials)
    if student.role != UserRole.student:
        raise HTTPException(status_code=403, detail="仅学生账号可绑定教师")

    teacher = db.query(User).filter(
        User.username == teacher_username,
        User.role == UserRole.teacher,
    ).first()
    if not teacher:
        raise HTTPException(status_code=404, detail="未找到该教师")

    student.teacher_id = teacher.id
    db.commit()
    return {
        "code": 200,
        "data": {"teacher_id": teacher.id, "teacher_username": teacher.username},
        "message": f"已绑定教师 {teacher.username}",
    }
