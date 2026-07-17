from sqlalchemy import Column, Integer, String, JSON, Float, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from app.database import Base
import enum

class PathStatus(str, enum.Enum):
    active = "active"
    completed = "completed"
    archived = "archived"

class LearningPath(Base):
    __tablename__ = "learning_paths"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    path_data = Column(JSON)
    dynamic_patches = Column(JSON, default=list)  # 动态插入的补丁步骤 [{insert_after, step_data, reason, created_at}]
    status = Column(Enum(PathStatus), default=PathStatus.active)
    progress = Column(Float, default=0)
    failed_steps = Column(JSON, default=list)  # 失败记录 [{step_index, score, wrong_keywords, attempted_at}]
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
