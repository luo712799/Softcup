# 学习规划模块升级包 — 真实数据联动 + 智能笔记

> 基于 `Softwarecup_deploy.zip` 最终完整版的增量升级

---

## 改动概述

| 功能 | 改动前 | 改动后 |
|------|--------|--------|
| 能力时序曲线 | `random.randint(40,70)` 随机假数据，每次刷新结果不同 | 三表联合聚合（Behavior+Conversation+Resource）天级真实数据，6维→5维确定性加权映射，结果完全可复现 |
| 智能笔记 | 无 | LLM自动摘要 + 用户Markdown手写笔记，人机协作知识沉淀 |
| 新用户默认数据 | 页面显示"开始分析"空白状态 | 内置演示数据集，页面直接展示完整能力曲线，顶部黄色提示条引导获取真实分析 |

---

## 文件清单（3个文件）

```
learning_plan_upgrade/
├── README.md
├── backend/
│   └── app/
│       ├── agents/
│       │   └── plan_agent.py    ← 重写：移除random，新增三表聚合、天级时间线、LLM摘要
│       └── api/
│           └── plan.py          ← 新增：portrait数据传入、SmartNotes CRUD、SmartNote表模型
└── frontend/
    └── src/
        └── pages/
            └── LearningPlan.tsx ← 新增：智能笔记Tab、默认演示数据、单点→多点曲线
```

---

## 部署步骤

### 前提条件

- 已部署 `Softwarecup_deploy.zip` 完整版并能正常运行
- 后端：Python 3.10+ + 依赖已安装
- 前端：Node.js 18+ + npm 依赖已安装

### 第一步：备份原文件

```bash
cd E:\Softwarecup   # 你的项目根目录

# 备份（万一需要回滚）
copy backend\app\agents\plan_agent.py backend\app\agents\plan_agent.py.bak
copy backend\app\api\plan.py backend\app\api\plan.py.bak
copy frontend\src\pages\LearningPlan.tsx frontend\src\pages\LearningPlan.tsx.bak
```

### 第二步：覆盖新文件

将 `learning_plan_upgrade` 包中的3个文件复制到项目对应位置：

```
learning_plan_upgrade/backend/app/agents/plan_agent.py
    → E:\Softwarecup\backend\app\agents\plan_agent.py

learning_plan_upgrade/backend/app/api/plan.py
    → E:\Softwarecup\backend\app\api\plan.py

learning_plan_upgrade/frontend/src/pages/LearningPlan.tsx
    → E:\Softwarecup\frontend\src\pages\LearningPlan.tsx
```

### 第三步：清除缓存并重启

```bash
# 1. 清除 Python 缓存
cd E:\Softwarecup\backend
# Windows PowerShell:
Get-ChildItem -Recurse -Directory -Filter "__pycache__" | Remove-Item -Recurse -Force

# 2. 重启后端（自动创建 smart_notes 表）
taskkill /f /im python.exe
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 3. 重启前端
taskkill /f /im node.exe
cd E:\Softwarecup\frontend
npm run dev -- --host 0.0.0.0 --port 5173
```

### 第四步：验证

1. 登录系统（任意账号）
2. 打开 http://localhost:5173/app/plan
3. 确认页面直接展示5维能力曲线（而非"开始分析"空白状态）
4. 切换到 **「智能笔记」** Tab
5. 点击 **「生成摘要」** 按钮，等待AI自动分析
6. 在右侧编辑器输入 Markdown 笔记，点击 **「保存」**
7. 点击顶部 **「获取真实分析」** 按钮刷新曲线
8. 检查后端日志确认 `smart_notes` 表已自动创建

---

## 新增API端点

| 方法 | 端点 | 说明 |
|------|------|------|
| GET | `/api/plan/notes` | 获取当前用户的智能笔记 |
| POST | `/api/plan/notes` | 保存用户手写笔记 `{"user_notes":"..."}` |
| POST | `/api/plan/notes/summary` | LLM自动生成系统摘要 |

---

## 新增数据库表

`smart_notes` 表由 SQLAlchemy 自动创建（首次请求 `/api/plan/*` 时）：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INTEGER | 主键 |
| user_id | INTEGER | 外键→users.id |
| system_summary | TEXT | LLM自动生成的摘要 |
| knowledge_points | TEXT | JSON：核心知识点清单 |
| weak_points | TEXT | JSON：薄弱项清单 |
| suggestions | TEXT | JSON：学习建议 |
| user_notes | TEXT | 用户Markdown手写笔记 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

---

## 依赖关系

升级包仅修改3个文件，**不引入任何新依赖**：

- `plan_agent.py` 依赖：`openai`, `app.config`（DeepSeek API配置），`app.models.behavior`，`app.models.conversation`，`app.models.resource`
- `plan.py` 依赖：`app.database`（Base, get_db），`app.services.*`（已有的服务层），`app.api.portrait`（import compute_portrait）
- `LearningPlan.tsx` 依赖：`react-markdown`, `antd`, `recharts`（均在项目原有package.json中）

> **重要**：如果 `plan.py` 中 `from app.api.portrait import compute_portrait` 导入失败，检查 `Softwarecup_deploy` 包的 `backend/app/api/portrait.py` 文件是否存在且包含 `compute_portrait` 函数。

---

## 回滚方案

如果升级后出现问题：

```bash
copy backend\app\agents\plan_agent.py.bak backend\app\agents\plan_agent.py /Y
copy backend\app\api\plan.py.bak backend\app\api\plan.py /Y
copy frontend\src\pages\LearningPlan.tsx.bak frontend\src\pages\LearningPlan.tsx /Y

# 清除缓存并重启
taskkill /f /im python.exe
taskkill /f /im node.exe
# ... 重启前后端
```

---

*打包时间：2026-07-18*
