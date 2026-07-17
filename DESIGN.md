# 个性化资源生成与学习多智能体系统 — 系统设计文档

> 第十五届"中国软件杯"大学生软件设计大赛 A3 赛题
> 版本：v1.0 | 日期：2026-06-02

---

## 1. 多智能体架构设计

### 1.1 系统架构总览

```
                          ┌──────────────────────┐
                          │     前端 React        │
                          │   SSE 流式对话界面     │
                          └──────────┬───────────┘
                                     │ HTTP + SSE
                                     ▼
                          ┌──────────────────────┐
                          │   API Gateway        │
                          │   FastAPI 路由层      │
                          └──────────┬───────────┘
                                     │
                                     ▼
                    ┌────────────────────────────────┐
                    │      Agent Orchestrator        │
                    │       (LangGraph 编排)          │
                    │  ┌─────────────────────────┐   │
                    │  │  工作流引擎              │   │
                    │  │  ┌─────┐ ┌─────┐ ┌─────┐│   │
                    │  │  │画像 │→│文档 │→│题库 ││   │
                    │  │  │Agent│ │Agent│ │Agent││   │
                    │  │  └─────┘ └─────┘ └─────┘│   │
                    │  │  ┌─────┐ ┌─────┐ ┌─────┐│   │
                    │  │  │多模态│→│代码 │→│路径 ││   │
                    │  │  │Agent │ │Agent│ │Agent││   │
                    │  │  └─────┘ └─────┘ └─────┘│   │
                    │  │         ┌─────┐          │   │
                    │  │         │辅导 │          │   │
                    │  │         │Agent│          │   │
                    │  │         └─────┘          │   │
                    │  └─────────────────────────┘   │
                    └────────────────────────────────┘
                                     │
                          ┌──────────┼───────────┐
                          ▼          ▼           ▼
                    ┌─────────┐ ┌─────────┐ ┌─────────┐
                    │  MySQL  │ │ChromaDB │ │ Redis   │
                    │用户/画像│ │向量检索  │ │缓存/会话│
                    │资源/路径│ │知识库   │ │任务队列 │
                    └─────────┘ └─────────┘ └─────────┘
```

### 1.2 七个专业 Agent

| # | Agent | 触发时机 | 输入 | 输出 |
|---|-------|---------|------|------|
| 1 | 画像构建Agent | 首次对话+每次学习后更新 | 对话历史、学习行为 | 6维画像JSON |
| 2 | 文档生成Agent | 画像构建完成后 | 画像+知识点 | Markdown课程文档 |
| 3 | 题库生成Agent | 文档生成后 | 画像+知识点+难度要求 | 结构化题目JSON |
| 4 | 多模态资源Agent | 文档生成后 | 知识点+资源类型 | 思维导图/视频脚本/配图 |
| 5 | 代码实操Agent | 文档生成后 | 知识点+画像(代码水平) | 代码+注释+运行说明 |
| 6 | 路径规划Agent | 所有资源生成后 | 画像+全部资源 | 学习路径JSON |
| 7 | 智能辅导Agent | 学生主动提问时 | 问题+画像+相关资源 | Markdown+图解链接 |

### 1.3 Agent 协作流程

```
学生对话 ──→ 画像Agent(抽取特征) ──→ 画像存入MySQL
                                         │
                    ┌────────────────────┼────────────────────┐
                    ▼                    ▼                    ▼
             文档Agent              题库Agent            代码Agent
             生成课程文档           生成练习题目          生成实操案例
                    │                    │                    │
                    ▼                    ▼                    ▼
              多模态Agent ──→ 思维导图+视频脚本+配图
                    │
                    ▼
              路径Agent ──→ 整合资源 → 规划学习路径 → 推送
                    │
                    ▼
              辅导Agent ←── 学生提问时响应(旁路)
```

### 1.4 关键设计决策

- **编排方式**：LangGraph StateGraph，共享状态在Agent间传递
- **并行/串行**：文档、题库、代码三个Agent并行生成；多模态Agent依赖文档Agent结果串行
- **画像更新**：每次学习行为触发增量更新（非全量重建）

---

## 2. 数据模型设计

### 2.1 用户表 `users`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT AUTO_INCREMENT PK | 主键 |
| username | VARCHAR(50) UNIQUE | 用户名 |
| email | VARCHAR(100) UNIQUE | 邮箱 |
| password_hash | VARCHAR(255) | bcrypt加密密码 |
| role | ENUM('student','admin') | 角色，默认student |
| created_at | DATETIME | 注册时间 |
| updated_at | DATETIME | 更新时间 |

### 2.2 学生画像表 `student_profiles`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT AUTO_INCREMENT PK | 主键 |
| user_id | INT FK→users | 关联用户 |
| knowledge_base | JSON | 知识基础：{已掌握:[],薄弱:[]} |
| cognitive_style | VARCHAR(50) | 认知风格：视觉型/听觉型/动手型/阅读型 |
| weak_point_pref | JSON | 易错点偏好：{章节:[],题型:[],模式:""} |
| learning_goal | TEXT | 学习目标：{短期:[],中期:[],长期:""} |
| learning_pace | VARCHAR(30) | 学习节奏：快速/正常/细致 |
| major_background | JSON | 专业背景：{专业,年级,已修课程:[]} |
| profile_version | INT | 画像版本号（随学随新递增） |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 2.3 学习资源表 `resources`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT AUTO_INCREMENT PK | 主键 |
| user_id | INT FK→users | 所属学生 |
| resource_type | ENUM('doc','mindmap','quiz','video','code','reading') | 资源类型 |
| title | VARCHAR(200) | 资源标题 |
| content | LONGTEXT | 内容（Markdown/JSON） |
| file_url | VARCHAR(500) | 文件链接（视频/图片） |
| knowledge_points | JSON | 关联知识点：[{name,权重}] |
| difficulty | ENUM('beginner','intermediate','advanced') | 难度 |
| generated_by | VARCHAR(50) | 生成Agent名称 |
| quality_score | FLOAT | 质量自评分0-100 |
| created_at | DATETIME | 生成时间 |

### 2.4 学习路径表 `learning_paths`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT AUTO_INCREMENT PK | 主键 |
| user_id | INT FK→users | 所属学生 |
| path_data | JSON | 路径JSON：{steps:[{order,resource_id,reason,duration}]} |
| status | ENUM('active','completed','archived') | 状态 |
| progress | FLOAT | 完成进度0-100 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 2.5 学习行为表 `learning_behaviors`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT AUTO_INCREMENT PK | 主键 |
| user_id | INT FK→users | 关联学生 |
| behavior_type | ENUM('view_resource','complete_quiz','ask_question','view_video','complete_code') | 行为类型 |
| resource_id | INT FK→resources | 关联资源 |
| duration_seconds | INT | 学习时长 |
| quiz_score | FLOAT | 答题得分（如有） |
| feedback | ENUM('too_easy','appropriate','too_hard') | 难度反馈 |
| created_at | DATETIME | 记录时间 |

### 2.6 对话历史表 `conversations`

| 字段 | 类型 | 说明 |
|------|------|------|
| id | INT AUTO_INCREMENT PK | 主键 |
| user_id | INT FK→users | 关联学生 |
| role | ENUM('user','agent','system') | 消息角色 |
| agent_name | VARCHAR(50) | 发送的Agent名 |
| content | TEXT | 消息内容 |
| metadata | JSON | 附加信息（画像更新标记等） |
| created_at | DATETIME | 消息时间 |

### 2.7 表关系

```
users ──1:1── student_profiles
users ──1:N── resources
users ──1:N── learning_paths
users ──1:N── learning_behaviors
users ──1:N── conversations
resources ──1:N── learning_behaviors
```

---

## 3. API 接口设计

### 3.1 认证模块 `/api/auth`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/register` | 注册 |
| POST | `/api/auth/login` | 登录 |
| GET | `/api/auth/me` | 获取当前用户信息 |

**注册请求体**：
```json
{
  "username": "string, 3-20位",
  "email": "string, 合法邮箱",
  "password": "string, 8-32位, 含大小写字母+数字+特殊字符≥3种"
}
```

### 3.2 画像模块 `/api/profile`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/profile/chat` | 对话式画像构建（SSE流式返回） |
| GET | `/api/profile` | 获取当前画像 |
| GET | `/api/profile/version` | 获取画像更新历史 |

### 3.3 资源生成模块 `/api/resources`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/resources/generate` | 触发多Agent资源生成（SSE流式返回进度） |
| GET | `/api/resources` | 获取已生成资源列表（支持type/difficulty筛选） |
| GET | `/api/resources/{id}` | 获取单个资源详情 |
| DELETE | `/api/resources/{id}` | 删除资源 |

**生成请求体**：
```json
{
  "knowledge_points": ["CNN卷积层", "反向传播"],
  "resource_types": ["doc","quiz","code"],
  "difficulty": "intermediate"
}
```

### 3.4 学习路径模块 `/api/path`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/path/generate` | 生成/刷新学习路径 |
| GET | `/api/path` | 获取当前学习路径 |
| PUT | `/api/path/progress` | 更新学习进度 |

### 3.5 智能辅导模块 `/api/tutoring`

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/tutoring/ask` | 提问（SSE流式返回解答） |
| GET | `/api/tutoring/history` | 获取提问历史 |

### 3.6 学习评估模块 `/api/evaluation`

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/evaluation/report` | 获取学习评估报告 |
| POST | `/api/evaluation/track` | 记录学习行为 |

### 3.7 统一响应格式

```json
{
  "code": 200,
  "data": {},
  "message": "ok"
}
```

### 3.8 SSE 流式格式

```
data: {"type": "agent_status", "agent": "doc_agent", "status": "generating"}
data: {"type": "content_chunk", "agent": "doc_agent", "chunk": "## 1. 卷积层概述\n"}
data: {"type": "agent_status", "agent": "doc_agent", "status": "completed"}
data: {"type": "done", "resource_id": 42}
```

---

## 4. 前端页面设计

### 4.1 路由结构

```
/login          → 登录页
/register       → 注册页
/dashboard      → 学习仪表盘（首页）
/chat           → 对话画像构建
/resources      → 资源浏览
/resources/:id  → 资源详情
/path           → 学习路径
/tutoring       → 智能辅导
/evaluation     → 学习评估
```

### 4.2 各页面设计

**登录页 `/login`**：居中卡片布局，左侧品牌区（slogan+插图），右侧登录表单，底部注册链接

**注册页 `/register`**：表单含用户名+邮箱+密码+确认密码，密码格式实时校验提示（≥3种字符类型，8-32位），注册成功写入MySQL

**学习仪表盘 `/dashboard`**：画像6维雷达图 + 最近资源横向滚动卡片 + 学习路径进度条 + 侧边导航

**对话画像构建 `/chat`**：左侧对话区（SSE流式）+ 右侧实时画像6维面板 + 画像变化diff展示

**资源浏览 `/resources`**：类型/难度/知识点筛选 + 资源卡片网格 + 生成新资源触发SSE进度

**资源详情 `/resources/:id`**：Markdown渲染 + 思维导图交互 + 题目批改 + 视频播放 + 相关推荐

**学习路径 `/path`**：Ant Design Steps时间线 + 每步含资源标题/理由/时长/状态

**智能辅导 `/tutoring`**：对话界面 + 图片上传 + SSE流式回答 + 相关资源引用

**学习评估 `/evaluation`**：6维雷达图 + 学习时长统计 + 正确率曲线 + AI建议卡片

### 4.3 全局要求

- ⚠️ 所有页面创建美化必须调用 `frontend-design` Skill
- 左侧导航栏 + 顶部用户头像下拉
- 响应式设计 ≥1366px
- 统一使用 Ant Design 组件库

---

## 5. 非功能性需求

### 5.1 性能与体验
- 核心功能响应时间合理
- 多模态资源生成提供 SSE 流式输出 + 进度追踪
- 避免长时间白屏

### 5.2 内容安全
- 防幻觉机制：生成内容事实性校验
- 内容安全过滤：无敏感违规信息

### 5.3 部署要求
- ⚠️ 所有依赖和配置安装到 E 盘项目目录
- Docker WSL 数据存放到 E 盘项目目录
- 支持 Docker Compose 一键部署

### 5.4 技术约束
- 优先使用科大讯飞相关工具（星火API、SeeDance等）
- AI生成代码需注释标注来源
- 提交文档中说明使用的AI Coding工具
