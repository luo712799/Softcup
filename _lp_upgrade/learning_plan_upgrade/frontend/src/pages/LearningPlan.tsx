import { useEffect, useState, memo, useCallback } from 'react';
import { Card, Typography, Button, Spin, Empty, Tag, Row, Col, Progress, Modal, Skeleton, Descriptions, Segmented, Statistic, Divider, Input, message } from 'antd';
import {
  RocketOutlined, ReloadOutlined, TrophyOutlined, RiseOutlined, AimOutlined, BulbOutlined,
  CheckCircleOutlined, ThunderboltOutlined, ExpandOutlined, ClockCircleOutlined,
  LineChartOutlined, FireOutlined, FormOutlined, RobotOutlined, SaveOutlined,
} from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend, ResponsiveContainer } from 'recharts';
import ReactMarkdown from 'react-markdown';
import ShapeGrid from '../components/ShapeGrid';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const CAP_COLORS = ['#6c5ce7','#f59e0b','#52c41a','#1890ff','#eb2f96'];
const CAP_NAMES = ['理解能力','应用能力','刷题效率','记忆留存','纠错能力'];

// ── 默认演示数据（新用户无历史数据时展示）──
const DEFAULT_ANALYSIS = {
  overall_score: 35,
  trend: '📊 待积累',
  capabilities: [
    { name: '理解能力', current: 30,
      series: [{ week: '第1周', score: 20 }, { week: '第2周', score: 24 }, { week: '第3周', score: 27 }, { week: '第4周', score: 30 }] },
    { name: '应用能力', current: 25,
      series: [{ week: '第1周', score: 18 }, { week: '第2周', score: 20 }, { week: '第3周', score: 23 }, { week: '第4周', score: 25 }] },
    { name: '刷题效率', current: 40,
      series: [{ week: '第1周', score: 30 }, { week: '第2周', score: 33 }, { week: '第3周', score: 36 }, { week: '第4周', score: 40 }] },
    { name: '记忆留存', current: 35,
      series: [{ week: '第1周', score: 25 }, { week: '第2周', score: 28 }, { week: '第3周', score: 32 }, { week: '第4周', score: 35 }] },
    { name: '纠错能力', current: 45,
      series: [{ week: '第1周', score: 35 }, { week: '第2周', score: 38 }, { week: '第3周', score: 42 }, { week: '第4周', score: 45 }] },
  ],
  assessment: '新用户初始基线：建议从基础知识入手，通过每日学习+定期测评逐步建立学习画像',
  advice: [
    '每天至少安排30分钟结构化学习时间',
    '从Python/数学等基础学科开始构建知识体系',
    '每完成一个知识点立即做配套练习巩固',
    '定期进行综合自测，关注薄弱环节的提升',
  ],
  guidance: {
    direction: '建立学习基线：从基础学科起步，逐步深入',
    urgency: 'medium',
    focus_areas: ['基础知识体系', '学习方法养成', '定期自测习惯'],
    estimated_weeks: 4,
    auto_adjust: '系统将根据你的学习数据自动调整难度和推荐内容',
  },
  weekly_report: {
    breakthroughs: [],
    weaknesses: ['学习数据不足', '学习习惯未建立'],
    stable: [],
    summary: '这是你的初始学习基线。完成首次对话画像构建和测评后，系统将生成个性化的真实分析报告。',
  },
  recommendations: [
    { title: '开始对话画像构建', description: '通过对话让AI了解你的背景，构建个性化学习画像', type: 'setup', priority: 'high' },
    { title: '完成首次基础知识测评', description: '建立学习基线，了解当前水平', type: 'assess', priority: 'high' },
    { title: '制定每日学习计划', description: '固定每天30-60分钟的学习时段，养成习惯', type: 'plan', priority: 'medium' },
    { title: '探索学习资源', description: '浏览系统推荐的入门资源，找到适合自己的学习材料', type: 'explore', priority: 'medium' },
  ],
  meta: { completed_steps: 0, total_steps: 4, quiz_count: 0, challenge_count: 0, progress_pct: 0 },
};

// ── Memoized chart component for performance ──
const CapabilityChart = memo(({ data }: { data: any[] }) => {
  if (!data?.length) return null;
  return (
    <ResponsiveContainer width="100%" height={380}>
      <LineChart data={data[0]?.series || []} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0edf8" />
        <XAxis dataKey="week" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
        <ReTooltip />
        <Legend />
        {data.map((cap: any, i: number) => (
          <Line key={cap.name} type="monotone" dataKey="score" data={cap.series} name={cap.name}
            stroke={CAP_COLORS[i]} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
});

// ── Topic detail modal ──
const TopicModal = memo(({ topic, open, onClose }: { topic: string; open: boolean; onClose: () => void }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !topic) return;
    setLoading(true);
    const token = localStorage.getItem('token');
    fetch('/api/plan/explain', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ topic }),
    }).then(r => r.json()).then(d => { if (d.code === 200) setData(d.data); }).finally(() => setLoading(false));
  }, [topic, open]);

  return (
    <Modal title={null} open={open} onCancel={onClose} footer={null} width={720} centered destroyOnHidden>
      {loading ? <Skeleton active paragraph={{ rows: 6 }} /> : data ? (
        <div style={{ padding: '8px 0' }}>
          <Title level={3} style={{ marginBottom: 4 }}>{data.topic}</Title>
          <Text style={{ color: '#59557a' }}>{data.overview}</Text>
          <Tag style={{ marginLeft: 8 }}>{data.estimated_time}</Tag>
          <Divider style={{ margin: '16px 0' }} />

          <Row gutter={24}>
            <Col xs={24} md={12}>
              <Text strong style={{ fontSize: 15 }}>📌 重点</Text>
              {data.key_points?.map((kp: any, i: number) => (
                <div key={i} style={{ margin: '8px 0', padding: 10, background: '#f6ffed', borderRadius: 8 }}>
                  <Tag color="green">{kp.importance === 'high' ? '核心' : '重要'}</Tag>
                  <Text strong>{kp.title}</Text>
                  <Text style={{ display: 'block', fontSize: 13, color: '#4a4760', marginTop: 4 }}>{kp.content}</Text>
                </div>
              ))}
            </Col>
            <Col xs={24} md={12}>
              <Text strong style={{ fontSize: 15 }}>⚠️ 难点</Text>
              {data.difficulties?.map((d: any, i: number) => (
                <div key={i} style={{ margin: '8px 0', padding: 10, background: '#fff2f0', borderRadius: 8 }}>
                  <Tag color="red">{d.level === 'hard' ? '困难' : '中等'}</Tag>
                  <Text strong>{d.title}</Text>
                  <Text style={{ display: 'block', fontSize: 13, color: '#4a4760', marginTop: 4 }}>{d.content}</Text>
                </div>
              ))}
            </Col>
          </Row>

          {data.examples?.length > 0 && (
            <>
              <Divider style={{ margin: '16px 0' }} />
              <Text strong style={{ fontSize: 15 }}>💻 示例</Text>
              {data.examples.map((ex: any, i: number) => (
                <div key={i} style={{ margin: '8px 0', padding: 12, background: '#faf9f7', borderRadius: 8, border: '1px solid #f0edf8' }}>
                  <Text strong>{ex.title}</Text>
                  {ex.code && <pre style={{ background: '#1e1b2e', color: '#e0dcec', padding: '10px 14px', borderRadius: 6, fontSize: 12, marginTop: 6, overflow: 'auto' }}>{ex.code}</pre>}
                  <Text style={{ display: 'block', fontSize: 12, color: '#59557a', marginTop: 4 }}>{ex.explanation}</Text>
                </div>
              ))}
            </>
          )}

          <Divider style={{ margin: '16px 0' }} />
          <Row gutter={16}>
            <Col xs={12}>
              <Text strong>前置知识：</Text>
              {data.prerequisites?.map((p: string, i: number) => <Tag key={i} style={{ marginBottom: 4 }}>{p}</Tag>)}
            </Col>
            <Col xs={12}>
              <Text strong>关联知识：</Text>
              {data.related?.map((r: string, i: number) => <Tag key={i} color="blue" style={{ marginBottom: 4 }}>{r}</Tag>)}
            </Col>
          </Row>
          {data.study_tips && <div style={{ marginTop: 12, padding: '8px 14px', background: '#fffbe6', borderRadius: 8 }}><Text strong>💡 {data.study_tips}</Text></div>}
        </div>
      ) : null}
    </Modal>
  );
});

export default function LearningPlan() {
  const [analysis, setAnalysis] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [tab, setTab] = useState('dashboard');
  const [activePhase, setActivePhase] = useState(0);
  const [topicModal, setTopicModal] = useState<string | null>(null);

  // ── 智能笔记 state ──
  const [notes, setNotes] = useState<any>(null);
  const [userNotesDraft, setUserNotesDraft] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [summaryGenerating, setSummaryGenerating] = useState(false);

  useEffect(() => { loadAll(); }, []);

  // ── 智能笔记 API ──
  const fetchNotes = useCallback(async () => {
    setNotesLoading(true);
    const token = localStorage.getItem('token');
    try {
      const r = await fetch('/api/plan/notes', { headers: { Authorization: `Bearer ${token}` } });
      const d = await r.json();
      if (d.code === 200) {
        setNotes(d.data);
        if (d.data?.user_notes) setUserNotesDraft(d.data.user_notes);
      }
    } catch {} finally { setNotesLoading(false); }
  }, []);

  const saveNotes = async () => {
    setNotesSaving(true);
    const token = localStorage.getItem('token');
    try {
      const r = await fetch('/api/plan/notes', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ user_notes: userNotesDraft }),
      });
      const d = await r.json();
      if (d.code === 200) { setNotes(d.data); message.success('笔记已保存'); }
    } catch { message.error('保存失败'); }
    finally { setNotesSaving(false); }
  };

  const generateSummary = async () => {
    setSummaryGenerating(true);
    const token = localStorage.getItem('token');
    try {
      const r = await fetch('/api/plan/notes/summary', {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      const d = await r.json();
      if (d.code === 200) { setNotes(d.data); message.success('智能摘要已生成'); }
    } catch { message.error('生成失败'); }
    finally { setSummaryGenerating(false); }
  };

  // 首次加载笔记
  useEffect(() => { fetchNotes(); }, [fetchNotes]);

  const CACHE_KEY = 'learning_plan_cache';

  const loadAll = useCallback(async (forceRefresh = false) => {
    const token = localStorage.getItem('token');
    const h = { Authorization: `Bearer ${token}` };

    // 先从缓存恢复
    if (!forceRefresh) {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const cd = JSON.parse(cached);
          if (cd.analysis) setAnalysis(cd.analysis);
          if (cd.plan) setPlan(cd.plan);
          setLoading(false);
        }
      } catch {}
    }

    // 后台拉取最新
    try {
      const [ar, pr] = await Promise.all([
        fetch('/api/plan/analyze', { method: 'POST', headers: h }).then(r => r.json()),
        fetch('/api/plan', { headers: h }).then(r => r.json()),
      ]);
      if (ar.code === 200) setAnalysis(ar.data);
      if (pr.code === 200) setPlan(pr.data);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({
          analysis: ar.data, plan: pr.data,
        }));
      } catch {}
    } catch {} finally { setLoading(false); }
  }, []);

  // 使用真实数据或默认演示数据
  const displayData = analysis || DEFAULT_ANALYSIS;
  const isDemo = !analysis;
  const meta = displayData.meta || {};
  const caps = displayData.capabilities || [];
  const wr = displayData.weekly_report || {};
  const guidance = displayData.guidance || {};

  if (loading) return <div style={{ maxWidth: 1000, margin: '0 auto', padding: 24 }}><Skeleton active paragraph={{ rows: 8 }} /></div>;

  const doAnalyze = async () => { setAnalyzing(true); await loadAll(true); setAnalyzing(false); };

  return (
    <div style={{ maxWidth: 1000, margin: '0 auto', position: 'relative' }}>
      <div style={{ position: 'absolute', inset: '-100px', zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        <ShapeGrid direction="diagonal" speed={0.3} squareSize={44} borderColor="rgba(108,92,231,0.07)" hoverFillColor="rgba(108,92,231,0.06)" shape="square" hoverTrailAmount={0} />
      </div>
      <div style={{ position: 'relative', zIndex: 1 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <div>
          <Title level={4} style={{ margin: 0, fontWeight: 700 }}><RocketOutlined style={{ color: '#6c5ce7', marginRight: 8 }} />学习分析与规划</Title>
          <Text style={{ color: '#59557a', fontSize: 13 }}>5维能力时序 · 智能诊断 · 动态调整</Text>
        </div>
        <Button.Group>
          <Button icon={<LineChartOutlined />} onClick={() => { setAnalyzing(true); loadAll(true).finally(() => setAnalyzing(false)); }} loading={analyzing} style={{ borderRadius: 10 }}>刷新分析</Button>
          <Button type="primary" icon={<ReloadOutlined />} onClick={async () => { setGenerating(true); const token = localStorage.getItem('token'); try { const r = await (await fetch('/api/plan/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })).json(); if (r.code === 200) setPlan(r.data); } catch {} finally { setGenerating(false); } }} loading={generating}
            style={{ borderRadius: 10, background: 'linear-gradient(135deg,#6c5ce7,#7c6ef0)', border: 'none' }}>生成规划</Button>
        </Button.Group>
      </div>

      {/* ── Demo mode banner ── */}
      {isDemo && (
        <div style={{ padding: '10px 18px', marginBottom: 12, borderRadius: 10, background: '#fffbe6', border: '1px solid #ffe58f', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text style={{ fontSize: 12, color: '#ad6800' }}>💡 当前为演示数据。完成画像构建和测评后，点击右侧按钮获取真实个性化分析</Text>
          <Button size="small" type="primary" icon={<RocketOutlined />} loading={analyzing} onClick={doAnalyze} style={{ borderRadius: 8, flexShrink: 0 }}>获取真实分析</Button>
        </div>
      )}

      {/* ── Stats Row ── */}
      <Row gutter={[10, 10]} style={{ marginBottom: 16 }}>
        {[
          { t: '综合评分', v: displayData.overall_score, s: '分', c: '#6c5ce7' },
          { t: '已完成', v: meta.completed_steps || 0, s: `/${meta.total_steps || 0}步`, c: '#52c41a' },
          { t: '测评', v: meta.quiz_count || 0, s: '次', c: '#1890ff' },
          { t: '趋势', v: displayData.trend || '📊', s: '', c: '#f59e0b' },
        ].map((s, i) => (
          <Col xs={12} sm={6} key={i}><Card variant="borderless" style={{ borderRadius: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}><Statistic title={s.t} value={s.v} suffix={s.s} valueStyle={{ color: s.c, fontSize: 22 }} /></Card></Col>
        ))}
      </Row>

          {/* ── Tab Navigation ── */}
          <Segmented block size="large" value={tab} onChange={setTab} style={{ marginBottom: 16 }}
            options={[
              { label: '📊 能力时序', value: 'dashboard' },
              { label: '📋 周度报告', value: 'report' },
              { label: '💡 智能引导', value: 'guidance' },
              { label: '🚀 阶段规划', value: 'plan' },
              { label: '📝 智能笔记', value: 'notes' },
            ]} />

          {/* ── TAB: 能力时序 ── */}
          {tab === 'dashboard' && (
            <Card title={<span><LineChartOutlined style={{ color: '#6c5ce7', marginRight: 6 }} />五大核心学习能力时序曲线</span>}
              variant="borderless" style={{ borderRadius: 14 }} extra={<Text style={{ fontSize: 12, color: '#8a86a3' }}>点击图例切换显示</Text>}>
              {caps.length > 0 ? <CapabilityChart data={caps} /> : <Empty description="暂无能力数据" />}
              <Row gutter={10} style={{ marginTop: 16 }}>
                {caps.map((c: any, i: number) => (
                  <Col xs={12} sm={Math.floor(24 / 5)} key={i}>
                    <div style={{ textAlign: 'center', padding: 8, background: '#faf9f7', borderRadius: 8 }}>
                      <Text style={{ fontSize: 11, color: CAP_COLORS[i], fontWeight: 600, display: 'block' }}>{c.name}</Text>
                      <Text strong style={{ fontSize: 18, color: CAP_COLORS[i] }}>{c.current}</Text>
                      <Progress percent={c.current} showInfo={false} strokeColor={CAP_COLORS[i]} size="small" />
                    </div>
                  </Col>
                ))}
              </Row>
            </Card>
          )}

          {/* ── TAB: 周度报告 ── */}
          {tab === 'report' && (
            <Row gutter={[16, 16]}>
              <Col xs={24} md={16}>
                <Card title="📋 周度能力成长报告" variant="borderless" style={{ borderRadius: 14 }}>
                  <Descriptions column={2} size="small" bordered>
                    {wr.breakthroughs?.map((b: string, i: number) => (
                      <Descriptions.Item key={i} label={<Tag color="green">已突破</Tag>}><Text strong>{b}</Text></Descriptions.Item>
                    ))}
                    {wr.weaknesses?.map((w: string, i: number) => (
                      <Descriptions.Item key={i} label={<Tag color="red">新增薄弱</Tag>}><Text strong>{w}</Text></Descriptions.Item>
                    ))}
                    {wr.stable?.map((s: string, i: number) => (
                      <Descriptions.Item key={i} label={<Tag color="blue">稳定优势</Tag>}><Text strong>{s}</Text></Descriptions.Item>
                    ))}
                  </Descriptions>
                  <div style={{ marginTop: 16, padding: '12px 16px', background: '#f9f7ff', borderRadius: 10 }}>
                    <Text strong>📝 {wr.summary}</Text>
                  </div>
                  <div style={{ marginTop: 12, padding: '12px 16px', background: '#fffbe6', borderRadius: 10 }}>
                    <Text>📊 <Text strong>自动调整：</Text>{guidance.auto_adjust || '系统持续监控您的学习数据并动态调整计划'}</Text>
                  </div>
                </Card>
              </Col>
              <Col xs={24} md={8}>
                <Card title="💡 行动建议" variant="borderless" style={{ borderRadius: 14 }}>
                  {displayData.recommendations?.map((r: any, i: number) => (
                    <div key={i} style={{ padding: '8px 12px', marginBottom: 6, borderRadius: 8, background: '#faf9f7', borderLeft: `3px solid ${r.priority === 'high' ? '#f5222d' : '#faad14'}` }}>
                      <Text strong style={{ fontSize: 12 }}>{r.title}</Text>
                      <Text style={{ fontSize: 11, color: '#59557a', display: 'block' }}>{r.description}</Text>
                    </div>
                  ))}
                </Card>
              </Col>
            </Row>
          )}

          {/* ── TAB: 智能引导 ── */}
          {tab === 'guidance' && (
            <Row gutter={[16, 16]}>
              <Col span={24}>
                <Card title="🎯 学习引导方向" variant="borderless" style={{ borderRadius: 14 }}>
                  <div style={{ padding: 16, background: 'linear-gradient(135deg,#f9f7ff,#fdfcfa)', borderRadius: 12, marginBottom: 16 }}>
                    <Text strong style={{ fontSize: 16, color: '#6c5ce7', display: 'block', marginBottom: 8 }}>{guidance.direction}</Text>
                    <Tag color={guidance.urgency === 'high' ? 'red' : 'orange'} style={{ borderRadius: 6 }}>紧急度: {guidance.urgency}</Tag>
                    <Tag style={{ borderRadius: 6, marginLeft: 8 }}>⏱ 预计 {guidance.estimated_weeks} 周</Tag>
                  </div>
                  <Text strong style={{ display: 'block', marginBottom: 8 }}>重点方向:</Text>
                  {(guidance.focus_areas || []).map((f: string, i: number) => (
                    <Tag key={i} color="purple" style={{ borderRadius: 6, padding: '4px 10px', marginBottom: 6, fontSize: 13 }}>🎯 {f}</Tag>
                  ))}
                </Card>
              </Col>
              <Col span={24}>
                <Card title="🤖 AI 综合评估" variant="borderless" style={{ borderRadius: 14 }}>
                  <Paragraph style={{ fontSize: 15 }}>{displayData.assessment}</Paragraph>
                  {displayData.advice?.map((a: string, i: number) => (
                    <Tag key={i} icon={<BulbOutlined />} color="blue" style={{ borderRadius: 6, padding: '4px 10px', marginBottom: 4, fontSize: 13 }}>{a}</Tag>
                  ))}
                </Card>
              </Col>
            </Row>
          )}

          {/* ── TAB: 阶段规划 ── */}
          {tab === 'plan' && (
            !plan ? (
              <Card variant="borderless" style={{ borderRadius: 14, textAlign: 'center', padding: 40 }}>
                <Empty description="暂无规划"><Button onClick={async () => { setGenerating(true); const token = localStorage.getItem('token'); try { const r = await (await fetch('/api/plan/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } })).json(); if (r.code === 200) setPlan(r.data); } catch {} finally { setGenerating(false); } }} loading={generating} type="primary" icon={<ReloadOutlined />} style={{ borderRadius: 10 }}>生成规划</Button></Empty>
              </Card>
            ) : (
              <>
                <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                  {plan.stages?.map((s: any, i: number) => {
                    const c = ['#6c5ce7', '#f59e0b', '#52c41a'][i];
                    return (
                      <Col xs={24} sm={8} key={i}>
                        <Card hoverable variant="borderless" onClick={() => setActivePhase(i)}
                          style={{ borderRadius: 14, textAlign: 'center', cursor: 'pointer', border: activePhase === i ? `2px solid ${c}` : '1px solid #f0edf8', transition: 'all 0.3s' }}>
                          <div style={{ width: 36, height: 36, borderRadius: 10, background: c, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}>
                            <TrophyOutlined style={{ color: '#fff', fontSize: 18 }} />
                          </div>
                          <Title level={5} style={{ margin: 0, color: c }}>{s.name}</Title>
                          <Text style={{ fontSize: 11, color: '#8a86a3' }}>{s.duration}</Text>
                          <Progress percent={(i + 1) * 33} showInfo={false} strokeColor={c} size="small" style={{ marginTop: 6 }} />
                        </Card>
                      </Col>
                    );
                  })}
                </Row>
                {plan.stages?.[activePhase] && (
                  <Card variant="borderless" style={{ borderRadius: 14, border: '1px solid #f0edf8' }}>
                    {(() => {
                      const s = plan.stages[activePhase];
                      const c = ['#6c5ce7', '#f59e0b', '#52c41a'][activePhase];
                      return (<>
                        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                          <Tag color={['purple','orange','green'][activePhase]} style={{ borderRadius: 6, fontSize: 14, fontWeight: 600 }}>第{s.phase}阶段</Tag>
                          <Text strong style={{ fontSize: 18 }}>{s.name}</Text>
                          <Tag icon={<ClockCircleOutlined />}>{s.duration}</Tag>
                        </div>
                        <div style={{ padding: '12px 16px', background: '#f9f7ff', borderRadius: 10, marginBottom: 14 }}>
                          <Text strong style={{ color: c }}>🎯 目标：</Text><Text>{s.goal}</Text>
                        </div>
                        <Row gutter={[20, 16]}>
                          <Col xs={24} md={12}>
                            <Text strong style={{ display: 'block', marginBottom: 8, fontSize: 14 }}>📖 知识点（点击查看详解）</Text>
                            {s.topics?.map((t: string, i: number) => (
                              <div key={i}
                                onClick={() => setTopicModal(t)}
                                style={{ cursor: 'pointer', padding: '8px 14px', marginBottom: 6, borderRadius: 8, background: '#faf9f7', border: '1px solid #f0edf8', display: 'flex', alignItems: 'center', gap: 8, transition: 'all 0.2s' }}
                                onMouseEnter={e => { e.currentTarget.style.borderColor = '#6c5ce7'; e.currentTarget.style.background = '#f9f7ff'; }}
                                onMouseLeave={e => { e.currentTarget.style.borderColor = '#f0edf8'; e.currentTarget.style.background = '#faf9f7'; }}>
                                <ExpandOutlined style={{ color: c, fontSize: 14 }} />
                                <Text style={{ fontSize: 13 }}>{t}</Text>
                                <Tag style={{ marginLeft: 'auto', fontSize: 10, borderRadius: 4 }}>点击查看</Tag>
                              </div>
                            ))}
                          </Col>
                          <Col xs={24} md={12}>
                            <Text strong style={{ display: 'block', marginBottom: 8, fontSize: 14 }}>⚡ 行动清单</Text>
                            {s.actions?.map((a: any, i: number) => (
                              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', marginBottom: 6, borderRadius: 8, background: '#faf9f7', borderLeft: `3px solid ${a.priority === 'high' ? '#f5222d' : '#faad14'}` }}>
                                <Tag color={a.priority === 'high' ? 'red' : 'orange'} style={{ fontSize: 10, borderRadius: 4 }}>{a.priority}</Tag>
                                <Text style={{ fontSize: 13 }}>{a.description}</Text>
                              </div>
                            ))}
                          </Col>
                        </Row>
                        <div style={{ marginTop: 14, padding: '10px 14px', background: '#fffbe6', borderRadius: 8, border: '1px solid #ffe58f' }}>
                          <Text strong style={{ color: '#d48806' }}>🏆 {s.milestone}</Text> · <Text style={{ color: '#d48806' }}>💡 {s.tips}</Text>
                        </div>
                      </>);
                    })()}
                  </Card>
                )}
              </>
            )
          )}

          {/* ── TAB: 智能笔记 ── */}
          {tab === 'notes' && (
            <Row gutter={[16, 16]}>
              {/* 左侧：系统智能汇总 */}
              <Col xs={24} md={12}>
                <Card
                  title={<span><RobotOutlined style={{ color: '#6c5ce7', marginRight: 6 }} />系统智能汇总</span>}
                  variant="borderless" style={{ borderRadius: 14, height: '100%' }}
                  extra={
                    <Button size="small" type="primary" icon={<RobotOutlined />}
                      loading={summaryGenerating} onClick={generateSummary}
                      style={{ borderRadius: 8 }}>
                      {notes?.system_summary ? '重新生成' : '生成摘要'}
                    </Button>
                  }>
                  {notesLoading ? <Skeleton active paragraph={{ rows: 4 }} /> : notes?.system_summary ? (
                    <div>
                      <div style={{ padding: '12px 16px', background: '#f9f7ff', borderRadius: 10, marginBottom: 14 }}>
                        <Text style={{ fontSize: 13, lineHeight: 1.8 }}>{notes.system_summary}</Text>
                      </div>

                      {notes.knowledge_points?.length > 0 && (
                        <div style={{ marginBottom: 14 }}>
                          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>📌 核心知识点</Text>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {notes.knowledge_points.map((kp: string, i: number) => (
                              <Tag key={i} color="purple" style={{ borderRadius: 6, padding: '2px 10px', fontSize: 12 }}>{kp}</Tag>
                            ))}
                          </div>
                        </div>
                      )}

                      {notes.weak_points?.length > 0 && (
                        <div style={{ marginBottom: 14 }}>
                          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>⚠️ 薄弱项</Text>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {notes.weak_points.map((wp: string, i: number) => (
                              <Tag key={i} color="red" style={{ borderRadius: 6, padding: '2px 10px', fontSize: 12 }}>{wp}</Tag>
                            ))}
                          </div>
                        </div>
                      )}

                      {notes.suggestions?.length > 0 && (
                        <div>
                          <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>💡 学习建议</Text>
                          {notes.suggestions.map((s: string, i: number) => (
                            <div key={i} style={{ padding: '6px 10px', marginBottom: 4, background: '#fffbe6', borderRadius: 6, borderLeft: '3px solid #faad14' }}>
                              <Text style={{ fontSize: 12, color: '#59557a' }}>{s}</Text>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <Empty description="暂无系统摘要，点击「生成摘要」由AI自动分析" />
                  )}
                </Card>
              </Col>

              {/* 右侧：用户心得记录 */}
              <Col xs={24} md={12}>
                <Card
                  title={<span><FormOutlined style={{ color: '#6c5ce7', marginRight: 6 }} />我的学习笔记</span>}
                  variant="borderless" style={{ borderRadius: 14, height: '100%' }}
                  extra={
                    <Button size="small" icon={<SaveOutlined />} loading={notesSaving}
                      onClick={saveNotes} style={{ borderRadius: 8 }}>保存</Button>
                  }
                  styles={{ body: { display: 'flex', flexDirection: 'column', flex: 1 } }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <TextArea
                      value={userNotesDraft}
                      onChange={e => setUserNotesDraft(e.target.value)}
                      placeholder="在这里记录你的学习心得、记忆口诀、疑问或任何想法...&#10;&#10;支持 Markdown 格式：&#10;- 使用 **粗体** 强调重点&#10;- 使用 - 创建列表&#10;- 使用 > 引用重点内容"
                      style={{ flex: 1, minHeight: 320, borderRadius: 10, fontSize: 13, lineHeight: 1.8, resize: 'none', border: '1px solid #f0edf8' }}
                    />
                    <div style={{ marginTop: 10, padding: '8px 12px', background: '#faf9f7', borderRadius: 8, border: '1px solid #f0edf8' }}>
                      <Text style={{ fontSize: 11, color: '#8a86a3' }}>
                        💡 提示：AI会根据你的学习数据自动生成左侧的系统摘要。你可以在右侧自由补充笔记，支持 Markdown 格式。
                      </Text>
                    </div>
                  </div>
                </Card>
              </Col>
            </Row>
          )}

      {/* Topic Detail Modal */}
      <TopicModal topic={topicModal || ''} open={!!topicModal} onClose={() => setTopicModal(null)} />
      </div>
    </div>
  );
}
