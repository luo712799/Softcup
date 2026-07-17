import json as _json
from sqlalchemy.orm import Session
from app.models.resource import Resource, ResourceType, Difficulty

def save_resource(db: Session, user_id: int, resource_type: str, title: str,
                  content: str, knowledge_points: list, difficulty: str,
                  generated_by: str, file_url: str = None, group_id: str = None) -> Resource:
    resource = Resource(
        user_id=user_id,
        resource_type=ResourceType(resource_type),
        title=title,
        content=content,
        knowledge_points=_json.dumps(knowledge_points, ensure_ascii=False),
        difficulty=Difficulty(difficulty),
        generated_by=generated_by,
        file_url=file_url,
        group_id=group_id,
    )
    db.add(resource)
    db.commit()
    db.refresh(resource)
    return resource

def get_resources(db: Session, user_id: int, resource_type: str = None,
                  difficulty: str = None, page: int = 1, page_size: int = 20):
    q = db.query(Resource).filter(Resource.user_id == user_id)
    if resource_type:
        q = q.filter(Resource.resource_type == ResourceType(resource_type))
    if difficulty:
        q = q.filter(Resource.difficulty == Difficulty(difficulty))
    total = q.count()
    items = q.order_by(Resource.created_at.desc()).offset((page-1)*page_size).limit(page_size).all()
    return {"total": total, "items": items, "page": page, "page_size": page_size}

def get_resource_by_id(db: Session, user_id: int, resource_id: int) -> Resource | None:
    return db.query(Resource).filter(
        Resource.id == resource_id, Resource.user_id == user_id
    ).first()
