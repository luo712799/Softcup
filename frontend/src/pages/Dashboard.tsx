import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Progress, Spin, Input, Button, message, Tag } from 'antd';
import {
  UserOutlined, IdcardOutlined, ReadOutlined, EyeOutlined, BulbOutlined, BookOutlined,
  FieldTimeOutlined, FlagOutlined, BugOutlined, SolutionOutlined,
  NodeIndexOutlined, RobotOutlined, FundOutlined,
  ScheduleOutlined, FileTextOutlined, CodeOutlined, ApartmentOutlined,
  TrophyOutlined, ClockCircleOutlined, CheckCircleFilled,
  PlayCircleFilled, ExperimentOutlined,
  StarFilled, RiseOutlined, FolderOpenOutlined, TeamOutlined, LinkOutlined,
} from '@ant-design/icons';
import MiniRadar from '../components/MiniRadar';
import ProgressRing from '../components/ProgressRing';
import ShapeGrid from '../components/ShapeGrid';
import BlurText from '../components/BlurText';

/* ========== Helpers ========== */
const dimColor = (s: number) => (s >= 70 ? '#52c41a' : s >= 45 ? '#faad14' : '#ff4d4f');
const RES_TYPE_ICONS: Record<string, React.ReactNode> = {
  doc: <FileTextOutlined />, quiz: <BookOutlined />, mindmap: <ApartmentOutlined />,
  code: <CodeOutlined />, video: <BulbOutlined />,
};
const RES_TYPE_COLORS: Record<string, string> = {
  doc: '#6c5ce7', quiz: '#52c41a', mindmap: '#faad14', code: '#1890ff', video: '#a78bfa',
};
const DIFF_LABEL: Record<string, string> = {
  beginner: '初级', intermediate: '中级', advanced: '高级',
};

const DIM_ICONS: Record<string, React.ReactNode> = {
  knowledge: <ReadOutlined />, cognitive: <EyeOutlined />, error: <BugOutlined />,
  engagement: <FieldTimeOutlined />, focus: <FlagOutlined />, goal: <SolutionOutlined />,
};

const DIM_LABELS_MAP: Record<string, string> = {
  knowledge: '知识基础', cognitive: '认知风格', error: '易错偏好',
  engagement: '学习投入', focus: '专注度', goal: '目标对齐',
};

const cardBase: React.CSSProperties = {
  background: '#fff', borderRadius: 16, padding: '20px 22px',
  border: '1px solid #f0edf8', display: 'flex', flexDirection: 'column',
  transition: 'all .2s',
};
const cardHover = (e: React.MouseEvent<HTMLDivElement>) => {
  e.currentTarget.style.transform = 'translateY(-2px)';
  e.currentTarget.style.boxShadow = '0 8px 30px rgba(108,92,231,.1)';
  e.currentTarget.style.borderColor = '#d5cff0';
};
const cardLeave = (e: React.MouseEvent<HTMLDivElement>) => {
  e.currentTarget.style.transform = '';
  e.currentTarget.style.boxShadow = '';
  e.currentTarget.style.borderColor = '#f0edf8';
};

function timeAgo(ts: string): string {
  if (!ts) return '';
  const diff = Date.now() - new Date(ts).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min}分钟前`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}小时前`;
  return `${Math.floor(hr / 24)}天前`;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const username = localStorage.getItem('username') || '学习者';
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);

  // ── Real data state ──
  const [portrait, setPortrait] = useState<any>(null);
  const [pathData, setPathData] = useState<any>(null);
  const [resources, setResources] = useState<any[]>([]);
  const [tutorConvs, setTutorConvs] = useState<any[]>([]);
  const [profileInfo, setProfileInfo] = useState<any>(null);
  const [studyStats, setStudyStats] = useState<any>(null);
  const [bindTeacherInput, setBindTeacherInput] = useState('');
  const [bindTeacherLoading, setBindTeacherLoading] = useState(false);
  const [bindTeacherDone, setBindTeacherDone] = useState(false);
  const [myTeacher, setMyTeacher] = useState<string | null>(null);

  const token = localStorage.getItem('token') || '';
  const h = { Authorization: `Bearer ${token}` };
  const userRole = localStorage.getItem('role') || 'student';

  const handleBindTeacher = async () => {
    if (!bindTeacherInput.trim()) return;
    setBindTeacherLoading(true);
    try {
      const r = await fetch(`/api/teacher/bind?teacher_username=${bindTeacherInput.trim()}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      const d = await r.json();
      if (d.code === 200) {
        message.success(`已绑定教师 ${d.data.teacher_username}`);
        setMyTeacher(d.data.teacher_username);
        setBindTeacherDone(true);
      } else {
        message.error(d.message || '绑定失败');
      }
    } catch { message.error('网络错误'); }
    finally { setBindTeacherLoading(false); }
  };

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 200);
    const CACHE_KEY = 'dashboard_cache';

    // 第1优先级：缓存秒开
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const cd = JSON.parse(cached);
        if (cd.portrait) setPortrait(cd.portrait);
        if (cd.pathData) setPathData(cd.pathData);
        if (cd.resources) setResources(cd.resources);
        if (cd.tutorConvs) setTutorConvs(cd.tutorConvs);
        if (cd.profileInfo) setProfileInfo(cd.profileInfo);
        if (cd.studyStats) setStudyStats(cd.studyStats);
        setLoading(false);
      }
    } catch {}

    // 第2优先级：后台静默拉取最新，覆盖缓存
    Promise.all([
      fetch('/api/portrait/current', { headers: h }).then(r => r.json()),
      fetch('/api/path', { headers: h }).then(r => r.json()),
      fetch('/api/resources?page_size=5', { headers: h }).then(r => r.json()),
      fetch('/api/tutoring/history?limit=3', { headers: h }).then(r => r.json()),
      fetch('/api/profile', { headers: h }).then(r => r.json()),
      fetch('/api/profile/summary?period=today', { headers: h }).then(r => r.json()),
    ]).then(([pr, pa, re, tu, pf, ss]) => {
      if (pr.code === 200) setPortrait(pr.data);
      if (pa.code === 200) setPathData(pa.data);
      if (re.code === 200) setResources(re.data?.items || []);
      if (tu.code === 200) setTutorConvs((tu.data?.items || []).slice(0, 3));
      if (pf.code === 200) setProfileInfo(pf.data);
      if (ss.code === 200) setStudyStats(ss.data);
      // 更新缓存
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({
          portrait: pr.data, pathData: pa.data,
          resources: re.data?.items || [], tutorConvs: (tu.data?.items || []).slice(0, 3),
          profileInfo: pf.data, studyStats: ss.data,
        }));
      } catch {}
    }).catch(() => {}).finally(() => setLoading(false));

    return () => clearTimeout(t);
  }, [location.pathname]);

  // ── Derived values ──
  const dims = portrait?.dimensions || {};
  const dimKeys = Object.keys(dims);
  const profileDims = dimKeys.length > 0
    ? dimKeys.map(k => ({
        key: k,
        label: DIM_LABELS_MAP[k] || dims[k]?.label || k,
        score: dims[k]?.score || 25,
        icon: DIM_ICONS[k] || <ReadOutlined />,
      }))
    : []; // empty until data loads

  const avgScore = profileDims.length > 0
    ? Math.round(profileDims.reduce((s, d) => s + d.score, 0) / profileDims.length)
    : 0;

  // Profile completeness
  const profileFields = ['knowledge_base', 'cognitive_style', 'weak_point_pref', 'learning_goal', 'learning_pace', 'major_background'];
  const profileCompleteness = profileInfo
    ? Math.round(profileFields.filter(f => {
        const v = profileInfo[f];
        return v && (typeof v === 'object' ? Object.keys(v).length > 0 : !!v);
      }).length / 6 * 100)
    : 0;

  // Path steps
  const rawSteps = pathData?.path?.steps || [];
  const pathSteps = rawSteps.slice(0, 4).map((s: any) => ({
    title: s.title || s.order && `步骤${s.order}` || '',
    desc: (s.keywords || []).slice(0, 2).join('、') || s.checkpoint || '',
    status: s.status === 'completed' ? 'done' as const
      : s.status === 'in_progress' || s.status === 'reinforcement' ? 'active' as const
      : 'pending' as const,
  }));
  const doneCount = rawSteps.filter((s: any) => s.status === 'completed').length;

  // Study time
  const studyMin = studyStats?.summary ? 0 : (portrait?.meta?.total_study_time_seconds || 0) / 60;
  const studyDisplay = studyMin > 0 ? `${Math.round(studyMin)} min` : '刚刚开始';

  if (!ready || loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
      <Spin size="large" />
    </div>
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f5f4f8', padding: '20px 24px 32px', position: 'relative' }}>
      {/* Animated grid background */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        <ShapeGrid
          direction="diagonal"
          speed={0.3}
          squareSize={44}
          borderColor="rgba(108,92,231,0.07)"
          hoverFillColor="rgba(108,92,231,0.06)"
          shape="square"
          hoverTrailAmount={0}
        />
      </div>
      <div style={{ maxWidth: 1260, margin: '0 auto', position: 'relative', zIndex: 1 }}>

        {/* ===== Teacher Binding (student only) ===== */}
        {userRole !== 'teacher' && !bindTeacherDone && (
          <div style={{
            marginBottom: 14, padding: '12px 18px', borderRadius: 12,
            background: 'linear-gradient(135deg,#f9f7ff,#fdfcfa)',
            border: '1px solid #e8e4f8', display: 'flex', alignItems: 'center', gap: 12,
          }}>
            <TeamOutlined style={{ color: '#6c5ce7', fontSize: 18, flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: '#59557a', flexShrink: 0 }}>绑定教师：</span>
            <Input size="small" placeholder="输入教师用户名"
              value={bindTeacherInput} onChange={e => setBindTeacherInput(e.target.value)}
              style={{ width: 160, borderRadius: 8 }} />
            <Button size="small" type="primary" icon={<LinkOutlined />}
              loading={bindTeacherLoading} onClick={handleBindTeacher}
              style={{ borderRadius: 8 }}>绑定</Button>
            <span style={{ fontSize: 11, color: '#8a86a3' }}>绑定后教师可查看你的学习数据</span>
          </div>
        )}
        {myTeacher && (
          <div style={{
            marginBottom: 14, padding: '8px 14px', borderRadius: 10,
            background: '#f6ffed', border: '1px solid #b7eb8f',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <CheckCircleFilled style={{ color: '#52c41a' }} />
            <span style={{ fontSize: 13, color: '#1e1b2e' }}>已绑定教师：</span>
            <Tag color="green">{myTeacher}</Tag>
          </div>
        )}

        {/* ===== TOP BANNER ===== */}
        <div style={{
          background: 'linear-gradient(135deg, #6c5ce7 0%, #8b7cf0 40%, #a78bfa 100%)',
          borderRadius: 18, padding: '22px 28px', marginBottom: 18,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexWrap: 'wrap', gap: 14, color: '#fff',
          boxShadow: '0 4px 24px rgba(108,92,231,.2)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(255,255,255,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>
              <UserOutlined />
            </div>
            <div>
              <BlurText
                text={`欢迎回来，${username}`}
                delay={120}
                animateBy="words"
                direction="top"
                className="dashboard-welcome-text"
              />
              <div style={{ fontSize: 13, opacity: .8, marginTop: 4, marginBottom: 6 }}>
                画像完整度 {profileCompleteness}%
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Progress percent={profileCompleteness} showInfo={false} size="small" style={{ width: 200, margin: 0 }}
                  strokeColor="rgba(255,255,255,.9)" trailColor="rgba(255,255,255,.2)" />
                <span style={{ fontSize: 12, fontWeight: 600 }}>{profileCompleteness}%</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, opacity: .7, marginBottom: 2 }}><ClockCircleOutlined /> 本次学习</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{studyDisplay}</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, opacity: .7, marginBottom: 2 }}><RobotOutlined /> Agent 就绪</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>7</div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11, opacity: .7, marginBottom: 2 }}><TrophyOutlined /> 综合评分</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{avgScore || '--'}</div>
            </div>
            <button onClick={() => navigate('/app/chat')} style={{
              padding: '10px 22px', borderRadius: 22, border: '2px solid rgba(255,255,255,.45)',
              background: 'rgba(255,255,255,.15)', color: '#fff', fontSize: 13, fontWeight: 600,
              cursor: 'pointer', whiteSpace: 'nowrap',
            }}>继续学习 →</button>
          </div>
        </div>

        {/* ===== ROW 1: 画像构建 + 学习路径 ===== */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          {/* Profile */}
          <div style={cardBase} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', display: 'flex', alignItems: 'center', gap: 8 }}>
                <IdcardOutlined style={{ color: '#6c5ce7' }} /> 画像构建
              </div>
              <button onClick={() => navigate('/app/chat')} style={{
                padding: '6px 16px', borderRadius: 16, border: '1px solid #6c5ce7',
                background: '#fff', color: '#6c5ce7', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                transition: 'all .2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = '#6c5ce7'; e.currentTarget.style.color = '#fff'; }}
                onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#6c5ce7'; }}
              >进入 →</button>
            </div>
            {profileDims.length > 0 ? (
              <div style={{ display: 'flex', gap: 120, flex: 1, alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
                <div style={{ flexShrink: 0 }}>
                  <MiniRadar dimensions={profileDims.map(d => ({ key: d.key, label: d.label, score: d.score }))} size={280} />
                </div>
                <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 9, justifyContent: 'center' }}>
                  {profileDims.map(d => (
                    <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ color: '#6c5ce7', fontSize: 18, display: 'flex', alignItems: 'center', width: 22, justifyContent: 'center' }}>{d.icon}</span>
                      <span style={{ fontSize: 13, fontWeight: 500, color: '#1e1b2e' }}>{d.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a86a3', fontSize: 13 }}>
                暂无画像数据，请先构建画像
              </div>
            )}
          </div>

          {/* Path */}
          <div style={cardBase} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', display: 'flex', alignItems: 'center', gap: 8 }}>
                <NodeIndexOutlined style={{ color: '#6c5ce7' }} /> 学习路径
              </div>
              <button onClick={() => navigate('/app/path')} style={{
                padding: '6px 16px', borderRadius: 16, border: '1px solid #6c5ce7',
                background: '#fff', color: '#6c5ce7', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                transition: 'all .2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = '#6c5ce7'; e.currentTarget.style.color = '#fff'; }}
                onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#6c5ce7'; }}
              >进入 →</button>
            </div>
            {pathSteps.length > 0 ? (
              <>
                <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                  <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 500, background: '#f6ffed', color: '#52c41a' }}>
                    <CheckCircleFilled style={{ fontSize: 10 }} /> 已完成 {doneCount}
                  </span>
                  <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 500, background: '#e6f7ff', color: '#1890ff' }}>
                    <PlayCircleFilled style={{ fontSize: 10 }} /> 进行中 {rawSteps.filter((s: any) => s.status === 'in_progress' || s.status === 'reinforcement').length}
                  </span>
                  <span style={{ padding: '3px 10px', borderRadius: 12, fontSize: 11, fontWeight: 500, background: '#fafafa', color: '#8a86a3' }}>
                    <ClockCircleOutlined style={{ fontSize: 10 }} /> 待学习 {rawSteps.filter((s: any) => s.status === 'pending').length}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  {pathSteps.map((s, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px',
                      borderRadius: 10, background: s.status === 'active' ? '#f8f7ff' : '#faf9f7',
                      border: s.status === 'active' ? '1px solid #e8e4f8' : '1px solid transparent',
                    }}>
                      {s.status === 'done'
                        ? <CheckCircleFilled style={{ color: '#52c41a', fontSize: 16 }} />
                        : s.status === 'active'
                          ? <PlayCircleFilled style={{ color: '#6c5ce7', fontSize: 16 }} />
                          : <div style={{ width: 16, height: 16, borderRadius: '50%', background: '#d9d9d9', flexShrink: 0 }} />
                      }
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1e1b2e' }}>{s.title}</div>
                        <div style={{ fontSize: 11, color: '#8a86a3' }}>{s.desc}</div>
                      </div>
                      <span style={{ fontSize: 11, color: s.status === 'done' ? '#52c41a' : s.status === 'active' ? '#6c5ce7' : '#c0c0c0' }}>
                        {s.status === 'done' ? '已完成' : s.status === 'active' ? '进行中' : '待学习'}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a86a3', fontSize: 13 }}>
                暂无学习路径，请先生成
              </div>
            )}
          </div>
        </div>

        {/* ===== ROW 2: 学习资源 (通栏) ===== */}
        <div style={{ ...cardBase, marginBottom: 16, cursor: 'default' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FolderOpenOutlined style={{ color: '#6c5ce7' }} /> 学习资源
            </div>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#6c5ce7', cursor: 'pointer' }}
              onClick={() => navigate('/app/resources')}>查看全部 →</span>
          </div>
          {resources.length > 0 ? (
            <div style={{ display: 'flex', gap: 14, overflowX: 'auto', paddingBottom: 4 }}
              onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }}>
              {resources.slice(0, 5).map((r: any, i: number) => (
                <div key={r.id || i} style={{
                  flex: '0 0 200px', padding: 16, borderRadius: 12,
                  background: '#faf9f7', border: '1px solid #f0edf8',
                  transition: 'all .2s', cursor: 'pointer',
                }}
                  onClick={() => navigate(`/app/resources/${r.id}`)}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#6c5ce7'; e.currentTarget.style.background = '#f8f7ff'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#f0edf8'; e.currentTarget.style.background = '#faf9f7'; }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: `${(RES_TYPE_COLORS[r.resource_type] || '#6c5ce7')}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: RES_TYPE_COLORS[r.resource_type] || '#6c5ce7', marginBottom: 10 }}>
                    {RES_TYPE_ICONS[r.resource_type] || <FileTextOutlined />}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#1e1b2e', marginBottom: 4 }}>
                    {(r.title || '').length > 16 ? r.title.slice(0, 16) + '...' : r.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 4, background: r.difficulty === 'advanced' ? '#fff2f0' : r.difficulty === 'intermediate' ? '#fffbe6' : '#f6ffed', color: r.difficulty === 'advanced' ? '#ff4d4f' : r.difficulty === 'intermediate' ? '#faad14' : '#52c41a' }}>
                      {DIFF_LABEL[r.difficulty] || r.difficulty}
                    </span>
                    <span style={{ fontSize: 11, color: '#8a86a3' }}>{r.resource_type}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: 30, color: '#8a86a3', fontSize: 13 }}>
              暂无学习资源
            </div>
          )}
        </div>

        {/* ===== ROW 3: 智能辅导 + 学习评估 ===== */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
          {/* Tutoring */}
          <div style={cardBase} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <RobotOutlined style={{ color: '#6c5ce7' }} /> 智能辅导
            </div>
            {tutorConvs.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                {tutorConvs.map((c: any, i: number) => (
                  <div key={c.id || i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: '#faf9f7' }}>
                    <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#6c5ce7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 15, flexShrink: 0 }}>
                      {c.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: '#1e1b2e' }}>
                        {(c.content || '').slice(0, 20)}{(c.content || '').length > 20 ? '...' : ''}
                      </div>
                      <div style={{ fontSize: 11, color: '#8a86a3' }}>{timeAgo(c.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a86a3', fontSize: 13 }}>
                暂无辅导记录
              </div>
            )}
            <button onClick={() => navigate('/app/tutoring')} style={{
              width: '100%', marginTop: 12, padding: '9px', borderRadius: 10,
              border: 'none', background: '#6c5ce7', color: '#fff',
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}>+ 开始新对话</button>
          </div>

          {/* Evaluation */}
          <div style={cardBase} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', display: 'flex', alignItems: 'center', gap: 8 }}>
                <FundOutlined style={{ color: '#6c5ce7' }} /> 学习评估
              </div>
              <button onClick={() => navigate('/app/evaluation')} style={{
                padding: '6px 16px', borderRadius: 16, border: '1px solid #6c5ce7',
                background: '#fff', color: '#6c5ce7', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                transition: 'all .2s',
              }}
                onMouseEnter={e => { e.currentTarget.style.background = '#6c5ce7'; e.currentTarget.style.color = '#fff'; }}
                onMouseLeave={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#6c5ce7'; }}
              >进入 →</button>
            </div>
            {profileDims.length > 0 ? (
              <div style={{ display: 'flex', gap: 16, flex: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ textAlign: 'center', flexShrink: 0 }}>
                  <div style={{ fontSize: 44, fontWeight: 800, color: '#6c5ce7', lineHeight: 1 }}>{avgScore}</div>
                  <div style={{ fontSize: 12, color: '#8a86a3' }}>综合评分</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#52c41a', marginTop: 4, display: 'flex', alignItems: 'center', gap: 2, justifyContent: 'center' }}>
                    <RiseOutlined /> 基于6维画像
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 140, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {profileDims.map(d => (
                    <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 11, width: 56, color: '#59557a', textAlign: 'right', flexShrink: 0 }}>{d.label}</span>
                      <div style={{ flex: 1, height: 6, borderRadius: 3, background: '#eeebf5', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${d.score}%`, borderRadius: 3, background: d.score >= 70 ? '#52c41a' : d.score >= 45 ? '#faad14' : '#ff4d4f', transition: 'width .4s' }} />
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 600, color: dimColor(d.score), width: 24, flexShrink: 0 }}>{d.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8a86a3', fontSize: 13 }}>
                暂无评估数据
              </div>
            )}
          </div>
        </div>

        {/* ===== ROW 4: 学习规划 (通栏) ===== */}
        <div style={cardBase} onMouseEnter={cardHover} onMouseLeave={cardLeave}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ScheduleOutlined style={{ color: '#6c5ce7' }} /> 学习规划
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#8a86a3', marginBottom: 10 }}>
                {pathSteps.length > 0 ? '当前学习路径进度' : '暂无学习路径'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pathSteps.length > 0 ? pathSteps.map((s, i) => (
                  <label key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: s.status === 'done' ? '#c0c0c0' : '#1e1b2e' }}>
                    <div style={{
                      width: 18, height: 18, borderRadius: 4,
                      background: s.status === 'done' ? '#6c5ce7' : '#fff',
                      border: s.status === 'done' ? 'none' : '2px solid #d9d9d9',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, color: '#fff',
                    }}>{s.status === 'done' ? '✓' : ''}</div>
                    <span style={{ textDecoration: s.status === 'done' ? 'line-through' : 'none' }}>{s.title}</span>
                  </label>
                )) : (
                  <div style={{ fontSize: 13, color: '#8a86a3' }}>请在「学习路径」中生成你的学习计划</div>
                )}
              </div>
            </div>
            <div style={{ textAlign: 'center', flexShrink: 0 }}>
              <ProgressRing percent={pathSteps.length > 0 ? (doneCount / Math.max(rawSteps.length, 1)) * 100 : 0} size={100} strokeWidth={8} color="#6c5ce7" trailColor="#eeebf5">
                <div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#6c5ce7', lineHeight: 1 }}>{doneCount}</div>
                  <div style={{ fontSize: 11, color: '#8a86a3' }}>/ {rawSteps.length || 0}</div>
                </div>
              </ProgressRing>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#6c5ce7', marginTop: 6 }}>今日进度</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
              <button onClick={() => navigate('/app/plan')} style={{
                padding: '9px 20px', borderRadius: 10, border: '1px solid #6c5ce7',
                background: '#fff', color: '#6c5ce7', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}>+ 制定计划</button>
              <button onClick={() => navigate('/app/path')} style={{
                padding: '9px 20px', borderRadius: 10, border: 'none',
                background: '#6c5ce7', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}>继续闯关 →</button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
