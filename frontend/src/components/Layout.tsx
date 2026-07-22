import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Layout as AntLayout, Menu, Avatar, Dropdown, Typography, Badge } from 'antd';
import {
  DashboardOutlined,
  CommentOutlined,
  BookOutlined,
  NodeIndexOutlined,
  RobotOutlined,
  BarChartOutlined,
  RocketOutlined,
  UserOutlined,
  LogoutOutlined,
  BulbOutlined,
  ThunderboltOutlined, TeamOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../store/authStore';

const { Sider, Header, Content } = AntLayout;
const { Text } = Typography;

const APP = '/app';
const menuItems = [
  { key: `${APP}/dashboard`, icon: <DashboardOutlined />, label: '学习仪表盘' },
  { key: `${APP}/chat`, icon: <CommentOutlined />, label: '画像构建' },
  { key: `${APP}/resources`, icon: <BookOutlined />, label: '学习资源' },
  { key: `${APP}/path`, icon: <NodeIndexOutlined />, label: '学习路径' },
  { key: `${APP}/tutoring`, icon: <RobotOutlined />, label: '智能辅导' },
  { key: `${APP}/evaluation`, icon: <BarChartOutlined />, label: '学习评估' },
  { key: `${APP}/plan`, icon: <RocketOutlined />, label: '学习规划' },
];

const cssVars = `
  :root {
    --primary: #6c5ce7;
    --primary-light: #a29bfe;
    --primary-dark: #4a3db5;
    --accent: #f59e0b;
    --accent-light: #fbbf24;
    --sidebar-bg: #0f0a1a;
    --sidebar-bg2: #1a1230;
    --surface: #fdfcfa;
    --surface-alt: #f7f5f0;
    --text-primary: #1e1b2e;
    --text-secondary: #59557a;
    --border-subtle: #e8e5f0;
    --shadow-sm: 0 1px 3px rgba(108,92,231,0.06), 0 1px 2px rgba(108,92,231,0.04);
    --shadow-md: 0 4px 16px rgba(108,92,231,0.08), 0 2px 6px rgba(0,0,0,0.04);
    --shadow-lg: 0 12px 40px rgba(108,92,231,0.12), 0 4px 12px rgba(0,0,0,0.06);
    --radius-sm: 8px;
    --radius-md: 12px;
    --radius-lg: 16px;
    --radius-xl: 20px;
  }
`;

// Inject CSS variables if not already present
if (typeof document !== 'undefined' && !document.getElementById('app-css-vars')) {
  const style = document.createElement('style');
  style.id = 'app-css-vars';
  style.textContent = cssVars;
  document.head.appendChild(style);
}

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, role, logout } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // 按角色构建菜单
  const fullMenu = [...menuItems];
  if (role === 'teacher') {
    fullMenu.push({ key: `${APP}/teacher`, icon: <TeamOutlined />, label: '教师看板' });
  }

  useEffect(() => {
    setMounted(true);
  }, []);

  // 学习时长跟踪：每次挂载从0开始计时，按实际流逝上报
  useEffect(() => {
    const mountTime = Date.now();
    let lastReport = 0;

    const reportTime = () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      const now = Date.now();
      const totalElapsed = Math.floor((now - mountTime) / 1000);
      const delta = totalElapsed - lastReport;
      if (delta < 10) return;
      lastReport = totalElapsed;
      fetch(`/api/evaluation/track?behavior_type=study_session&duration_seconds=${delta}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    };

    const timer = setInterval(reportTime, 30000);
    return () => {
      clearInterval(timer);
      reportTime();
    };
  }, []);

  const token = localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const userMenuItems = [
    { key: 'profile', icon: <UserOutlined />, label: username || '用户' },
    { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', onClick: handleLogout },
  ];

  // selectedKey: resolve /app/xxx → /app/xxx; default to /app/dashboard
  const pathname = location.pathname;
  const selectedKey = pathname.startsWith(APP) ? pathname : `${APP}/dashboard`;

  return (
    <AntLayout style={{ height: '100vh', overflow: 'hidden' }}>
      {/* Skip to main content — a11y */}
      <a href="#main-content" className="skip-link" aria-label="跳到主内容">
        跳到主内容
      </a>

      {/* Sidebar */}
      <Sider
        width={230}
        style={{
          background: 'linear-gradient(180deg, #0f0a1a 0%, #1a1230 40%, #15102a 100%)',
          borderRight: '1px solid rgba(108,92,231,0.12)',
          overflow: 'hidden',
        }}
      >
        {/* Logo Area */}
        <div style={{
          padding: '24px 20px',
          display: 'flex', alignItems: 'center', gap: 12,
          borderBottom: '1px solid rgba(108,92,231,0.15)',
          cursor: 'pointer',
        }} onClick={() => navigate(`${APP}/dashboard`)}>
          <div style={{
            width: 40, height: 40, borderRadius: '50%', overflow: 'hidden',
            flexShrink: 0,
          }}>
            <img src="/logo.png" alt="智程" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <span style={{
              fontSize: 22, fontWeight: 400, letterSpacing: '0.1em', color: '#fff', display: 'block',
              fontFamily: '"STXingkai","KaiTi","STKaiti","FangSong","Microsoft YaHei",serif',
            }}>智程</span>
            <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11 }}>多智能体协作平台</Text>
          </div>
        </div>

        {/* Navigation Menu */}
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          onClick={({ key }) => navigate(key)}
          items={fullMenu}
          style={{ background: 'transparent', marginTop: 8, borderRight: 0, padding: '0 8px' }}
        />
      </Sider>

      {/* Main Content Area */}
      <AntLayout style={{ background: '#fdfcfa' }}>
        {/* Top Header */}
        <Header
          style={{
            background: 'rgba(253,252,250,0.85)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            padding: '0 28px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #e8e5f0',
            height: 56,
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          {/* Left side - page context */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#52c41a',
                boxShadow: '0 0 8px rgba(82,196,26,0.5)',
              }}
            />
            <Text style={{ color: '#59557a', fontSize: 13 }}>
              系统运行中 · 7个Agent就绪
            </Text>
          </div>

          {/* Right side - user */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {/* Notification badge */}
            <Badge dot offset={[-2, 2]} color="#6c5ce7">
              <div
                role="button"
                tabIndex={0}
                aria-label="通知中心"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: '#f7f5f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'background 0.25s, transform 0.25s, box-shadow 0.25s, border-color 0.25s',
                  border: '1px solid #e8e5f0',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#f0edf8';
                  e.currentTarget.style.borderColor = '#6c5ce7';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#f7f5f0';
                  e.currentTarget.style.borderColor = '#e8e5f0';
                }}
              >
                <BulbOutlined style={{ color: '#6c5ce7', fontSize: 16 }} />
              </div>
            </Badge>

            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <div
                style={{
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '4px 12px 4px 4px',
                  borderRadius: 28,
                  transition: 'background 0.25s, transform 0.25s, box-shadow 0.25s, border-color 0.25s',
                  border: '1px solid transparent',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#f7f5f0';
                  e.currentTarget.style.borderColor = '#e8e5f0';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.borderColor = 'transparent';
                }}
              >
                <Avatar
                  size={34}
                  icon={<UserOutlined />}
                  style={{
                    backgroundColor: 'linear-gradient(135deg, #6c5ce7, #a29bfe)',
                    boxShadow: '0 2px 8px rgba(108,92,231,0.2)',
                  }}
                />
                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', lineHeight: 1.2 }}>
                    {username || '用户'}
                  </Text>
                  <Text style={{ fontSize: 10, color: '#59557a' }}>{role === 'teacher' ? '老师' : '学生'}</Text>
                </div>
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* Page Content */}
        <Content id="main-content" style={{ flex: 1, margin: '24px 28px', overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', position: 'relative' }}>
          <div
            style={{
              flex: 1, minHeight: 0,
              opacity: mounted ? 1 : 0,
              transform: mounted ? 'translateY(0)' : 'translateY(8px)',
              transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1) 0.15s',
            }}
          >
            <Outlet />
          </div>
        </Content>
      </AntLayout>

    </AntLayout>
  );
}
