import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Spin, Result, Button } from 'antd';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Layout = lazy(() => import('./components/Layout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Chat = lazy(() => import('./pages/Chat'));
const Resources = lazy(() => import('./pages/Resources'));
const ResourceDetail = lazy(() => import('./pages/ResourceDetail'));
const VideoViewer = lazy(() => import('./pages/VideoViewer'));
const LearningPath = lazy(() => import('./pages/LearningPath'));
const Tutoring = lazy(() => import('./pages/Tutoring'));
const Evaluation = lazy(() => import('./pages/Evaluation'));
const LearningPlan = lazy(() => import('./pages/LearningPlan'));
const TeacherDashboard = lazy(() => import('./pages/TeacherDashboard'));

const spin = { display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 };
const L = (C: React.LazyExoticComponent<() => JSX.Element>) => (
  <Suspense fallback={<div style={spin}><Spin size="large" /></div>}><C /></Suspense>
);

// 404 页面
function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a1a' }}>
      <Result
        status="404"
        title={<span style={{ color: '#fff' }}>页面未找到</span>}
        subTitle={<span style={{ color: 'rgba(255,255,255,0.45)' }}>请检查链接是否正确，或返回首页</span>}
        extra={
          <a href="/" style={{
            display: 'inline-block', padding: '10px 28px', borderRadius: 24,
            background: 'linear-gradient(135deg,#6c5ce7,#a78bfa)', color: '#fff',
            fontWeight: 600, textDecoration: 'none',
          }}>返回首页</a>
        }
      />
    </div>
  );
}

const router = createBrowserRouter([
  // ---- Landing (public) ----
  { path: '/', element: L(Home) },
  { path: '/login', element: L(Login) },
  { path: '/register', element: L(Register) },

  // ---- Backward-compatible redirects (old paths → new /app paths) ----
  { path: '/dashboard', element: <Navigate to="/app/dashboard" replace /> },
  { path: '/chat', element: <Navigate to="/app/chat" replace /> },
  { path: '/resources', element: <Navigate to="/app/resources" replace /> },
  { path: '/path', element: <Navigate to="/app/path" replace /> },
  { path: '/tutoring', element: <Navigate to="/app/tutoring" replace /> },
  { path: '/evaluation', element: <Navigate to="/app/evaluation" replace /> },
  { path: '/plan', element: <Navigate to="/app/plan" replace /> },

  // ---- App (authenticated) ----
  {
    path: '/app',
    element: L(Layout),
    children: [
      { index: true, element: <Navigate to="/app/dashboard" replace /> },
      { path: 'dashboard', element: L(Dashboard) },
      { path: 'chat', element: L(Chat) },
      { path: 'resources', element: L(Resources) },
      { path: 'resources/:id', element: L(ResourceDetail) },
      { path: 'resources/group/:groupId', element: L(ResourceDetail) },
      { path: 'resources/video/:groupId', element: L(VideoViewer) },
      { path: 'path', element: L(LearningPath) },
      { path: 'tutoring', element: L(Tutoring) },
      { path: 'evaluation', element: L(Evaluation) },
      { path: 'plan', element: L(LearningPlan) },
      { path: 'teacher', element: L(TeacherDashboard) },
    ],
  },

  // ---- 404 catch-all ----
  { path: '*', element: <NotFound /> },
]);

export default router;
