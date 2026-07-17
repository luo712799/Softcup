from datetime import datetime, timedelta
from collections import defaultdict
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.behavior import LearningBehavior, DIMENSION_KEYS
from app.models.resource import Resource
from app.models.learning_path import LearningPath


# ---- 维度中文名 ----
DIM_LABELS = {
    "knowledge": "知识基础",
    "cognitive": "认知风格",
    "pace": "学习节奏",
    "goal": "学习目标",
    "error": "易错偏好",
    "background": "专业背景",
}


def get_learning_stats(db: Session, user_id: int) -> dict:
    """基础学习统计（原有）"""
    total_time = db.query(func.sum(LearningBehavior.duration_seconds)).filter(
        LearningBehavior.user_id == user_id
    ).scalar() or 0

    quiz_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.behavior_type == "complete_quiz"
    ).all()
    quiz_scores = [b.quiz_score for b in quiz_behaviors if b.quiz_score is not None]
    avg_score = round(sum(quiz_scores) / len(quiz_scores), 1) if quiz_scores else 0

    resource_count = db.query(func.count(func.distinct(Resource.group_id))).filter(
        Resource.user_id == user_id, Resource.group_id.isnot(None)
    ).scalar() or 0
    # 加上没有 group_id 的单独资源
    standalone = db.query(Resource).filter(
        Resource.user_id == user_id, Resource.group_id.is_(None)
    ).count()
    resource_count = resource_count + standalone
    behavior_count = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id
    ).count()

    return {
        "total_study_time_seconds": total_time,
        "quiz_count": len(quiz_scores),
        "average_quiz_score": avg_score,
        "total_resources": resource_count,
        "total_behaviors": behavior_count,
    }


# ========== 新增 ==========


def get_achievement_rate(db: Session, user_id: int) -> dict:
    """各维度达成率：同步六维掌握率雷达图数据，总达成率=六维均值"""
    mastery = get_mastery_rate(db, user_id)
    dims = mastery.get("dimensions", {})

    scores = []
    per_dim = {}
    for key in DIMENSION_KEYS:
        d = dims.get(key, {"score": 0, "count": 0})
        score = d.get("score", 0)
        per_dim[key] = {
            "label": DIM_LABELS.get(key, key),
            "rate": round(score, 1),
            "score": round(score, 1),
        }
        scores.append(score)

    overall = round(sum(scores) / len(scores), 1) if scores else 0

    return {
        "overall": overall,
        "dimensions": per_dim,
    }


def get_mastery_rate(db: Session, user_id: int) -> dict:
    """各维度掌握率：从练习成绩 + 画像数据综合计算"""
    import json as _json

    all_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.behavior_type == "complete_quiz",
        LearningBehavior.quiz_score.isnot(None),
    ).all()

    # 从画像获取维度基础分
    from app.services.profile_service import get_or_create_profile
    profile = get_or_create_profile(db, user_id)

    portrait_scores = {
        "knowledge": 25, "cognitive": 25, "pace": 25,
        "goal": 25, "error": 25, "background": 25,
    }
    try:
        kb = profile.knowledge_base
        if isinstance(kb, str): kb = _json.loads(kb)
        if isinstance(kb, dict) and kb:
            mastered = len(kb.get("已掌握", []))
            weak = len(kb.get("薄弱", []))
            portrait_scores["knowledge"] = min(95, 25 + mastered * 10 + weak * 5)
            portrait_scores["error"] = min(95, 25 + weak * 8)
        if profile.cognitive_style:
            portrait_scores["cognitive"] = 60
        if profile.learning_pace:
            portrait_scores["pace"] = 60
        if profile.learning_goal:
            portrait_scores["goal"] = 60
        if profile.major_background:
            portrait_scores["background"] = 60
    except:
        pass

    # 如果有练习记录，用真实成绩；否则用画像估算
    dim_scores = defaultdict(list)
    has_dim_data = False
    for b in all_behaviors:
        dim = b.dimension
        if dim and b.quiz_score is not None:
            dim_scores[dim].append(b.quiz_score)
            has_dim_data = True

    per_dim = {}
    overall_scores = []
    for key in DIMENSION_KEYS:
        scores = dim_scores.get(key, [])
        if scores:
            avg = round(sum(scores) / len(scores), 1)
        else:
            # 无真实数据时用画像分 + 练习总数微调
            quiz_count = len(all_behaviors)
            avg = min(95, portrait_scores.get(key, 25) + min(quiz_count * 2, 20))
        per_dim[key] = {
            "label": DIM_LABELS.get(key, key),
            "score": avg,
            "count": len(scores),
        }
        overall_scores.extend(scores)

    overall = round(sum(overall_scores) / len(overall_scores), 1) if overall_scores else \
              round(sum(d["score"] for d in per_dim.values()) / len(per_dim), 1)

    return {
        "overall": overall,
        "total_quizzes": len(overall_scores) or len(all_behaviors),
        "dimensions": per_dim,
    }


def get_heatmap_data(db: Session, user_id: int, days: int = 90) -> list:
    """日历热力图：按天聚合学习时长和行为次数"""
    cutoff = datetime.utcnow() - timedelta(days=days)

    rows = db.query(
        func.date(LearningBehavior.created_at).label("date"),
        func.sum(LearningBehavior.duration_seconds).label("total_seconds"),
        func.count(LearningBehavior.id).label("count"),
    ).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.created_at >= cutoff,
    ).group_by(
        func.date(LearningBehavior.created_at)
    ).all()

    result = []
    for row in rows:
        result.append({
            "date": str(row.date),
            "minutes": round((row.total_seconds or 0) / 60, 1),
            "count": row.count,
        })

    return result


def get_radar_data(db: Session, user_id: int) -> dict:
    """六维雷达图数据：当前掌握率 + 趋势"""
    mastery = get_mastery_rate(db, user_id)

    current = {}
    for key in DIMENSION_KEYS:
        current[key] = mastery["dimensions"].get(key, {}).get("score", 0)

    # 历史对比：取最近30天之前的数据计算基值
    cutoff = datetime.utcnow() - timedelta(days=30)
    old_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.behavior_type == "complete_quiz",
        LearningBehavior.quiz_score.isnot(None),
        LearningBehavior.created_at < cutoff,
    ).all()

    old_scores = defaultdict(list)
    for b in old_behaviors:
        dim = b.dimension or "knowledge"
        if b.quiz_score is not None:
            old_scores[dim].append(b.quiz_score)

    previous = {}
    trends = {}
    for key in DIMENSION_KEYS:
        scores = old_scores.get(key, [])
        prev = round(sum(scores) / len(scores), 1) if scores else 0
        previous[key] = prev
        cur = current.get(key, 0)
        diff = round(cur - prev, 1)
        trends[key] = {
            "label": DIM_LABELS.get(key, key),
            "current": cur,
            "previous": prev,
            "diff": diff,
            "direction": "up" if diff > 0 else ("down" if diff < 0 else "stable"),
        }

    return {
        "dimensions": [{"key": k, "label": DIM_LABELS[k], "score": current[k]} for k in DIMENSION_KEYS],
        "current": current,
        "previous": previous,
        "trends": trends,
    }
