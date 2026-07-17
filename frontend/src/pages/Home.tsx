import { useEffect, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Button } from 'antd';
import { MessageCircle, BookOpen, Map, GraduationCap, BarChart3, Video } from 'lucide-react';
import Starfield from '../components/Starfield';

const features = [
  { Icon: MessageCircle, title: '对话画像构建', desc: '通过自然语言对话自动抽取6维学生特征，支持画像随学随新' },
  { Icon: BookOpen, title: '多智能体资源生成', desc: '7个专业Agent协同生成课程文档、思维导图、练习题等5类资源' },
  { Icon: Map, title: '个性化学习路径', desc: '基于学生画像动态规划学习步骤，精准推送多类型资源' },
  { Icon: GraduationCap, title: '智能辅导', desc: '即时答疑+拍题识别，AI根据画像提供个性化解答' },
  { Icon: BarChart3, title: '学习评估', desc: '跟踪学习行为，生成六维评估报告和AI建议' },
  { Icon: Video, title: 'AI视频生成', desc: '豆包Seedance+数字人讲解，知识点可视化呈现' },
];

const stats = [
  { num: '6+', label: '画像维度' },
  { num: '7', label: '专业 Agent' },
  { num: '5+', label: '资源类型' },
  { num: 'SSE', label: '流式输出' },
];

export default function Home() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const hasToken = !!localStorage.getItem('token');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // 已登录用户直接进入应用（所有 hooks 必须在条件判断之前）
  if (hasToken) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const goLogin = () => navigate('/login');

  return (
    <div style={{ background: '#0a0a1a', color: '#fff', minHeight: '100vh', fontFamily: '-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif', position: 'relative' }}>
      <Starfield />
      {/* Nav */}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        padding: '14px 40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: scrolled ? 'rgba(10,10,26,.9)' : 'rgba(10,10,26,.7)',
        backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(108,92,231,.12)',
        transition: 'background .3s',
      }}>
        <img src="/logo.png" alt="智程" style={{ height: 48, borderRadius: 10 }} />
        <div style={{ display: 'flex', gap: 28, fontSize: 14, color: 'rgba(255,255,255,.6)' }}>
          <span style={{ cursor: 'pointer' }} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>首页</span>
          <span style={{ cursor: 'pointer' }} onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}>功能</span>
        </div>
        <Button type="primary" onClick={goLogin}
          style={{ borderRadius: 20, background: 'linear-gradient(135deg,#6c5ce7,#a78bfa)', border: 'none', fontWeight: 600, height: 38, padding: '0 24px' }}>
          登录
        </Button>
      </nav>

      {/* Hero */}
      <section style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        textAlign: 'center', padding: '120px 24px 80px', position: 'relative', overflow: 'hidden',
      }}>
        {/* Galaxy WebGL background */}
        <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        </div>
        {/* Orbs overlay */}
        <div style={{ position: 'absolute', width: 600, height: 600, borderRadius: '50%', filter: 'blur(140px)', opacity: .15, background: 'radial-gradient(circle,#6c5ce7,transparent)', top: -200, left: -100, pointerEvents: 'none', zIndex: 0 }} />
        <div style={{ position: 'absolute', width: 500, height: 500, borderRadius: '50%', filter: 'blur(120px)', opacity: .15, background: 'radial-gradient(circle,#a78bfa,transparent)', bottom: -150, right: -100, pointerEvents: 'none', zIndex: 0 }} />

        <div style={{ position: 'relative', zIndex: 2, maxWidth: 900 }}>
          <span style={{ display: 'inline-block', padding: '5px 18px', borderRadius: 20, border: '1px solid rgba(108,92,231,.25)', background: 'rgba(108,92,231,.08)', fontSize: 13, color: '#a78bfa', marginBottom: 24 }}>
            ✨ AI 多智能体协作学习平台
          </span>
          <h1 style={{ margin: 0, marginBottom: 16, lineHeight: 1.15 }}>
            <span style={{
              fontFamily: '"STXingkai","华文行楷","KaiTi","楷体",serif',
              fontSize: 'clamp(64px,11vw,120px)', fontWeight: 400,
              display: 'block', lineHeight: 1.1,
              background: 'linear-gradient(180deg,#fff 0%,#c4b5fd 50%,#a78bfa 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              letterSpacing: '.04em',
            }}>智程</span>
            <span style={{
              fontSize: 'clamp(20px,4vw,36px)', fontWeight: 600,
              background: 'linear-gradient(135deg,#e0d8ff,#a78bfa)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            }}>因材施教 智能启程</span>
          </h1>
          <p style={{ fontSize: 17, color: 'rgba(255,255,255,.45)', marginBottom: 40, lineHeight: 1.8, maxWidth: 580, marginLeft: 'auto', marginRight: 'auto' }}>
            基于大模型的多智能体系统，7大专业Agent协同<br />为你打造个性化学习体验，让每个学生都有专属AI导师
          </p>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button type="primary" size="large" onClick={goLogin}
              style={{ height: 48, borderRadius: 24, padding: '0 40px', fontSize: 16, fontWeight: 700,
                background: 'linear-gradient(135deg,#6c5ce7,#a78bfa)', border: 'none', boxShadow: '0 8px 30px rgba(108,92,231,.35)' }}>
              开始学习
            </Button>
            <Button size="large" onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
              style={{ height: 48, borderRadius: 24, padding: '0 40px', fontSize: 16, fontWeight: 600,
                background: 'transparent', border: '1px solid rgba(108,92,231,.35)', color: '#a78bfa' }}>
              了解更多
            </Button>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 60, padding: '50px 24px', borderTop: '1px solid rgba(255,255,255,.05)', borderBottom: '1px solid rgba(255,255,255,.05)', maxWidth: 800, margin: '0 auto', flexWrap: 'wrap' }}>
        {stats.map(s => (
          <div key={s.label} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 36, fontWeight: 700, background: 'linear-gradient(135deg,#a78bfa,#6c5ce7)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>{s.num}</div>
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,.35)', marginTop: 4 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Features */}
      <section id="features" style={{ padding: '80px 24px', maxWidth: 1200, margin: '0 auto' }}>
        <h2 style={{ textAlign: 'center', fontSize: 30, fontWeight: 700, marginBottom: 8, color: '#fff' }}>核心功能</h2>
        <p style={{ textAlign: 'center', color: 'rgba(255,255,255,.4)', fontSize: 15, marginBottom: 48 }}>七大智能体协作，覆盖学习全链路</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 20 }}>
          {features.map(f => (
            <div key={f.title} style={{
              background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.1)',
              borderRadius: 16, padding: 30, transition: 'all .25s', cursor: 'default',
            }} onMouseEnter={e => { e.currentTarget.style.background = 'rgba(108,92,231,.05)'; e.currentTarget.style.borderColor = 'rgba(108,92,231,.18)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,.05)'; e.currentTarget.style.transform = ''; }}>
              <div style={{ width: 56, height: 56, borderRadius: 14, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                <f.Icon size={32} color="#a78bfa" />
              </div>
              <h4 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6, color: '#fff' }}>{f.title}</h4>
              <p style={{ fontSize: 14, color: 'rgba(255,255,255,.4)', lineHeight: 1.7, margin: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <div style={{ textAlign: 'center', padding: 40, color: 'rgba(255,255,255,.2)', fontSize: 13, borderTop: '1px solid rgba(255,255,255,.04)' }}>
        智程 · Smart Learning Starts Here © 2026
      </div>
    </div>
  );
}
