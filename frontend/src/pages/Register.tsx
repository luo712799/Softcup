import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Form, Input, Button, Card, Typography, message, Progress, Space } from 'antd';
import { UserOutlined, MailOutlined, LockOutlined, CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons';
import { authAPI } from '../services/auth';
import Starfield from '../components/Starfield';

const { Text } = Typography;

function getPasswordStrength(password: string): { score: number; checks: { label: string; passed: boolean }[] } {
  const checks = [
    { label: '大写字母', passed: /[A-Z]/.test(password) },
    { label: '小写字母', passed: /[a-z]/.test(password) },
    { label: '数字', passed: /\d/.test(password) },
    { label: '特殊字符', passed: /[!@#$%^&*(),.?":{}|<>]/.test(password) },
  ];
  const passed = checks.filter((c) => c.passed).length;
  return { score: Math.min(passed * 25, 100), checks };
}

export default function Register() {
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const strength = getPasswordStrength(password);

  const onFinish = async (values: { username: string; email: string; password: string; invite_code?: string }) => {
    setLoading(true);
    try {
      await authAPI.register(values);
      message.success('注册成功！即将跳转登录页', 1.5);
      setTimeout(() => navigate('/login'), 1500);
    } catch (err: any) {
      message.error(err.response?.data?.message || '注册失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      <Starfield />

      <Card
        style={{
          width: 440,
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
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img src="/logo.png" alt="智程" style={{ height: 48, width: 48, borderRadius: 12, marginBottom: 12 }} />
          <span style={{ fontFamily: '"STXingkai","华文行楷","KaiTi",serif', fontSize: 32, color: '#fff', display: 'block', lineHeight: 1.1, marginBottom: 4 }}>
            智程
          </span>
          <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>创建账号</Text>
        </div>

        {/* Decorative divider */}
        <div style={{ width: 40, height: 3, borderRadius: 2, background: 'linear-gradient(90deg, #6c5ce7, #a78bfa)', margin: '0 auto 22px' }} />

        <Form form={form} layout="vertical" size="large" onFinish={onFinish} autoComplete="off">
          <Form.Item name="username" rules={[
            { required: true, message: '请输入用户名' },
            { min: 3, message: '至少3位' },
            { max: 20, message: '最多20位' },
          ]}>
            <Input prefix={<UserOutlined />} placeholder="用户名" className="dark-input" />
          </Form.Item>

          <Form.Item name="email" rules={[
            { required: true, message: '请输入邮箱' },
            { type: 'email', message: '请输入合法邮箱' },
          ]}>
            <Input prefix={<MailOutlined />} type="email" placeholder="邮箱" className="dark-input" />
          </Form.Item>

          <Form.Item name="invite_code">
            <Input prefix={<span style={{ fontSize: 13, opacity: 0.5 }}>🔑</span>}
              placeholder="邀请码（选填，教师注册用）" className="dark-input" />
          </Form.Item>

          <Form.Item name="password" rules={[
            { required: true, message: '请输入密码' },
            { min: 8, message: '至少8位' },
            { max: 32, message: '最多32位' },
            {
              validator: (_, value) => {
                if (!value) return Promise.resolve();
                const r = [/[A-Z]/, /[a-z]/, /\d/, /[!@#$%^&*(),.?":{}|<>]/];
                if (r.filter((rx) => rx.test(value)).length < 3)
                  return Promise.reject('需包含大写、小写、数字、特殊字符中至少3种');
                return Promise.resolve();
              },
            },
          ]}>
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="密码"
              className="dark-input"
              onChange={(e) => setPassword(e.target.value)}
            />
          </Form.Item>

          {password && (
            <div style={{ marginBottom: 16, marginTop: -8 }}>
              <Progress percent={strength.score} showInfo={false} size="small"
                strokeColor={strength.score <= 25 ? '#ff4d4f' : strength.score <= 50 ? '#faad14' : strength.score <= 75 ? '#1890ff' : '#52c41a'}
                trailColor="rgba(255,255,255,0.08)" />
              <Space style={{ marginTop: 8 }}>
                {strength.checks.map((c, i) => (
                  <Text key={i} style={{ fontSize: 11, color: c.passed ? '#52c41a' : 'rgba(255,255,255,0.3)' }}>
                    {c.passed ? <CheckCircleFilled style={{ marginRight: 3 }} /> : <CloseCircleFilled style={{ marginRight: 3 }} />}
                    {c.label}
                  </Text>
                ))}
              </Space>
            </div>
          )}

          <Form.Item name="confirm" dependencies={['password']} rules={[
            { required: true, message: '请确认密码' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) return Promise.resolve();
                return Promise.reject('两次输入的密码不一致');
              },
            }),
          ]}>
            <Input.Password prefix={<LockOutlined />} placeholder="确认密码" className="dark-input" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 12 }}>
            <Button type="primary" htmlType="submit" loading={loading} block
              style={{
                height: 48, fontSize: 16, fontWeight: 600, borderRadius: 10,
                background: 'linear-gradient(135deg, #6c5ce7, #a78bfa)', border: 'none',
                boxShadow: '0 4px 16px rgba(108,92,231,0.3)',
              }}>
              注 册
            </Button>
          </Form.Item>

          <div style={{ textAlign: 'center' }}>
            <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>
              已有账号？{' '}
              <Link to="/login" style={{ color: '#a78bfa', fontWeight: 600 }}>立即登录</Link>
            </Text>
          </div>
        </Form>
      </Card>

      <div style={{ position: 'absolute', bottom: 24, left: 0, right: 0, textAlign: 'center', zIndex: 1 }}>
        <Link to="/" style={{ color: 'rgba(255,255,255,0.6)', fontSize: 17, fontWeight: 600 }}>← 返回首页</Link>
      </div>

    </div>
  );
}
