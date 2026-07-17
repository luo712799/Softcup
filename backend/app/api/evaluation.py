from datetime import datetime
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi.security import HTTPBearer
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.evaluation_service import (
    get_learning_stats,
    get_achievement_rate,
    get_mastery_rate,
    get_heatmap_data,
    get_radar_data,
)
from app.models.behavior import LearningBehavior, BehaviorType, DifficultyFeedback

router = APIRouter(prefix="/api/evaluation", tags=["评估"])
security = HTTPBearer()


@router.get("/report")
def get_report(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    stats = get_learning_stats(db, user.id)

    # AI学习建议
    suggestions = []
    if stats["average_quiz_score"] < 60:
        suggestions.append("建议回顾基础知识点，巩固薄弱环节")
    elif stats["average_quiz_score"] >= 80:
        suggestions.append("知识掌握良好，建议挑战进阶内容")
    if stats["total_study_time_seconds"] < 1800:
        suggestions.append("今日学习时间较少，建议至少学习30分钟")
    if stats["total_resources"] < 3:
        suggestions.append("建议生成更多学习资源，建立完整知识体系")
    if not suggestions:
        suggestions.append("学习状态良好，继续保持！")

    return {
        "code": 200,
        "data": {"stats": stats, "suggestions": suggestions},
        "message": "ok",
    }


@router.get("/achievement")
def get_achievement(token: str = Depends(security), db: Session = Depends(get_db)):
    """各维度达成率"""
    user = get_current_user(db, token.credentials)
    data = get_achievement_rate(db, user.id)
    return {"code": 200, "data": data, "message": "ok"}


@router.get("/mastery")
def get_mastery(token: str = Depends(security), db: Session = Depends(get_db)):
    """各维度掌握率"""
    user = get_current_user(db, token.credentials)
    data = get_mastery_rate(db, user.id)
    return {"code": 200, "data": data, "message": "ok"}


@router.get("/heatmap")
def get_heatmap(days: int = Query(90), token: str = Depends(security), db: Session = Depends(get_db)):
    """学习热力图数据"""
    user = get_current_user(db, token.credentials)
    data = get_heatmap_data(db, user.id, days)
    return {"code": 200, "data": data, "message": "ok"}


@router.get("/radar")
def get_radar(token: str = Depends(security), db: Session = Depends(get_db)):
    """六维雷达图评估数据"""
    user = get_current_user(db, token.credentials)
    data = get_radar_data(db, user.id)
    return {"code": 200, "data": data, "message": "ok"}


@router.get("/adjust-plan")
def adjust_plan(token: str = Depends(security), db: Session = Depends(get_db)):
    """AI 动态调整学习计划建议"""
    user = get_current_user(db, token.credentials)

    # 收集全维度评估数据
    mastery = get_mastery_rate(db, user.id)
    achievement = get_achievement_rate(db, user.id)
    radar = get_radar_data(db, user.id)

    suggestions = []
    stats = get_learning_stats(db, user.id)

    # 1. 学习时长
    study_minutes = stats.get("total_study_time_seconds", 0) / 60
    if study_minutes < 60:
        suggestions.append({"type":"study_time","severity":"high","title":"学习时长不足","description":f"今日累计学习{round(study_minutes)}分钟，建议每天至少1小时。","action":"extend_study"})

    # 2. 最弱维度预警（取最低的2个）
    dims = mastery.get("dimensions", {})
    sorted_dims = sorted(dims.items(), key=lambda x: x[1].get("score", 0))
    for key, dim in sorted_dims[:2]:
        score = dim.get("score", 0)
        if score < 70:
            suggestions.append({"type":"mastery_weak","dimension":key,"label":dim["label"],"severity":"high" if score<40 else "medium","title":f"重点提升{dim['label']}","description":f"当前{score}分，建议增加该维度专项练习。","action":"add_practice"})

    # 3. 最优维度鼓励（取最高的1个）
    if len(sorted_dims) >= 1:
        key, dim = sorted_dims[-1]
        score = dim.get("score", 0)
        if score >= 60:
            suggestions.append({"type":"mastery_best","dimension":key,"label":dim["label"],"severity":"low","title":f"{dim['label']}表现优秀","description":f"{score}分，继续保持并尝试跨维度综合应用。","action":"keep"})

    # 4. 下降趋势预警
    for key, t in radar.get("trends", {}).items():
        if t["direction"] == "down" and abs(t["diff"]) > 5:
            suggestions.append({"type":"trend_down","dimension":key,"label":t["label"],"severity":"medium","title":f"{t['label']}呈下降趋势","description":f"较上期降{abs(t['diff'])}分，建议回顾近期内容。","action":"review"})
            break  # 只取1条

    # 5. 综合建议
    quiz_count = stats.get("quiz_count", 0)
    if quiz_count < 5:
        suggestions.append({"type":"quiz_few","severity":"medium","title":"练习量偏少","description":f"仅{quiz_count}次练习，建议在学习路径中闯关或辅导提问。","action":"do_quiz"})

    return {
        "code": 200,
        "data": {
            "suggestions": suggestions,
            "summary": {
                "mastery_overall": mastery.get("overall", 0),
                "achievement_overall": achievement.get("overall", 0),
                "total_suggestions": len([s for s in suggestions if s["type"] != "all_good"]),
            },
        },
        "message": "ok",
    }


@router.get("/full-report")
def get_full_report(token: str = Depends(security), db: Session = Depends(get_db)):
    """完整评估报告：聚合所有指标"""
    user = get_current_user(db, token.credentials)
    return {
        "code": 200,
        "data": {
            "stats": get_learning_stats(db, user.id),
            "achievement": get_achievement_rate(db, user.id),
            "mastery": get_mastery_rate(db, user.id),
            "radar": get_radar_data(db, user.id),
            "heatmap": get_heatmap_data(db, user.id, days=90),
        },
        "message": "ok",
    }


@router.post("/track")
def track_behavior(
    behavior_type: str = Query(...),
    resource_id: int = Query(None),
    dimension: str = Query(None),
    duration_seconds: int = Query(0),
    quiz_score: float = Query(None),
    feedback: str = Query(None),
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, token.credentials)

    # 日时长上限 8 小时
    if behavior_type == "study_session":
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        today_total = db.query(func.sum(LearningBehavior.duration_seconds)).filter(
            LearningBehavior.user_id == user.id,
            LearningBehavior.behavior_type == "study_session",
            LearningBehavior.created_at >= today_start,
        ).scalar() or 0
        if today_total >= 28800:  # 8小时
            return {"code": 200, "data": {"capped": True, "today_total": today_total}, "message": "今日学习时长已达上限(8小时)"}
        # 限制本次上报不超过剩余额度
        remaining = 28800 - today_total
        duration_seconds = min(duration_seconds, remaining)

    behavior = LearningBehavior(
        user_id=user.id,
        behavior_type=BehaviorType(behavior_type),
        resource_id=resource_id,
        dimension=dimension,
        duration_seconds=duration_seconds,
        quiz_score=quiz_score,
        feedback=DifficultyFeedback(feedback) if feedback else None,
    )
    db.add(behavior)
    db.commit()
    db.refresh(behavior)
    return {"code": 200, "data": {"id": behavior.id}, "message": "行为记录成功"}
