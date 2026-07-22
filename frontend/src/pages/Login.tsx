import { useState } from 'react';
import { useNavigate, Link, Navigate } from 'react-router-dom';
import { Form, Input, Button, Card, Typography, message } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { authAPI } from '../services/auth';
import { useAuthStore } from '../store/authStore';
import Starfield from '../components/Starfield';

const { Text } = Typography;

export default function Login() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const authStore = useAuthStore();

  if (localStorage.getItem('token')) {
    return <Navigate to="/app" replace />;
  }

  const onFinish = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const res = await authAPI.login(values);
      const { token, username, role } = res.data.data;
      authStore.login(token, username, role);
      message.success('登录成功');
      navigate(role === 'teacher' ? '/app/teacher' : '/app');
    } catch (err: any) {
      message.error(err.response?.data?.message || '用户名或密码错误');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      <Starfield />

      <Card
        style={{
          width: 420,
          borderRadius: 20,
          background: 'rgba(20,18,40,0.85)',
          backdropFilter: 'blur(20px)',
          border: '1px solid rgba(108,92,231,0.2)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.4)',
          position: 'relative',
          zIndex: 1,
        }}
        styles={{ body: { padding: '40px 36px' } }}
      >
        {/* Logo + Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <img src="/logo.png" alt="智程" style={{ height: 56, width: 56, borderRadius: 14, marginBottom: 14 }} />
          <span style={{ fontFamily: '"STXingkai","华文行楷","KaiTi",serif', fontSize: 38, color: '#fff', display: 'block', lineHeight: 1.1, marginBottom: 6 }}>
            智程
          </span>
          <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
            Smart Learning Starts Here
          </Text>
        </div>

        {/* Decorative divider */}
        <div style={{ width: 40, height: 3, borderRadius: 2, background: 'linear-gradient(90deg, #6c5ce7, #a78bfa)', margin: '0 auto 24px' }} />

        <Form layout="vertical" size="large" onFinish={onFinish} autoComplete="off">
          <Form.Item name="username" rules={[{ required: true, message: '请输入用户名' }]}>
            <Input
              prefix={<UserOutlined />}
              placeholder="用户名"
              autoComplete="username"
              className="dark-input"
            />
          </Form.Item>

          <Form.Item name="password" rules={[{ required: true, message: '请输入密码' }]}>
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="密码"
              autoComplete="current-password"
              className="dark-input"
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 12 }}>
            <Button type="primary" htmlType="submit" loading={loading} block
              style={{
                height: 48, fontSize: 16, fontWeight: 600, borderRadius: 10,
                background: 'linear-gradient(135deg, #6c5ce7, #a78bfa)', border: 'none',
                boxShadow: '0 4px 16px rgba(108,92,231,0.3)',
              }}>
              登 录
            </Button>
          </Form.Item>

          <div style={{ textAlign: 'center' }}>
            <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
              还没有账号？{' '}
              <Link to="/register" style={{ color: '#a78bfa', fontWeight: 600 }}>立即注册</Link>
            </Text>
          </div>
        </Form>
      </Card>

      {/* Footer */}
      <div style={{ position: 'absolute', bottom: 24, left: 0, right: 0, textAlign: 'center', zIndex: 1 }}>
        <Link to="/" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 17, fontWeight: 600 }}>← 返回首页</Link>
      </div>

    </div>
  );
}
