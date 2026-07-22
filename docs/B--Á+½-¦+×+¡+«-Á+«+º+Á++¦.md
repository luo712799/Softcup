# B 的执行指令 — 前端 + 文档/代码/辅导Agent

> 你的工具：Claude Code
> 项目路径：`e:\罗政轩学杂\Claude仓库\Softwarecup`
> 后端API已完成，以下是你的任务线

---

## 执行前准备

```bash
cd e:\罗政轩学杂\Claude仓库\Softwarecup
```

---

## Task 2: 前端项目初始化（独立，无依赖）

### 创建前端项目

```bash
npm create vite@latest frontend -- --template react-ts
cd frontend
npm install
npm install react-router-dom antd @ant-design/icons zustand react-markdown react-syntax-highlighter recharts markmap-view axios
npm install -D @types/react-syntax-highlighter
```

### 替换 vite.config.ts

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

### 创建 `src/services/api.ts`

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

### 创建 `src/services/auth.ts`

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

### 创建 `src/store/authStore.ts`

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

### 创建 `src/App.tsx` 和路由

用 Ant Design 的 `ConfigProvider` 包裹，设主题色 `#6c5ce7`。路由包含：
```
/login  /register  /  /chat  /resources  /resources/:id  /path  /tutoring  /evaluation
```

### 验证

```bash
npm run dev
# 打开 http://localhost:5173 不报错即可
```

---

## Task 5: 认证页面（依赖 Task 2 + 后端 Task 4）

⚠️ **重要：创建页面时调用 `frontend-design` Skill**

### 登录页 `/login`

后端接口：`POST /api/auth/login`
请求体：`{"username": "string", "password": "string"}`
响应：`{"code": 200, "data": {"token": "...", "username": "...", "role": "student"}, "message": "登录成功"}`

要求：
- 左侧品牌区（名称+标语），右侧登录表单
- 调用 `authAPI.login()`，成功后 `authStore.login()` + `navigate('/')`
- 失败提示"用户名或密码错误"

### 注册页 `/register`

后端接口：`POST /api/auth/register`
请求体：`{"username": "3-20位", "email": "合法邮箱", "password": "8-32位, 含大小写+数字+特殊字符≥3种"}`
响应：`{"code": 200, "data": {"id": 1, "username": "test"}, "message": "注册成功"}`

要求：
- 密码实时校验（大写/小写/数字/特殊字符 四选三，绿色打勾）
- 注册成功后提示"注册成功，即将跳转登录页"→跳转 /login
- ⚠️ 验证注册信息写入MySQL：检查返回值中有 user id

### 主布局 `Layout.tsx`

要求：
- 左侧导航（Ant Design Menu）：仪表盘/画像构建/学习资源/学习路径/智能辅导/学习评估
- 顶部栏：用户名+退出
- 未登录重定向到 `/login`

---

## Task 8: 文档生成Agent

### 创建 `backend/app/prompts/doc_prompts.py`

参照已有的 `quiz_prompts.py` 模式。Prompt需包含：学生画像、知识点列表、难度，要求生成Markdown课程文档。

### 创建 `backend/app/agents/doc_agent.py`

继承 `BaseAgent`（在 `app/agents/base.py`），参照 `QuizAgent` 模式：
- `generate(profile, knowledge_points, difficulty)` → 流式yield
- `run(state)` → 返回 state

### 集成到 resource API

编辑 `backend/app/api/resource.py`，找到 `elif rt == "doc"` 的占位代码块（大约第55行），替换为实际调用 DocAgent 的代码。参照 quiz 的实现模式。

---

## Task 10: 代码实操Agent

同 Task 8 模式：
- 创建 `backend/app/prompts/code_prompts.py`
- 创建 `backend/app/agents/code_agent.py`
- 编辑 `resource.py` 替换 `elif rt == "code"` 占位

---

## Task 12: 前端核心页面（调 `frontend-design` Skill）

完成后端 API 后，创建以下页面。每个页面先 `fetch` 对应API获取数据结构，再渲染。

| 页面 | API | 关键组件 |
|------|-----|---------|
| Dashboard `/` | `GET /api/profile`, `GET /api/resources`, `GET /api/path` | 雷达图(recharts)+资源卡片+进度条 |
| Chat `/chat` | `POST /api/profile/chat` (SSE流式) | EventSource接收SSE+对话界面+画像面板 |
| Resources `/resources` | `GET /api/resources` | 筛选栏+卡片网格 |
| ResourceDetail `/resources/:id` | `GET /api/resources/{id}` | react-markdown+代码高亮+markmap+题目交互 |
| LearningPath `/path` | `GET /api/path` | Ant Design Steps时间线 |
| Tutoring `/tutoring` | `POST /api/tutoring/ask` (SSE) | 对话界面+Markdown渲染 |
| Evaluation `/evaluation` | `GET /api/evaluation/report` | 雷达图+统计图表 |

---

## Task 14: 智能辅导Agent

- 创建 `backend/app/prompts/tutor_prompts.py`
- 创建 `backend/app/agents/tutor_agent.py`（继承BaseAgent）
- 创建 `backend/app/api/tutoring.py`（SSE流式问答）
- 注册router到 `main.py`

---

## 关键提醒

1. ⚠️ **所有前端页面创建必须调 `frontend-design` Skill**
2. Agent开发参照 `QuizAgent` 的模式，不要重新造轮子
3. 修改 `resource.py` 前**先读文件**找到占位代码块的确切位置
4. 每完成一个Task提交代码，A做Review
