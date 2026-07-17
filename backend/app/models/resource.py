from sqlalchemy import Column, Integer, String, Text, JSON, Float, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from app.database import Base
import enum

class ResourceType(str, enum.Enum):
    doc = "doc"
    mindmap = "mindmap"
    quiz = "quiz"
    video = "video"
    code = "code"
    reading = "reading"
    knowledge_graph = "knowledge_graph"

class Difficulty(str, enum.Enum):
    beginner = "beginner"
    intermediate = "intermediate"
    advanced = "advanced"

class Resource(Base):
    __tablename__ = "resources"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    resource_type = Column(Enum(ResourceType), nullable=False)
    title = Column(String(200), nullable=False)
    content = Column(Text)
    file_url = Column(String(500))
    knowledge_points = Column(JSON)
    difficulty = Column(Enum(Difficulty), default=Difficulty.intermediate)
    generated_by = Column(String(50))
    group_id = Column(String(50))
    quality_score = Column(Float, default=0)
    created_at = Column(DateTime, server_default=func.now())
