# 个性化资源生成与学习多智能体系统 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建完整可运行的多智能体个性化学习系统，含 FastAPI 后端 + React 前端 + MySQL 数据库。

**Architecture:** 7个专业Agent通过LangGraph编排协作，FastAPI提供SSE流式API，React前端调用API展示多模态学习资源。

**Tech Stack:** FastAPI + Celery + LangGraph + React 18 + Ant Design 5 + MySQL + ChromaDB + Redis

**Team:** 成员A（架构+Review）、成员B（主力开发）、成员C（辅助+文档）

---

## 文件结构总览

```
Softwarecup/
├── CLAUDE.md                          # [已有] 项目说明
├── DESIGN.md                          # [已有] 设计文档
├── docker-compose.yml                 # Docker编排
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env
│   ├── app/
│   │   ├── main.py                   # FastAPI入口
│   │   ├── config.py                 # 配置管理
│   │   ├── database.py               # MySQL连接
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── user.py
│   │   │   ├── profile.py
│   │   │   ├── resource.py
│   │   │   ├── learning_path.py
│   │   │   ├── behavior.py
│   │   │   └── conversation.py
│   │   ├── schemas/                  # Pydantic schema
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── profile.py
│   │   │   ├── resource.py
│   │   │   ├── path.py
│   │   │   ├── tutoring.py
│   │   │   └── evaluation.py
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── auth.py
│   │   │   ├── profile.py
│   │   │   ├── resource.py
│   │   │   ├── path.py
│   │   │   ├── tutoring.py
│   │   │   └── evaluation.py
│   │   ├── agents/
│   │   │   ├── __init__.py
│   │   │   ├── base.py              # Agent基类
│   │   │   ├── orchestrator.py      # LangGraph编排
│   │   │   ├── profile_agent.py
│   │   │   ├── doc_agent.py
│   │   │   ├── quiz_agent.py
│   │   │   ├── multimodal_agent.py
│   │   │   ├── code_agent.py
│   │   │   ├── path_agent.py
│   │   │   └── tutor_agent.py
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── auth_service.py
│   │   │   ├── profile_service.py
│   │   │   ├── resource_service.py
│   │   │   ├── path_service.py
│   │   │   └── evaluation_service.py
│   │   ├── prompts/
│   │   │   ├── __init__.py
│   │   │   ├── profile_prompts.py
│   │   │   ├── doc_prompts.py
│   │   │   ├── quiz_prompts.py
│   │   │   ├── code_prompts.py
│   │   │   ├── multimodal_prompts.py
│   │   │   ├── path_prompts.py
│   │   │   └── tutor_prompts.py
│   │   └── utils/
│   │       ├── __init__.py
│   │       ├── security.py          # 密码加密+JWT
│   │       ├── sse.py               # SSE工具
│   │       └── content_filter.py    # 内容安全过滤
│   └── tests/
│       ├── test_auth.py
│       ├── test_profile.py
│       └── test_resources.py
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── router.tsx
│       ├── services/
│       │   ├── api.ts               # API基础封装
│       │   ├── auth.ts              # 认证相关API
│       │   ├── profile.ts           # 画像API
│       │   ├── resources.ts         # 资源API
│       │   ├── path.ts              # 路径API
│       │   ├── tutoring.ts          # 辅导API
│       │   └── evaluation.ts        # 评估API
│       ├── store/
│       │   ├── authStore.ts         # 认证状态
│       │   └── chatStore.ts         # 对话状态
│       ├── components/
│       │   ├── Layout.tsx           # 主布局(侧边栏+顶栏)
│       │   ├── AgentStatusPanel.tsx # Agent协作状态面板
│       │   ├── StreamChat.tsx       # SSE流式对话组件
│       │   ├── ResourceCard.tsx     # 资源卡片
│       │   ├── ProfileRadar.tsx     # 画像雷达图
│       │   ├── MarkdownRenderer.tsx # Markdown渲染
│       │   └── ProgressTracker.tsx  # 生成进度追踪
│       └── pages/
│           ├── Login.tsx
│           ├── Register.tsx
│           ├── Dashboard.tsx
│           ├── Chat.tsx
│           ├── Resources.tsx
│           ├── ResourceDetail.tsx
│           ├── LearningPath.tsx
│           ├── Tutoring.tsx
│           └── Evaluation.tsx
└── docs/
    └── superpowers/
        └── plans/
            └── 2026-06-02-implementation-plan.md
```

---

## 阶段1：项目骨架（A+B+C 并行，2-3天）

### Task 1: 后端项目初始化

**负责人:** A（成员A，Claude Code）
**依赖:** 无

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/.env`
- Create: `backend/app/__init__.py`
- Create: `backend/app/main.py`
- Create: `backend/app/config.py`
- Create: `backend/app/database.py`

- [ ] **Step 1: 创建 requirements.txt**

```txt
fastapi==0.111.0
uvicorn[standard]==0.30.1
sqlalchemy==2.0.30
pymysql==1.1.1
cryptography==42.0.7
pydantic==2.7.3
pydantic-settings==2.3.3
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
python-multipart==0.0.9
sse-starlette==2.1.2
redis==5.0.7
chromadb==0.5.0
langgraph==0.1.8
langchain==0.2.3
langchain-openai==0.1.8
celery==5.3.6
httpx==0.27.0
pytest==8.2.1
pytest-asyncio==0.23.7
```

- [ ] **Step 2: 创建 backend/.env**

```env
# 数据库
DATABASE_URL=mysql+pymysql://root:123456@localhost:3306/MYSQL

# JWT
SECRET_KEY=softwarecup-2026-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# LLM API (优先讯飞星火，备选DeepSeek)
LLM_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-0bc6ff14366947db9855abb9a8360e2f
DEEPSEEK_BASE_URL=https://api.deepseek.com/anthropic
DEEPSEEK_MODEL=deepseek-v4-pro

# Redis
REDIS_URL=redis://localhost:6379/0

# ChromaDB
CHROMA_PERSIST_DIR=E:/罗政轩学杂/Claude仓库/Softwarecup/data/chroma

# Celery
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/2
```

- [ ] **Step 3: 创建 backend/app/config.py**

```python
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Database
    database_url: str = "mysql+pymysql://root:123456@localhost:3306/MYSQL"

    # JWT
    secret_key: str = "softwarecup-2026-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    # LLM
    llm_provider: str = "deepseek"
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com/anthropic"
    deepseek_model: str = "deepseek-v4-pro"

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # ChromaDB
    chroma_persist_dir: str = "E:/罗政轩学杂/Claude仓库/Softwarecup/data/chroma"

    # Celery
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"

    model_config = {"env_file": ".env"}

settings = Settings()
```

- [ ] **Step 4: 创建 backend/app/database.py**

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.config import settings

engine = create_engine(settings.database_url, echo=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 5: 创建 backend/app/main.py**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base

app = FastAPI(title="个性化学习多智能体系统", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

@app.get("/api/health")
def health():
    return {"code": 200, "data": {"status": "ok"}, "message": "ok"}
```

- [ ] **Step 6: 安装依赖并启动验证**

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Expected: `curl http://localhost:8000/api/health` → `{"code":200,"data":{"status":"ok"},"message":"ok"}`

---

### Task 2: 前端项目初始化

**负责人:** B（成员B，Claude Code）
**依赖:** 无

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/index.html`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/App.tsx`
- Create: `frontend/src/router.tsx`
- Create: `frontend/src/services/api.ts`

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "learning-agent-frontend",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.23.1",
    "antd": "^5.18.0",
    "@ant-design/icons": "^5.3.7",
    "zustand": "^4.5.2",
    "react-markdown": "^9.0.1",
    "react-syntax-highlighter": "^15.5.0",
    "recharts": "^2.12.7",
    "markmap-view": "^0.17.0",
    "axios": "^1.7.2"
  },
  "devDependencies": {
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@types/react-syntax-highlighter": "^15.5.13",
    "@vitejs/plugin-react": "^4.3.0",
    "typescript": "^5.4.5",
    "vite": "^5.3.1"
  }
}
```

- [ ] **Step 2: 创建 vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
```

- [ ] **Step 3: 创建 index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI学习助手 - 个性化智能学习系统</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 4: 创建 src/services/api.ts**

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
```

- [ ] **Step 5: 创建 src/router.tsx**

```typescript
import { createBrowserRouter } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';

const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/register',
    element: <Register />,
  },
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'chat', lazy: () => import('./pages/Chat') },
      { path: 'resources', lazy: () => import('./pages/Resources') },
      { path: 'resources/:id', lazy: () => import('./pages/ResourceDetail') },
      { path: 'path', lazy: () => import('./pages/LearningPath') },
      { path: 'tutoring', lazy: () => import('./pages/Tutoring') },
      { path: 'evaluation', lazy: () => import('./pages/Evaluation') },
    ],
  },
]);

export default router;
```

- [ ] **Step 6: 创建 src/App.tsx**

```typescript
import { RouterProvider } from 'react-router-dom';
import { ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import router from './router';

function App() {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: theme.defaultAlgorithm,
        token: {
          colorPrimary: '#6c5ce7',
          borderRadius: 8,
        },
      }}
    >
      <RouterProvider router={router} />
    </ConfigProvider>
  );
}

export default App;
```

- [ ] **Step 7: 创建 src/main.tsx**

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 8: 安装依赖并启动**

```bash
cd frontend
npm install
npm run dev
```

Expected: `http://localhost:5173` 显示空白页面，无报错。

---

### Task 3: MySQL 数据库初始化

**负责人:** C（成员C，Gemini CLI）
**依赖:** 无

- [ ] **Step 1: 创建数据库和表**

```sql
CREATE DATABASE IF NOT EXISTS MYSQL DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE MYSQL;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('student','admin') DEFAULT 'student',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

- [ ] **Step 2: 执行SQL**

```bash
mysql -u root -p123456 < init.sql
```

- [ ] **Step 3: 验证**

```bash
mysql -u root -p123456 -e "USE MYSQL; SHOW TABLES;"
```

Expected: 输出6张表名（users, student_profiles, resources, learning_paths, learning_behaviors, conversations）。

---

## 阶段2：核心功能（A+B+C 并行，4-6天）

### Task 4: 认证模块 — 后端

**负责人:** A（成员A，Claude Code）
**依赖:** Task 1 完成

**Files:**
- Create: `backend/app/utils/security.py`
- Create: `backend/app/models/user.py`
- Create: `backend/app/schemas/auth.py`
- Create: `backend/app/services/auth_service.py`
- Create: `backend/app/api/auth.py`

- [ ] **Step 1: 创建密码加密和JWT工具 `backend/app/utils/security.py`**

```python
from datetime import datetime, timedelta
from passlib.context import CryptContext
from jose import jwt
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)

def decode_access_token(token: str) -> dict:
    return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
```

- [ ] **Step 2: 创建用户模型 `backend/app/models/user.py`**

```python
from sqlalchemy import Column, Integer, String, Enum, DateTime
from sqlalchemy.sql import func
from app.database import Base
import enum

class UserRole(str, enum.Enum):
    student = "student"
    admin = "admin"

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String(50), unique=True, nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), default=UserRole.student)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
```

- [ ] **Step 3: 创建认证Schema `backend/app/schemas/auth.py`**

```python
from pydantic import BaseModel, EmailStr, field_validator
import re

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str

    @field_validator("username")
    @classmethod
    def validate_username(cls, v):
        if len(v) < 3 or len(v) > 20:
            raise ValueError("用户名长度需在3-20位之间")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8 or len(v) > 32:
            raise ValueError("密码长度需在8-32位之间")
        checks = [
            bool(re.search(r'[A-Z]', v)),
            bool(re.search(r'[a-z]', v)),
            bool(re.search(r'\d', v)),
            bool(re.search(r'[!@#$%^&*(),.?\":{}|<>]', v)),
        ]
        if sum(checks) < 3:
            raise ValueError("密码需包含大写字母、小写字母、数字、特殊字符中至少3种")
        return v

class LoginRequest(BaseModel):
    username: str
    password: str

class AuthResponse(BaseModel):
    token: str
    username: str
    role: str
```

- [ ] **Step 4: 创建认证服务 `backend/app/services/auth_service.py`**

```python
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.models.user import User
from app.schemas.auth import RegisterRequest, LoginRequest, AuthResponse
from app.utils.security import hash_password, verify_password, create_access_token

def register(db: Session, req: RegisterRequest) -> dict:
    if db.query(User).filter(User.username == req.username).first():
        raise HTTPException(400, "用户名已存在")
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(400, "邮箱已注册")
    user = User(
        username=req.username,
        email=req.email,
        password_hash=hash_password(req.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"code": 200, "data": {"id": user.id, "username": user.username}, "message": "注册成功"}

def login(db: Session, req: LoginRequest) -> dict:
    user = db.query(User).filter(User.username == req.username).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(401, "用户名或密码错误")
    token = create_access_token({"sub": str(user.id), "username": user.username})
    return {
        "code": 200,
        "data": {"token": token, "username": user.username, "role": user.role.value},
        "message": "登录成功",
    }

def get_current_user(db: Session, token: str) -> User:
    from app.utils.security import decode_access_token
    from jose import JWTError
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(401, "认证已过期，请重新登录")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(401, "用户不存在")
    return user
```

- [ ] **Step 5: 创建认证路由 `backend/app/api/auth.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from app.database import get_db
from app.schemas.auth import RegisterRequest, LoginRequest
from app.services.auth_service import register, login, get_current_user

router = APIRouter(prefix="/api/auth", tags=["认证"])
security = HTTPBearer()

@router.post("/register")
def api_register(req: RegisterRequest, db: Session = Depends(get_db)):
    return register(db, req)

@router.post("/login")
def api_login(req: LoginRequest, db: Session = Depends(get_db)):
    return login(db, req)

@router.get("/me")
def api_me(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    return {
        "code": 200,
        "data": {"id": user.id, "username": user.username, "email": user.email, "role": user.role.value},
        "message": "ok",
    }
```

- [ ] **Step 6: 注册路由到 main.py**

在 `backend/app/main.py` 中添加：

```python
from app.api.auth import router as auth_router
app.include_router(auth_router)
```

- [ ] **Step 7: 安装bcrypt依赖并测试**

```bash
pip install passlib[bcrypt] python-jose[cryptography]
uvicorn app.main:app --reload
```

测试：
```bash
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","email":"test@example.com","password":"Abc123!@#"}'
```

Expected: 返回注册成功JSON，MySQL users表中出现一行数据。

---

### Task 5: 认证页面 — 前端

**负责人:** B（成员B，Claude Code）⚠️ 调用 `frontend-design` Skill
**依赖:** Task 4 完成

**Files:**
- Create: `frontend/src/services/auth.ts`
- Create: `frontend/src/store/authStore.ts`
- Create: `frontend/src/pages/Login.tsx`
- Create: `frontend/src/pages/Register.tsx`
- Create: `frontend/src/components/Layout.tsx`

- [ ] **Step 1: 创建认证API服务 `frontend/src/services/auth.ts`**

```typescript
import api from './api';

interface RegisterParams {
  username: string;
  email: string;
  password: string;
}

interface LoginParams {
  username: string;
  password: string;
}

export const authAPI = {
  register: (params: RegisterParams) => api.post('/auth/register', params),
  login: (params: LoginParams) => api.post('/auth/login', params),
  getMe: () => api.get('/auth/me'),
};
```

- [ ] **Step 2: 创建认证状态管理 `frontend/src/store/authStore.ts`**

```typescript
import { create } from 'zustand';

interface AuthState {
  token: string | null;
  username: string | null;
  role: string | null;
  login: (token: string, username: string, role: string) => void;
  logout: () => void;
  isLoggedIn: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('token'),
  username: localStorage.getItem('username'),
  role: localStorage.getItem('role'),
  login: (token, username, role) => {
    localStorage.setItem('token', token);
    localStorage.setItem('username', username);
    localStorage.setItem('role', role);
    set({ token, username, role });
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    set({ token: null, username: null, role: null });
  },
  isLoggedIn: () => !!get().token,
}));
```

- [ ] **Step 3: 创建登录页面** ⚠️

说明：**调用 `frontend-design` Skill 生成美观的登录页面**，要求：

- 左侧品牌区：系统名称"S"AI学习助手"，slogan"因材施教，AI驱动的个性化学习"，装饰性渐变背景
- 右侧登录表单：用户名输入框、密码输入框、登录按钮、底部注册链接
- 居中卡片布局，白色卡片+圆角+阴影
- 使用Ant Design Form组件
- 登录成功后调用 `authStore.login()` 并跳转 `/dashboard`

核心逻辑：

```typescript
const onFinish = async (values: { username: string; password: string }) => {
  try {
    const res = await authAPI.login(values);
    const { token, username, role } = res.data.data;
    authStore.login(token, username, role);
    navigate('/');
  } catch (err) {
    message.error('用户名或密码错误');
  }
};
```

- [ ] **Step 4: 创建注册页面** ⚠️

说明：**调用 `frontend-design` Skill 生成美观的注册页面**，要求：

- 表单字段：用户名(3-20位)、邮箱、密码、确认密码
- 密码实时校验提示条：大写字母/小写字母/数字/特殊字符，满足≥3种，绿色打勾
- 密码格式提示文字："需包含大写字母、小写字母、数字、特殊字符中至少3种，8-32位"
- 注册成功后弹窗提示"注册成功，即将跳转登录页"，跳转 `/login`
- ⚠️ 验证注册信息写入MySQL：注册后检查返回的data中有用户id

核心逻辑：

```typescript
<Form.Item name="password" rules={[
  { required: true },
  { min: 8, message: '密码至少8位' },
  { max: 32, message: '密码最多32位' },
  {
    validator: (_, value) => {
      if (!value) return Promise.resolve();
      const checks = [/[A-Z]/, /[a-z]/, /\d/, /[!@#$%^&*(),.?":{}|<>]/];
      const passed = checks.filter(r => r.test(value)).length;
      if (passed < 3) return Promise.reject('至少满足3种字符类型');
      return Promise.resolve();
    },
  },
]}>
  <Input.Password />
</Form.Item>
```

- [ ] **Step 5: 创建主布局组件 `frontend/src/components/Layout.tsx`** ⚠️

说明：**调用 `frontend-design` Skill 生成布局**，要求：

- 左侧导航栏（Ant Design Menu），菜单项：
  - 📊 学习仪表盘 (/)
  - 💬 画像构建 (/chat)
  - 📚 学习资源 (/resources)
  - 🗺️ 学习路径 (/path)
  - 🤖 智能辅导 (/tutoring)
  - 📈 学习评估 (/evaluation)
- 顶部栏：右侧用户头像+用户名+退出下拉菜单
- `<Outlet />` 渲染子路由
- 未登录时重定向到 `/login`

- [ ] **Step 6: 测试注册登录全流程**

```bash
# 启动前端
cd frontend && npm run dev
```

1. 访问 http://localhost:5173/register 注册一个账号
2. 验证 MySQL 中 users 表有新记录
3. 使用注册的账号登录，验证跳转到仪表盘

---

### Task 6: 数据库模型（全量）

**负责人:** C（成员C，Gemini CLI）
**依赖:** Task 1 完成

**Files:**
- Create: `backend/app/models/__init__.py`
- Create: `backend/app/models/profile.py`
- Create: `backend/app/models/resource.py`
- Create: `backend/app/models/learning_path.py`
- Create: `backend/app/models/behavior.py`
- Create: `backend/app/models/conversation.py`

- [ ] **Step 1: 创建 `backend/app/models/__init__.py`**

```python
from app.models.user import User
from app.models.profile import StudentProfile
from app.models.resource import Resource
from app.models.learning_path import LearningPath
from app.models.behavior import LearningBehavior
from app.models.conversation import Conversation
```

- [ ] **Step 2: 创建画像模型 `backend/app/models/profile.py`**

```python
from sqlalchemy import Column, Integer, String, Text, JSON, DateTime, ForeignKey
from sqlalchemy.sql import func
from app.database import Base

class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    knowledge_base = Column(JSON)
    cognitive_style = Column(String(50))
    weak_point_pref = Column(JSON)
    learning_goal = Column(Text)
    learning_pace = Column(String(30))
    major_background = Column(JSON)
    profile_version = Column(Integer, default=1)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
```

- [ ] **Step 3: 创建资源模型 `backend/app/models/resource.py`**

```python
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
    quality_score = Column(Float, default=0)
    created_at = Column(DateTime, server_default=func.now())
```

- [ ] **Step 4: 创建学习路径模型 `backend/app/models/learning_path.py`**

```python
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
    status = Column(Enum(PathStatus), default=PathStatus.active)
    progress = Column(Float, default=0)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
```

- [ ] **Step 5: 创建学习行为模型 `backend/app/models/behavior.py`**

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

- [ ] **Step 6: 创建对话历史模型 `backend/app/models/conversation.py`**

```python
from sqlalchemy import Column, Integer, String, Text, JSON, DateTime, Enum, ForeignKey
from sqlalchemy.sql import func
from app.database import Base
import enum

class MessageRole(str, enum.Enum):
    user = "user"
    agent = "agent"
    system = "system"

class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    role = Column(Enum(MessageRole), nullable=False)
    agent_name = Column(String(50))
    content = Column(Text)
    metadata = Column(JSON)
    created_at = Column(DateTime, server_default=func.now())
```

- [ ] **Step 7: 更新 main.py 的 on_startup 导入所有模型**

```python
import app.models  # noqa: F401
```

- [ ] **Step 8: 验证建表**

```bash
cd backend && python -c "from app.database import engine; from app.models import *; from app.database import Base; Base.metadata.create_all(bind=engine)"
```

```bash
mysql -u root -p123456 -e "USE MYSQL; SHOW TABLES;"
```

Expected: 6张表全部存在。

---

### Task 7: 画像构建Agent + API

**负责人:** A（成员A，Claude Code）
**依赖:** Task 6 完成

**Files:**
- Create: `backend/app/prompts/profile_prompts.py`
- Create: `backend/app/agents/base.py`
- Create: `backend/app/agents/profile_agent.py`
- Create: `backend/app/schemas/profile.py`
- Create: `backend/app/services/profile_service.py`
- Create: `backend/app/api/profile.py`
- Create: `backend/app/utils/sse.py`

- [ ] **Step 1: 创建Agent基类 `backend/app/agents/base.py`**

```python
from abc import ABC, abstractmethod
from openai import OpenAI
from app.config import settings

class BaseAgent(ABC):
    def __init__(self, name: str):
        self.name = name
        self.client = OpenAI(
            api_key=settings.deepseek_api_key,
            base_url=settings.deepseek_base_url,
        )
        self.model = settings.deepseek_model

    def call_llm(self, system_prompt: str, user_message: str, temperature: float = 0.7) -> str:
        response = self.client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            temperature=temperature,
        )
        return response.choices[0].message.content

    def call_llm_stream(self, system_prompt: str, user_message: str, temperature: float = 0.7):
        stream = self.client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            temperature=temperature,
            stream=True,
        )
        for chunk in stream:
            if chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content

    @abstractmethod
    def run(self, state: dict) -> dict:
        pass
```

- [ ] **Step 2: 创建画像Prompt模板 `backend/app/prompts/profile_prompts.py`**

```python
PROFILE_SYSTEM_PROMPT = """你是一位专业的学习画像分析师。通过对话了解学生的学习情况，提取以下6个维度的特征：

1. **知识基础** (knowledge_base)：已掌握的知识点和薄弱知识点
2. **认知风格** (cognitive_style)：视觉型/听觉型/动手型/阅读型
3. **易错点偏好** (weak_point_pref)：常错的章节、题型、错误模式
4. **学习目标** (learning_goal)：短期目标、中期目标、长期目标
5. **学习节奏** (learning_pace)：快速/正常/细致
6. **专业背景** (major_background)：专业名称、年级、已修课程

你的任务是：
1. 如果学生刚来，通过友好对话逐步了解以上维度
2. 如果学生已画像，关注变化并更新
3. 每次对话结束时，输出一个JSON格式的画像更新

输出格式：
```json
{
  "knowledge_base": {"已掌握": ["知识点1"], "薄弱": ["知识点2"]},
  "cognitive_style": "视觉型",
  "weak_point_pref": {"章节": [], "题型": [], "模式": ""},
  "learning_goal": {"短期": [], "中期": [], "长期": ""},
  "learning_pace": "正常",
  "major_background": {"专业": "", "年级": "", "已修课程": []},
  "summary": "一句话总结当前画像"
}
```
"""

PROFILE_EXTRACT_PROMPT = """基于以下对话历史，提取学生的学习画像。只输出JSON，不要其他内容。

对话历史：
{conversation}
"""
```

- [ ] **Step 3: 创建画像Agent `backend/app/agents/profile_agent.py`**

```python
import json
from app.agents.base import BaseAgent
from app.prompts.profile_prompts import PROFILE_SYSTEM_PROMPT, PROFILE_EXTRACT_PROMPT

class ProfileAgent(BaseAgent):
    def __init__(self):
        super().__init__("profile_agent")

    def chat(self, user_message: str, history: list) -> str:
        """流式对话"""
        messages = [{"role": msg["role"], "content": msg["content"]} for msg in history[-20:]]
        messages.append({"role": "user", "content": user_message})
        full = ""
        for chunk in self.call_llm_stream(PROFILE_SYSTEM_PROMPT, str(messages)):
            full += chunk
            yield chunk

    def extract_profile(self, conversation: str) -> dict:
        """从对话中提取结构化画像"""
        prompt = PROFILE_EXTRACT_PROMPT.format(conversation=conversation)
        result = self.call_llm("你是一个JSON提取器。只输出JSON，不要其他内容。", prompt, temperature=0.3)
        try:
            # 尝试提取JSON块
            if "```json" in result:
                result = result.split("```json")[1].split("```")[0]
            elif "```" in result:
                result = result.split("```")[1].split("```")[0]
            return json.loads(result)
        except json.JSONDecodeError:
            return {"error": "画像提取失败", "raw": result}

    def run(self, state: dict) -> dict:
        """LangGraph节点"""
        conversation = state.get("conversation", "")
        profile = self.extract_profile(conversation)
        state["profile"] = profile
        return state
```

- [ ] **Step 4: 创建SSE工具 `backend/app/utils/sse.py`**

```python
import json
from typing import AsyncGenerator

async def sse_event(event_type: str, data: dict) -> str:
    return f"data: {json.dumps({'type': event_type, **data}, ensure_ascii=False)}\n\n"

async def sse_done(resource_id: int = None) -> str:
    data = {"type": "done"}
    if resource_id:
        data["resource_id"] = resource_id
    return f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
```

- [ ] **Step 5: 创建画像Schema `backend/app/schemas/profile.py`**

```python
from pydantic import BaseModel

class ProfileChatRequest(BaseModel):
    message: str
    conversation_id: int | None = None
```

- [ ] **Step 6: 创建画像服务 `backend/app/services/profile_service.py`**

```python
from sqlalchemy.orm import Session
from app.models.profile import StudentProfile
from app.models.conversation import Conversation
from app.agents.profile_agent import ProfileAgent

profile_agent = ProfileAgent()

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
    profile.knowledge_base = profile_data.get("knowledge_base", profile.knowledge_base)
    profile.cognitive_style = profile_data.get("cognitive_style", profile.cognitive_style)
    profile.weak_point_pref = profile_data.get("weak_point_pref", profile.weak_point_pref)
    profile.learning_goal = profile_data.get("learning_goal", profile.learning_goal)
    profile.learning_pace = profile_data.get("learning_pace", profile.learning_pace)
    profile.major_background = profile_data.get("major_background", profile.major_background)
    profile.profile_version += 1
    db.commit()
    db.refresh(profile)
    return profile

def get_chat_history(db: Session, user_id: int, limit: int = 50):
    return db.query(Conversation).filter(
        Conversation.user_id == user_id
    ).order_by(Conversation.created_at.desc()).limit(limit).all()
```

- [ ] **Step 7: 创建画像API `backend/app/api/profile.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from fastapi.responses import StreamingResponse
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile, update_profile, get_chat_history
from app.agents.profile_agent import ProfileAgent
from app.models.conversation import Conversation, MessageRole
from app.utils.sse import sse_event, sse_done
import json

router = APIRouter(prefix="/api/profile", tags=["画像"])
security = HTTPBearer()

@router.post("/chat")
async def profile_chat(
    req: dict,
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, token.credentials)
    profile_agent = ProfileAgent()
    history = get_chat_history(db, user.id)
    history_list = [{"role": h.role.value, "content": h.content} for h in reversed(history)]

    async def generate():
        full_response = ""
        for chunk in profile_agent.chat(req["message"], history_list):
            full_response += chunk
            yield await sse_event("chunk", {"content": chunk})

        # 提取画像
        conversation_text = f"User: {req['message']}\nAssistant: {full_response}"
        profile_data = profile_agent.extract_profile(conversation_text)
        if "error" not in profile_data:
            update_profile(db, user.id, profile_data)
            yield await sse_event("profile_update", profile_data)

        # 保存对话
        db.add(Conversation(user_id=user.id, role=MessageRole.user, content=req["message"]))
        db.add(Conversation(user_id=user.id, role=MessageRole.agent, agent_name="profile_agent", content=full_response,
                            metadata=json.dumps({"profile_updated": "error" not in profile_data})))
        db.commit()

        yield await sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")

@router.get("")
def get_profile(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)
    return {
        "code": 200,
        "data": {
            "knowledge_base": profile.knowledge_base,
            "cognitive_style": profile.cognitive_style,
            "weak_point_pref": profile.weak_point_pref,
            "learning_goal": profile.learning_goal,
            "learning_pace": profile.learning_pace,
            "major_background": profile.major_background,
            "profile_version": profile.profile_version,
        },
        "message": "ok",
    }

@router.get("/version")
def get_profile_versions(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)
    return {
        "code": 200,
        "data": {"current_version": profile.profile_version, "updated_at": str(profile.updated_at)},
        "message": "ok",
    }
```

- [ ] **Step 8: 注册路由到 main.py**

```python
from app.api.profile import router as profile_router
app.include_router(profile_router)
```

- [ ] **Step 9: 测试**

```bash
# 先登录获取token
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"Abc123!@"}'

# 用token调用画像对话
curl -X POST http://localhost:8000/api/profile/chat \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"我是计算机专业大二学生，学过Python和数据结构，想学机器学习"}'
```

Expected: SSE流式返回对话内容和画像提取结果。

---

### Task 8: 文档生成Agent

**负责人:** B（成员B，Claude Code）
**依赖:** Task 7 完成（需要BaseAgent和画像数据）

**Files:**
- Create: `backend/app/prompts/doc_prompts.py`
- Create: `backend/app/agents/doc_agent.py`
- Create: `backend/app/schemas/resource.py`
- Create: `backend/app/services/resource_service.py`
- Create: `backend/app/api/resource.py`

- [ ] **Step 1: 创建文档Prompt `backend/app/prompts/doc_prompts.py`**

```python
DOC_SYSTEM_PROMPT = """你是一位资深的课程内容创作者。你的任务是根据学生的画像和指定的知识点，生成个性化的学习文档。

要求：
1. 根据学生的认知风格调整内容呈现方式
   - 视觉型：多用图表、流程图描述
   - 动手型：多给实践案例和代码
   - 阅读型：详细的文字解释和推导
   - 听觉型：用口语化表达，适合朗读
2. 根据学生的知识基础调整难度和前置知识铺垫
3. 针对学生的易错点重点讲解容易混淆的概念
4. 文档结构：概念介绍 → 原理讲解 → 实例演示 → 常见误区 → 小结
5. 输出标准Markdown格式，包含代码块、表格、引用等元素

学生画像：
{profile}

请生成关于以下知识点的学习文档：
{knowledge_points}

难度：{difficulty}
"""
```

- [ ] **Step 2: 创建文档Agent `backend/app/agents/doc_agent.py`**

```python
from app.agents.base import BaseAgent
from app.prompts.doc_prompts import DOC_SYSTEM_PROMPT

class DocAgent(BaseAgent):
    def __init__(self):
        super().__init__("doc_agent")

    def generate(self, profile: dict, knowledge_points: list, difficulty: str = "intermediate"):
        prompt = DOC_SYSTEM_PROMPT.format(
            profile=str(profile),
            knowledge_points=", ".join(knowledge_points),
            difficulty=difficulty,
        )
        full = ""
        for chunk in self.call_llm_stream("你是一位专业课程内容创作者，请严格按Markdown格式输出。", prompt):
            full += chunk
            yield chunk
        return full

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        knowledge_points = state.get("knowledge_points", [])
        difficulty = state.get("difficulty", "intermediate")
        doc_content = "".join(self.generate(profile, knowledge_points, difficulty))
        state["resources"].append({
            "type": "doc",
            "title": f"{'、'.join(knowledge_points)} 学习文档",
            "content": doc_content,
            "generated_by": self.name,
        })
        return state
```

- [ ] **Step 3: 创建资源Schema `backend/app/schemas/resource.py`**

```python
from pydantic import BaseModel
from typing import Optional

class ResourceGenerateRequest(BaseModel):
    knowledge_points: list[str]
    resource_types: list[str]  # ["doc","quiz","code","mindmap","video"]
    difficulty: str = "intermediate"

class ResourceListQuery(BaseModel):
    resource_type: Optional[str] = None
    difficulty: Optional[str] = None
    page: int = 1
    page_size: int = 20
```

- [ ] **Step 4: 创建资源服务 `backend/app/services/resource_service.py`**

```python
import json
from sqlalchemy.orm import Session
from app.models.resource import Resource, ResourceType, Difficulty
from app.models.profile import StudentProfile
from app.agents.doc_agent import DocAgent
from app.agents.quiz_agent import QuizAgent
from app.agents.code_agent import CodeAgent

def save_resource(db: Session, user_id: int, resource_type: str, title: str, content: str,
                  knowledge_points: list, difficulty: str, generated_by: str, file_url: str = None) -> Resource:
    resource = Resource(
        user_id=user_id,
        resource_type=ResourceType(resource_type),
        title=title,
        content=content,
        knowledge_points=json.dumps(knowledge_points, ensure_ascii=False),
        difficulty=Difficulty(difficulty),
        generated_by=generated_by,
        file_url=file_url,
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

def get_resource_by_id(db: Session, user_id: int, resource_id: int) -> Resource:
    return db.query(Resource).filter(Resource.id == resource_id, Resource.user_id == user_id).first()
```

- [ ] **Step 5: 创建资源API `backend/app/api/resource.py`**

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from fastapi.responses import StreamingResponse
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.resource_service import save_resource, get_resources, get_resource_by_id
from app.agents.doc_agent import DocAgent
from app.agents.quiz_agent import QuizAgent
from app.agents.code_agent import CodeAgent
from app.schemas.resource import ResourceGenerateRequest
from app.utils.sse import sse_event, sse_done

router = APIRouter(prefix="/api/resources", tags=["资源"])
security = HTTPBearer()

@router.post("/generate")
async def generate_resources(
    req: ResourceGenerateRequest,
    token: str = Depends(security),
    db: Session = Depends(get_db),
):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)

    async def generate():
        yield await sse_event("agent_status", {"agent": "orchestrator", "status": "started", "total_types": len(req.resource_types)})

        for rt in req.resource_types:
            yield await sse_event("agent_status", {"agent": f"{rt}_agent", "status": "generating"})

            if rt == "doc":
                agent = DocAgent()
                full = ""
                for chunk in agent.generate(
                    {"knowledge_base": profile.knowledge_base, "cognitive_style": profile.cognitive_style,
                     "weak_point_pref": profile.weak_point_pref, "learning_goal": profile.learning_goal},
                    req.knowledge_points, req.difficulty,
                ):
                    full += chunk
                    yield await sse_event("content_chunk", {"agent": "doc_agent", "chunk": chunk})
                resource = save_resource(db, user.id, "doc",
                    f"{'、'.join(req.knowledge_points)} 学习文档", full,
                    req.knowledge_points, req.difficulty, "doc_agent")
                yield await sse_event("resource_ready", {"type": "doc", "id": resource.id, "title": resource.title})

            elif rt == "quiz":
                # Task 9 实现
                yield await sse_event("agent_status", {"agent": "quiz_agent", "status": "skipped", "reason": "not_implemented"})

            elif rt == "code":
                # Task 10 实现
                yield await sse_event("agent_status", {"agent": "code_agent", "status": "skipped", "reason": "not_implemented"})

            yield await sse_event("agent_status", {"agent": f"{rt}_agent", "status": "completed"})

        yield await sse_done()

    return StreamingResponse(generate(), media_type="text/event-stream")

@router.get("")
def list_resources(resource_type: str = None, difficulty: str = None, page: int = 1,
                   token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    result = get_resources(db, user.id, resource_type, difficulty, page)
    items = [{"id": r.id, "resource_type": r.resource_type.value, "title": r.title,
              "difficulty": r.difficulty.value, "generated_by": r.generated_by,
              "knowledge_points": r.knowledge_points, "created_at": str(r.created_at)} for r in result["items"]]
    return {"code": 200, "data": {"items": items, "total": result["total"]}, "message": "ok"}

@router.get("/{resource_id}")
def get_resource(resource_id: int, token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    r = get_resource_by_id(db, user.id, resource_id)
    if not r:
        raise HTTPException(404, "资源不存在")
    return {"code": 200, "data": {
        "id": r.id, "resource_type": r.resource_type.value, "title": r.title,
        "content": r.content, "file_url": r.file_url,
        "knowledge_points": r.knowledge_points, "difficulty": r.difficulty.value,
        "generated_by": r.generated_by, "created_at": str(r.created_at),
    }, "message": "ok"}

@router.delete("/{resource_id}")
def delete_resource(resource_id: int, token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    r = get_resource_by_id(db, user.id, resource_id)
    if not r:
        raise HTTPException(404, "资源不存在")
    db.delete(r)
    db.commit()
    return {"code": 200, "message": "删除成功"}
```

- [ ] **Step 6: 注册路由到 main.py**

```python
from app.api.resource import router as resource_router
app.include_router(resource_router)
```

- [ ] **Step 7: 测试文档生成**

```bash
curl -X POST http://localhost:8000/api/resources/generate \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"knowledge_points":["CNN卷积神经网络"],"resource_types":["doc"],"difficulty":"intermediate"}'
```

Expected: SSE流式返回Markdown文档，MySQL resources表中有一条新记录。

---

### Task 9: 题库生成Agent

**负责人:** A（成员A，Claude Code）
**依赖:** Task 8 完成

**Files:**
- Create: `backend/app/prompts/quiz_prompts.py`
- Create: `backend/app/agents/quiz_agent.py`
- Modify: `backend/app/api/resource.py` (补充quiz生成逻辑)

- [ ] **Step 1: 创建题库Prompt `backend/app/prompts/quiz_prompts.py`**

```python
QUIZ_SYSTEM_PROMPT = """你是一位专业的题目设计专家。根据学生的画像和知识点，生成个性化的练习题。

输出格式（JSON数组）：
```json
[
  {
    "type": "choice" | "fill" | "programming" | "case_analysis",
    "difficulty": "beginner" | "intermediate" | "advanced",
    "question": "题目描述",
    "options": ["A. xxx", "B. xxx", "C. xxx", "D. xxx"],  // choice类型必填
    "answer": "正确答案",
    "explanation": "详细解析",
    "knowledge_point": "关联知识点",
    "hint": "提示（学生做错时展示）"
  }
]
```

学生画像：
{profile}

知识点：{knowledge_points}
题目难度：{difficulty}
题目数量：{count}道（覆盖不同难度）

生成要求：
1. 至少包含2种题型
2. 针对学生的易错偏好设计干扰项
3. 每道题都要有详细的解析
"""
```

- [ ] **Step 2: 创建题库Agent `backend/app/agents/quiz_agent.py`**

```python
import json
from app.agents.base import BaseAgent
from app.prompts.quiz_prompts import QUIZ_SYSTEM_PROMPT

class QuizAgent(BaseAgent):
    def __init__(self):
        super().__init__("quiz_agent")

    def generate(self, profile: dict, knowledge_points: list, difficulty: str = "intermediate", count: int = 5):
        prompt = QUIZ_SYSTEM_PROMPT.format(
            profile=str(profile),
            knowledge_points=", ".join(knowledge_points),
            difficulty=difficulty,
            count=count,
        )
        full = ""
        for chunk in self.call_llm_stream("你是一位专业题目设计专家。请严格按照JSON格式输出题目。", prompt):
            full += chunk
            yield chunk
        try:
            # 解析JSON
            if "```json" in full:
                full = full.split("```json")[1].split("```")[0].strip()
            elif "```" in full:
                full = full.split("```")[1].split("```")[0].strip()
            json.loads(full)  # 验证JSON
        except:
            pass
        return full

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        knowledge_points = state.get("knowledge_points", [])
        difficulty = state.get("difficulty", "intermediate")
        quiz_content = "".join(self.generate(profile, knowledge_points, difficulty))
        state["resources"].append({
            "type": "quiz",
            "title": f"{'、'.join(knowledge_points)} 练习题",
            "content": quiz_content,
            "generated_by": self.name,
        })
        return state
```

- [ ] **Step 3: 修改 resource.py 补充quiz生成**

在 `backend/app/api/resource.py` 的 `generate()` 函数中，把 `elif rt == "quiz"` 替换为：

```python
elif rt == "quiz":
    agent = QuizAgent()
    full = ""
    for chunk in agent.generate(
        {"knowledge_base": profile.knowledge_base, "cognitive_style": profile.cognitive_style,
         "weak_point_pref": profile.weak_point_pref},
        req.knowledge_points, req.difficulty,
    ):
        full += chunk
        yield await sse_event("content_chunk", {"agent": "quiz_agent", "chunk": chunk})
    resource = save_resource(db, user.id, "quiz",
        f"{'、'.join(req.knowledge_points)} 练习题", full,
        req.knowledge_points, req.difficulty, "quiz_agent")
    yield await sse_event("resource_ready", {"type": "quiz", "id": resource.id, "title": resource.title})
```

- [ ] **Step 4: 测试题库生成**

```bash
curl -X POST http://localhost:8000/api/resources/generate \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"knowledge_points":["CNN卷积神经网络"],"resource_types":["quiz"],"difficulty":"intermediate"}'
```

---

### Task 10: 代码实操Agent

**负责人:** B（成员B，Claude Code）
**依赖:** Task 8 完成

**Files:**
- Create: `backend/app/prompts/code_prompts.py`
- Create: `backend/app/agents/code_agent.py`
- Modify: `backend/app/api/resource.py` (补充code生成逻辑)

- [ ] **Step 1: 创建代码Prompt**

```python
CODE_SYSTEM_PROMPT = """你是一位专业的编程实践导师。根据学生画像和知识点生成可运行的代码实操案例。

要求：
1. 根据学生的知识基础选择合适的编程语言和框架
2. 代码必须有详细的中文注释
3. 包含：环境准备 → 核心代码 → 运行步骤 → 预期输出 → 延伸练习
4. 代码直接可运行
5. 附带常见错误和调试方法

学生画像：
{profile}

知识点：{knowledge_points}
难度：{difficulty}
"""
```

- [ ] **Step 2: 创建代码Agent (`backend/app/agents/code_agent.py`)**

```python
from app.agents.base import BaseAgent
from app.prompts.code_prompts import CODE_SYSTEM_PROMPT

class CodeAgent(BaseAgent):
    def __init__(self):
        super().__init__("code_agent")

    def generate(self, profile: dict, knowledge_points: list, difficulty: str = "intermediate"):
        prompt = CODE_SYSTEM_PROMPT.format(
            profile=str(profile),
            knowledge_points=", ".join(knowledge_points),
            difficulty=difficulty,
        )
        for chunk in self.call_llm_stream("你是一位专业编程导师。请生成可直接运行的代码案例。", prompt):
            yield chunk

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        knowledge_points = state.get("knowledge_points", [])
        difficulty = state.get("difficulty", "intermediate")
        code_content = "".join(self.generate(profile, knowledge_points, difficulty))
        state["resources"].append({
            "type": "code",
            "title": f"{'、'.join(knowledge_points)} 代码实操",
            "content": code_content,
            "generated_by": self.name,
        })
        return state
```

- [ ] **Step 3: 修改 resource.py 补充code生成逻辑**

在 `elif rt == "code"` 处添加类似 Task 9 Step 3 的代码生成逻辑，agent改为CodeAgent，type改为"code"。

---

### Task 11: 多模态资源Agent + 路径规划Agent

**负责人:** A（成员A，Claude Code）
**依赖:** Task 8-10 完成

**Files:**
- Create: `backend/app/prompts/multimodal_prompts.py`
- Create: `backend/app/agents/multimodal_agent.py`
- Create: `backend/app/prompts/path_prompts.py`
- Create: `backend/app/agents/path_agent.py`
- Create: `backend/app/schemas/path.py`
- Create: `backend/app/services/path_service.py`
- Create: `backend/app/api/path.py`

- [ ] **Step 1: 创建多模态Agent**

```python
from app.agents.base import BaseAgent
from app.prompts.multimodal_prompts import MULTIMODAL_SYSTEM_PROMPT
import json

class MultimodalAgent(BaseAgent):
    def __init__(self):
        super().__init__("multimodal_agent")

    def generate_mindmap(self, knowledge_points: list, doc_content: str = "") -> str:
        """生成思维导图的Markdown结构"""
        prompt = f"""基于以下知识文档，生成思维导图的Markdown层级结构（用于markmap渲染）。
每个节点要有清晰的知识层级。不要包含代码块标记，只输出纯Markdown层级。

知识文档：
{doc_content[:3000]}

知识点：{', '.join(knowledge_points)}

格式示例：
# 主题
## 子主题1
### 细节1.1
### 细节1.2
## 子主题2
"""
        return self.call_llm("只输出Markdown层级结构，不要任何解释。", prompt, temperature=0.5)

    def generate_video_script(self, knowledge_points: list, student_level: str) -> str:
        """生成教学视频脚本"""
        prompt = f"""为以下知识点生成一个2-3分钟的教学微视频脚本。包含画面描述和旁白文字。
知识点：{', '.join(knowledge_points)}
学生水平：{student_level}
"""
        return self.call_llm("你是教学视频编导。请生成带画面描述的脚本。", prompt)

    def run(self, state: dict) -> dict:
        knowledge_points = state.get("knowledge_points", [])
        doc_content = state.get("resources", [{}])[0].get("content", "") if state.get("resources") else ""
        profile = state.get("profile", {})
        mindmap = self.generate_mindmap(knowledge_points, doc_content)
        video_script = self.generate_video_script(knowledge_points, profile.get("knowledge_base", {}).get("level", "intermediate"))
        state["resources"].append({"type": "mindmap", "title": "思维导图", "content": mindmap, "generated_by": self.name})
        state["resources"].append({"type": "video", "title": "教学视频脚本", "content": video_script, "generated_by": self.name})
        return state
```

- [ ] **Step 2: 创建路径规划Agent**

```python
from app.agents.base import BaseAgent
from app.prompts.path_prompts import PATH_SYSTEM_PROMPT
import json

class PathAgent(BaseAgent):
    def __init__(self):
        super().__init__("path_agent")

    def plan(self, profile: dict, resources: list) -> dict:
        prompt = PATH_SYSTEM_PROMPT.format(
            profile=str(profile),
            resources=str([{"id": r.get("id"), "type": r.get("type"), "title": r.get("title")} for r in resources]),
        )
        result = self.call_llm("你是一位学习路径规划专家。请输出JSON格式的学习路径。", prompt, temperature=0.5)
        try:
            if "```json" in result:
                result = result.split("```json")[1].split("```")[0]
            elif "```" in result:
                result = result.split("```")[1].split("```")[0]
            return json.loads(result)
        except:
            return {"steps": []}

    def run(self, state: dict) -> dict:
        profile = state.get("profile", {})
        resources = state.get("resources", [])
        path = self.plan(profile, resources)
        state["learning_path"] = path
        return state
```

- [ ] **Step 3: 创建路径规划API `backend/app/api/path.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from fastapi.security import HTTPBearer
from app.database import get_db
from app.services.auth_service import get_current_user
from app.services.profile_service import get_or_create_profile
from app.services.resource_service import get_resources
from app.models.learning_path import LearningPath
from app.agents.path_agent import PathAgent
import json

router = APIRouter(prefix="/api/path", tags=["学习路径"])
security = HTTPBearer()

@router.post("/generate")
def generate_path(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    profile = get_or_create_profile(db, user.id)
    result = get_resources(db, user.id, page_size=100)
    resources = [{"id": r.id, "type": r.resource_type.value, "title": r.title} for r in result["items"]]

    agent = PathAgent()
    path_data = agent.plan({
        "knowledge_base": profile.knowledge_base,
        "learning_goal": profile.learning_goal,
        "learning_pace": profile.learning_pace,
    }, resources)

    lp = LearningPath(user_id=user.id, path_data=json.dumps(path_data, ensure_ascii=False), status="active", progress=0)
    db.add(lp)
    db.commit()
    db.refresh(lp)

    return {"code": 200, "data": {"id": lp.id, "path": path_data}, "message": "路径生成成功"}

@router.get("")
def get_path(token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    lp = db.query(LearningPath).filter(
        LearningPath.user_id == user.id, LearningPath.status == "active"
    ).order_by(LearningPath.created_at.desc()).first()
    if not lp:
        return {"code": 200, "data": None, "message": "暂无学习路径"}
    return {"code": 200, "data": {"id": lp.id, "path": lp.path_data, "progress": lp.progress}, "message": "ok"}

@router.put("/progress")
def update_progress(progress: float, token: str = Depends(security), db: Session = Depends(get_db)):
    user = get_current_user(db, token.credentials)
    lp = db.query(LearningPath).filter(
        LearningPath.user_id == user.id, LearningPath.status == "active"
    ).order_by(LearningPath.created_at.desc()).first()
    if lp:
        lp.progress = progress
        if progress >= 100:
            lp.status = "completed"
        db.commit()
    return {"code": 200, "message": "更新成功"}
```

---

### Task 12: 前端核心页面（并行开发）

**负责人:** B（Claude Code）+ C（Gemini CLI）并行
**依赖:** Task 7-11 API完成

**任务拆分：**

**B 负责（Claude Code）：** ⚠️ 调用 `frontend-design` Skill
- Dashboard (`frontend/src/pages/Dashboard.tsx`)
- Chat画像构建 (`frontend/src/pages/Chat.tsx`) — 含SSE流式对话
- Resources资源浏览 (`frontend/src/pages/Resources.tsx`)
- ResourceDetail资源详情 (`frontend/src/pages/ResourceDetail.tsx`) — 含Markdown渲染+代码高亮+题目交互

**C 负责（Gemini CLI）：**
- LearningPath学习路径 (`frontend/src/pages/LearningPath.tsx`) — Ant Design Steps
- Tutoring智能辅导 (`frontend/src/pages/Tutoring.tsx`) — SSE流式对话
- Evaluation学习评估 (`frontend/src/pages/Evaluation.tsx`) — Recharts图表
- 前端API服务层完善 (`frontend/src/services/profile.ts`, `resources.ts`, `path.ts`, `tutoring.ts`, `evaluation.ts`)
- 通用组件 (`ProfileRadar.tsx`, `AgentStatusPanel.tsx`, `ResourceCard.tsx`)

各页面核心要求按 DESIGN.md 第4段执行。

---

## 阶段3：打磨（A+B+C 并行，2-3天）

### Task 13: LangGraph编排器

**负责人:** A（Claude Code）
**依赖:** Task 8-11 Agent全部完成

- [ ] 实现 `backend/app/agents/orchestrator.py`
- 使用LangGraph StateGraph串联全部Agent
- 实现并行调度（文档/题库/代码并行 → 多模态 → 路径规划）

### Task 14: 智能辅导Agent

**负责人:** B（Claude Code）
**依赖:** Task 7 完成

- [ ] 创建 `backend/app/prompts/tutor_prompts.py`
- [ ] 创建 `backend/app/agents/tutor_agent.py`
- [ ] 创建 `backend/app/api/tutoring.py`
- 支持文字解答+图解说明引用

### Task 15: 学习评估模块

**负责人:** C（Gemini CLI）
**依赖:** Task 6 完成

- [ ] 创建 `backend/app/services/evaluation_service.py`
- [ ] 创建 `backend/app/api/evaluation.py`
- [ ] 实现学习行为追踪+评估报告生成

### Task 16: 内容安全 + 防幻觉

**负责人:** A（Claude Code）
- [ ] 创建 `backend/app/utils/content_filter.py`
- 在资源生成和辅导回答中插入安全过滤
- 对生成内容做基本事实性校验（关键术语、公式正确性检测）

### Task 17: 前端剩余页面 + 联调

**负责人:** B（Claude Code）+ C（Gemini CLI）
- [ ] B: 注册页面完善（密码规则实时校验+MySQL写入验证）
- [ ] C: Layout组件完善 + 路由守卫
- [ ] 全链路联调测试

---

## 阶段4：交付（A+B+C 并行，1-2天）

### Task 18: Docker Compose 部署

**负责人:** A（Claude Code）
- [ ] 创建根目录 `docker-compose.yml`
- [ ] 创建 `backend/Dockerfile`
- [ ] 创建 `frontend/Dockerfile`
- [ ] ⚠️ Docker数据目录配置到E盘项目目录

### Task 19: 比赛文档撰写

**负责人:** C（Gemini CLI）
- [ ] `docs/技术方案.md`
- [ ] `docs/开发说明书.md`
- [ ] `docs/测试说明书.md`
- [ ] `docs/部署说明书.md`

### Task 20: 演示视频 + PPT

**负责人:** 三人一起
- [ ] 演示PPT（A负责技术架构部分，B负责功能展示部分，C负责场景和效果部分）
- [ ] 7分钟演示视频录制

---

## 依赖关系图

```
Task1(后端骨架) ─┬─→ Task4(认证API) ─→ Task5(认证页面) ─→ Task12(前端页面)
                 ├─→ Task6(全量模型) ─→ Task7(画像Agent) ─┬─→ Task8(文档Agent) ─┬─→ Task11(多模态+路径)
                 │                                        ├─→ Task9(题库Agent)   │
                 │                                        └─→ Task10(代码Agent) ─┘
Task2(前端骨架) ─┤
                 │
Task3(数据库) ────┘

Task8+9+10+11 ─→ Task13(LangGraph编排) ─→ Task16(安全过滤) ─→ Task18(Docker)
Task7 ─→ Task14(辅导Agent)    ─┐
Task6 ─→ Task15(评估模块)     ─┤
                               ├─→ Task17(联调) ─→ Task19(文档) + Task20(视频)
Task12 ────────────────────────┘
```

---

## 完成检查清单

- [ ] 注册页面密码格式校验 + MySQL写入验证
- [ ] 登录/注册全流程可跑通
- [ ] 对话画像构建 ≥6维度 + 随学随新
- [ ] 文档生成Agent产出Markdown课程文档
- [ ] 题库Agent产出 ≥2种题型练习题
- [ ] 代码Agent产出可运行代码案例
- [ ] 多模态Agent产出思维导图+视频脚本
- [ ] 路径规划Agent产出学习路径
- [ ] 智能辅导Agent流式解答
- [ ] 学习评估报告生成
- [ ] 前端SSE流式展示
- [ ] Markdown渲染 + 代码高亮
- [ ] Agent协作状态可视化
- [ ] 内容安全过滤生效
- [ ] Docker Compose一键部署到E盘
- [ ] 比赛文档4份齐全
