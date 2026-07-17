from sqlalchemy import Column, Integer, String, Text, JSON, DateTime, Enum, ForeignKey, Boolean
from sqlalchemy.sql import func
from app.database import Base
import enum

class MessageRole(str, enum.Enum):
    user = "user"
    agent = "agent"
    system = "system"

class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(100), default="新对话")
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    is_deleted = Column(Boolean, default=False)

class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    session_id = Column(Integer, ForeignKey("chat_sessions.id", ondelete="SET NULL"), nullable=True)
    role = Column(Enum(MessageRole), nullable=False)
    agent_name = Column(String(50))
    content = Column(Text)
    metadata_json = Column("metadata", JSON)
    created_at = Column(DateTime, server_default=func.now())
