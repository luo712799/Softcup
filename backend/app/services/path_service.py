import json as _json
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.learning_path import LearningPath, PathStatus


def _parse_path_json(value):
    """解析路径 JSON，处理 SQLite 双重编码"""
    if isinstance(value, str):
        try:
            result = _json.loads(value)
            if isinstance(result, str):
                return _json.loads(result)
            return result
        except (_json.JSONDecodeError, TypeError):
            return value
    return value


def get_active_path(db: Session, user_id: int) -> LearningPath | None:
    return db.query(LearningPath).filter(
        LearningPath.user_id == user_id, LearningPath.status == PathStatus.active
    ).order_by(LearningPath.created_at.desc()).first()


def save_path(db: Session, user_id: int, path_data: dict, dynamic_patches: list = None, failed_steps: list = None) -> LearningPath:
    # 归档旧路径
    old = db.query(LearningPath).filter(
        LearningPath.user_id == user_id, LearningPath.status == PathStatus.active
    ).all()
    for o in old:
        o.status = PathStatus.archived

    # ── 清理旧资源：保留与新路径步骤匹配的资源，删除不匹配的 ──
    from app.models.resource import Resource
    new_steps = path_data.get("steps", [])
    # 收集新路径所有关键词 + 标题词
    all_keywords = set()
    for step in new_steps:
        for kw in step.get("keywords", []):
            if kw and len(kw) >= 2:
                all_keywords.add(kw.lower())
        # 标题分词加入匹配词库
        title = step.get("title", "")
        for word in title.replace("：", " ").replace(":", " ").replace("、", " ").replace("，", " ").split():
            w = word.strip().lower()
            if len(w) >= 2:
                all_keywords.add(w)

    if all_keywords:
        # 只清理路径生成的配套资源，保留用户在资源页手动/其他方式生成的资源
        all_resources = db.query(Resource).filter(
            Resource.user_id == user_id,
            Resource.generated_by == "path_agent",
        ).all()
        for r in all_resources:
            r_kps = _json.loads(r.knowledge_points) if isinstance(r.knowledge_points, str) else (r.knowledge_points or [])
            r_kps = r_kps if isinstance(r_kps, list) else []
            r_title = (r.title or "").lower()
            matches = False
            for kw in all_keywords:
                if any(kw in (kp or "").lower() for kp in r_kps):
                    matches = True
                    break
                if kw in r_title:
                    matches = True
                    break
            if not matches:
                db.delete(r)

    lp = LearningPath(
        user_id=user_id,
        path_data=path_data,  # 直接传 dict/list
        dynamic_patches=dynamic_patches or [],
        failed_steps=failed_steps or [],
        status=PathStatus.active,
        progress=0,
    )
    db.add(lp)
    db.commit()
    db.refresh(lp)
    return lp


def update_progress(db: Session, user_id: int, progress: float, steps: list[dict] = None,
                    dynamic_patches: list = None, failed_steps: list = None) -> LearningPath | None:
    lp = get_active_path(db, user_id)
    if not lp:
        return None

    lp.progress = min(progress, 100)
    if lp.progress >= 100:
        lp.status = PathStatus.completed

    if steps is not None:
        current_data = _parse_path_json(lp.path_data)
        current_data["steps"] = steps
        lp.path_data = current_data  # 直接传 dict，让 SQLAlchemy JSON 列处理序列化

    if dynamic_patches is not None:
        lp.dynamic_patches = dynamic_patches

    if failed_steps is not None:
        lp.failed_steps = failed_steps

    db.commit()
    db.refresh(lp)
    return lp


def add_dynamic_patch(db: Session, user_id: int, insert_after: int, patch_data: dict) -> LearningPath | None:
    """在指定步骤后插入一个动态补丁步骤，自动重算进度"""
    lp = get_active_path(db, user_id)
    if not lp:
        return None

    patches = _json.loads(lp.dynamic_patches) if isinstance(lp.dynamic_patches, str) else (lp.dynamic_patches or [])
    patches.append({
        "insert_after": insert_after,
        "step_data": patch_data,
        "reason": patch_data.get("reason", "强化补习"),
        "created_at": datetime.utcnow().isoformat(),
    })
    lp.dynamic_patches = _json.dumps(patches, ensure_ascii=False)

    # 重算进度：总步数 = 原始步骤 + 补丁步骤
    path_data = _parse_path_json(lp.path_data)
    all_steps = _merge_patches(path_data.get("steps", []), patches)
    completed = sum(1 for s in all_steps if s.get("status") == "completed")
    lp.progress = round(completed / len(all_steps) * 100) if all_steps else 0

    db.commit()
    db.refresh(lp)
    return lp


def _merge_patches(steps: list, patches: list) -> list:
    """按 insert_after 将补丁步骤合并到原始步骤列表中"""
    merged = list(steps)
    # 从后往前插入，保持索引正确
    for patch in sorted(patches, key=lambda p: p["insert_after"], reverse=True):
        insert_at = patch["insert_after"] + 1
        merged.insert(insert_at, {**patch["step_data"], "is_patch": True})
    return merged


def get_merged_steps(lp: LearningPath) -> list:
    """获取合并了动态补丁后的完整步骤列表"""
    path_data = _parse_path_json(lp.path_data)
    patches = _json.loads(lp.dynamic_patches) if isinstance(lp.dynamic_patches, str) else (lp.dynamic_patches or [])
    return _merge_patches(path_data.get("steps", []), patches)
