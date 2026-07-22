# C 的执行指令 — 数据库 + 评估 + 比赛文档

> 你的工具：Gemini CLI
> 项目路径：`e:\罗政轩学杂\Claude仓库\Softwarecup`
> 后端Agent/API已由A完成，前端由B负责，以下是你的任务线

---

## 执行前准备

```bash
cd e:\罗政轩学杂\Claude仓库\Softwarecup
```

---

## Task 3: MySQL 数据库初始化

### 你的Gemini优势
利用 Gemini 长上下文能力，一次性把整个 CREATE TABLE 脚本喂给它，确保6张表的SQL正确。

### 建表SQL

连接到 MySQL（root/123456），执行：

```sql
CREATE DATABASE IF NOT EXISTS MYSQL DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE MYSQL;

-- 用户表（已由SQLAlchemy自动创建，此脚本用于手动验证）
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student','admin') DEFAULT 'student',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 学生画像表
CREATE TABLE IF NOT EXISTS student_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE NOT NULL,
    knowledge_base JSON,
    cognitive_style VARCHAR(50),
    weak_point_pref JSON,
    learning_goal TEXT,
    learning_pace VARCHAR(30),
    major_background JSON,
    profile_version INT DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 学习资源表
CREATE TABLE IF NOT EXISTS resources (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    resource_type ENUM('doc','mindmap','quiz','video','code','reading') NOT NULL,
    title VARCHAR(200) NOT NULL,
    content LONGTEXT,
    file_url VARCHAR(500),
    knowledge_points JSON,
    difficulty ENUM('beginner','intermediate','advanced') DEFAULT 'intermediate',
    generated_by VARCHAR(50),
    quality_score FLOAT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 学习路径表
CREATE TABLE IF NOT EXISTS learning_paths (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    path_data JSON,
    status ENUM('active','completed','archived') DEFAULT 'active',
    progress FLOAT DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 学习行为表
CREATE TABLE IF NOT EXISTS learning_behaviors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    behavior_type ENUM('view_resource','complete_quiz','ask_question','view_video','complete_code') NOT NULL,
    resource_id INT,
    duration_seconds INT DEFAULT 0,
    quiz_score FLOAT,
    feedback ENUM('too_easy','appropriate','too_hard'),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (resource_id) REFERENCES resources(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 对话历史表
CREATE TABLE IF NOT EXISTS conversations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    role ENUM('user','agent','system') NOT NULL,
    agent_name VARCHAR(50),
    content TEXT,
    metadata JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 验证

```bash
mysql -u root -p123456 -e "USE MYSQL; SHOW TABLES;"
# 预期输出6张表
```

---

## Task 6: 补全数据库模型

A已经创建了5个模型文件（user/profile/resource/learning_path/conversation），你需要：

### 创建 `backend/app/models/behavior.py`

```python
from sqlalchemy import Column, Integer, String, Float, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from app.database import Base
import enum

class BehaviorType(str, enum.Enum):
    view_resource = "view_resource"
    complete_quiz = "complete_quiz"
    ask_question = "ask_question"
    view_video = "view_video"
    complete_code = "complete_code"

class DifficultyFeedback(str, enum.Enum):
    too_easy = "too_easy"
    appropriate = "appropriate"
    too_hard = "too_hard"

class LearningBehavior(Base):
    __tablename__ = "learning_behaviors"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    behavior_type = Column(Enum(BehaviorType), nullable=False)
    resource_id = Column(Integer, ForeignKey("resources.id", ondelete="SET NULL"))
    duration_seconds = Column(Integer, default=0)
    quiz_score = Column(Float)
    feedback = Column(Enum(DifficultyFeedback))
    created_at = Column(DateTime, server_default=func.now())
```

### 更新 `backend/app/models/__init__.py`

**先读取**现有文件，然后在末尾添加：
```python
from app.models.behavior import LearningBehavior
```

### 验证

```bash
cd backend && python -c "from app.models import LearningBehavior; print('OK')"
```

---

## Task 15: 学习评估模块

### 创建 `backend/app/services/evaluation_service.py`

```python
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models.behavior import LearningBehavior
from app.models.resource import Resource

def get_learning_stats(db: Session, user_id: int) -> dict:
    """Get learning statistics for a user"""
    total_time = db.query(func.sum(LearningBehavior.duration_seconds)).filter(
        LearningBehavior.user_id == user_id
    ).scalar() or 0

    quiz_behaviors = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id,
        LearningBehavior.behavior_type == "complete_quiz"
    ).all()
    quiz_scores = [b.quiz_score for b in quiz_behaviors if b.quiz_score is not None]
    avg_score = sum(quiz_scores) / len(quiz_scores) if quiz_scores else 0

    resource_count = db.query(Resource).filter(Resource.user_id == user_id).count()

    behavior_count = db.query(LearningBehavior).filter(
        LearningBehavior.user_id == user_id
    ).count()

    return {
        "total_study_time_seconds": total_time,
        "quiz_count": len(quiz_scores),
        "average_quiz_score": round(avg_score, 1),
        "total_resources": resource_count,
        "total_behaviors": behavior_count,
    }
```

### 创建 `backend/app/api/evaluation.py`

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.evaluation_service import get_learning_stats
from app.models.behavior import LearningBehavior, BehaviorType, DifficultyFeedback

router = APIRouter(prefix="/api/evaluation", tags=["评估"])
security = HTTPBearer()

@router.get("/report")
def get_report(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    stats = get_learning_stats(db, user.id)

    # AI 学习建议基于统计数据
    suggestions = []
    if stats["average_quiz_score"] < 60:
        suggestions.append("建议回顾基础知识点，巩固薄弱环节")
    elif stats["average_quiz_score"] >= 80:
        suggestions.append("知识掌握良好，建议挑战进阶内容")
    if stats["total_study_time_seconds"] < 1800:
        suggestions.append("今日学习时间较少，建议至少学习30分钟")
    if stats["total_resources"] < 3:
        suggestions.append("建议生成更多学习资源，建立完整知识体系")

    return {
        "code": 200,
        "data": {"stats": stats, "suggestions": suggestions},
        "message": "ok",
    }

@router.post("/track")
def track_behavior(
    behavior_type: str,
    resource_id: int = None,
    duration_seconds: int = 0,
    quiz_score: float = None,
    feedback: str = None,
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, token.credentials)
    behavior = LearningBehavior(
        user_id=user.id,
        behavior_type=BehaviorType(behavior_type),
        resource_id=resource_id,
        duration_seconds=duration_seconds,
        quiz_score=quiz_score,
        feedback=DifficultyFeedback(feedback) if feedback else None,
    )
    db.add(behavior)
    db.commit()
    return {"code": 200, "data": {"id": behavior.id}, "message": "行为记录成功"}
```

### 注册路由

读取 `backend/app/main.py`，在现有 router 注册后添加：
```python
from app.api.evaluation import router as evaluation_router
app.include_router(evaluation_router)
```

---

## Task 19: 比赛文档

用 Gemini 长上下文优势，一次性完成4份文档。

### 方法
1. 把 `DESIGN.md` + `CLAUDE.md` + 所有 `backend/app/` 代码喂给 Gemini
2. 让它生成4份文档初稿
3. 你人工润色

### 4份文档

| 文档 | 要求 |
|------|------|
| `docs/技术方案.md` | 系统架构、Agent协作机制、大模型方案、技术选型理由 |
| `docs/开发说明书.md` | 项目结构、模块说明、API文档、开发规范 |
| `docs/测试说明书.md` | 测试策略、测试用例、测试结果 |
| `docs/部署说明书.md` | 环境要求、Docker Compose部署步骤、配置说明 |

### 重点
- 技术方案中重点写**多智能体协作机制**（这是评分重点）
- 文档中标注使用了AI Coding工具（Claude Code + Gemini）
- 附架构图（可以用 Mermaid 或截图）

---

## 关键提醒

1. **Gemini长上下文优势**：做Task 19时把整个项目代码喂给Gemini，它能一次性理解全局
2. **代码质量**：你的代码合并前必须经过A或B的Claude Code Review
3. **模型创建**：参照A已写的5个模型文件格式，保持一致性
4. **API格式**：所有响应必须遵循 `{"code": 200, "data": {...}, "message": "ok"}`
