"""打卡签到 API"""
from datetime import date, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.database import get_db
from app.models.checkin import CheckIn
from app.services.auth_service import get_current_user

security = HTTPBearer()

router = APIRouter(prefix="/api/checkin", tags=["checkin"])


@router.post("/today")
def checkin_today(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """用户今日打卡签到 — 幂等，同一天多次调用只记一次"""
    user = get_current_user(db, credentials.credentials)
    today = date.today()

    existing = (
        db.query(CheckIn)
        .filter(CheckIn.user_id == user.id, CheckIn.date == today)
        .first()
    )

    if existing:
        return {"code": 200, "data": {"checked_in": True, "date": str(today), "already": True}, "message": "今日已打卡"}

    checkin = CheckIn(user_id=user.id, date=today)
    db.add(checkin)
    db.commit()

    # 统计本月打卡天数
    month_start = today.replace(day=1)
    month_days = (
        db.query(func.count(CheckIn.id))
        .filter(CheckIn.user_id == user.id, CheckIn.date >= month_start)
        .scalar()
    )

    return {
        "code": 200,
        "data": {"checked_in": True, "date": str(today), "already": False, "month_days": month_days or 1},
        "message": "打卡成功",
    }


@router.get("/weekly")
def get_weekly(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    """获取最近 7 天打卡记录 + 本月统计"""
    user = get_current_user(db, credentials.credentials)
    today = date.today()

    # 最近 7 天
    week_days = [(today - timedelta(days=i)) for i in range(6, -1, -1)]

    checkins = set(
        row[0]
        for row in db.query(CheckIn.date)
        .filter(CheckIn.user_id == user.id, CheckIn.date.in_(week_days))
        .all()
    )

    day_labels = ["一", "二", "三", "四", "五", "六", "日"]
    days = []
    for d in week_days:
        days.append({
            "date": str(d),
            "label": day_labels[d.weekday()],
            "isCheckedIn": d in checkins,
            "isToday": d == today,
        })

    # 本月统计
    month_start = today.replace(day=1)
    month_total = (
        db.query(func.count(CheckIn.id))
        .filter(CheckIn.user_id == user.id, CheckIn.date >= month_start)
        .scalar()
    ) or 0

    return {
        "code": 200,
        "data": {
            "days": days,
            "month_total": month_total,
            "today_checked": today in checkins,
        },
        "message": "ok",
    }
