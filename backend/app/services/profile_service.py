import json as _json
from sqlalchemy.orm import Session
from app.models.profile import StudentProfile
from app.models.conversation import Conversation, MessageRole
from app.agents.profile_agent import ProfileAgent

def get_or_create_profile(db: Session, user_id: int) -> StudentProfile:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if not profile:
        profile = StudentProfile(user_id=user_id, profile_version=1)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile

def update_profile(db: Session, user_id: int, profile_data: dict) -> StudentProfile:
    profile = get_or_create_profile(db, user_id)

    def _set_json(attr_name: str, value):
        if value and isinstance(value, (dict, list)):
            setattr(profile, attr_name, _json.dumps(value, ensure_ascii=False))
        elif value:
            setattr(profile, attr_name, value)

    if "knowledge_base" in profile_data and profile_data["knowledge_base"]:
        _set_json("knowledge_base", profile_data["knowledge_base"])
    if "cognitive_style" in profile_data and profile_data["cognitive_style"]:
        profile.cognitive_style = profile_data["cognitive_style"]
    if "weak_point_pref" in profile_data and profile_data["weak_point_pref"]:
        _set_json("weak_point_pref", profile_data["weak_point_pref"])
    if "learning_goal" in profile_data and profile_data["learning_goal"]:
        _set_json("learning_goal", profile_data["learning_goal"])
    if "learning_pace" in profile_data and profile_data["learning_pace"]:
        profile.learning_pace = profile_data["learning_pace"]
    if "major_background" in profile_data and profile_data["major_background"]:
        _set_json("major_background", profile_data["major_background"])
    profile.profile_version += 1
    db.commit()
    db.refresh(profile)
    return profile

def get_chat_history(db: Session, user_id: int, limit: int = 50):
    """只返回画像构建对话（session_id 为空的），排除智能辅导等带会话的消息"""
    return db.query(Conversation).filter(
        Conversation.user_id == user_id,
        Conversation.session_id.is_(None),
    ).order_by(Conversation.created_at.desc()).limit(limit).all()

def save_message(db: Session, user_id: int, role: str, content: str,
                 agent_name: str = None, metadata: dict = None, session_id: int = None):
    msg = Conversation(
        user_id=user_id,
        session_id=session_id,
        role=MessageRole(role),
        agent_name=agent_name,
        content=content,
        metadata_json=_json.dumps(metadata, ensure_ascii=False) if metadata else None,
    )
    db.add(msg)
    db.commit()
