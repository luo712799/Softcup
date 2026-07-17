import enum
from sqlalchemy import Column, Integer, String, Float, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from app.database import Base


class BehaviorType(str, enum.Enum):
    view_resource = "view_resource"
    complete_quiz = "complete_quiz"
    ask_question = "ask_question"
    view_video = "view_video"
    complete_code = "complete_code"
    study_session = "study_session"


class DifficultyFeedback(str, enum.Enum):
    too_easy = "too_easy"
    appropriate = "appropriate"
    too_hard = "too_hard"


# 画像六维度标识
DIMENSION_KEYS = ["knowledge", "cognitive", "pace", "goal", "error", "background"]


class LearningBehavior(Base):
    __tablename__ = "learning_behaviors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    behavior_type = Column(Enum(BehaviorType), nullable=False)
    resource_id = Column(Integer, ForeignKey("resources.id", ondelete="SET NULL"))
    dimension = Column(String(30))          # 关联画像维度: knowledge/cognitive/pace/goal/error/background
    duration_seconds = Column(Integer, default=0)
    quiz_score = Column(Float)
    feedback = Column(Enum(DifficultyFeedback))
    # 纠错反馈字段
    feedback_type = Column(String(20))      # 'positive' | 'correction'
    feedback_content = Column(String(1000))  # 用户纠错文字
    context_data = Column(String(2000))      # JSON: 上下文题目标识
    created_at = Column(DateTime, server_default=func.now())
