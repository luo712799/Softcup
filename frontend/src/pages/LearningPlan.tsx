import { useEffect, useState, memo, useCallback } from 'react';
import { Card, Typography, Button, Spin, Empty, Tag, Row, Col, Progress, Modal, Skeleton, Descriptions, Segmented, Statistic, Divider } from 'antd';
import {
  RocketOutlined, ReloadOutlined, TrophyOutlined, RiseOutlined, AimOutlined, BulbOutlined,
  CheckCircleOutlined, ThunderboltOutlined, ExpandOutlined, ClockCircleOutlined,
  LineChartOutlined, FireOutlined,
} from '@ant-design/icons';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Legend, ResponsiveContainer } from 'recharts';
import ShapeGrid from '../components/ShapeGrid';

const { Title, Text, Paragraph } = Typography;

const CAP_COLORS = ['#6c5ce7','#f59e0b','#52c41a','#1890ff','#eb2f96'];
const CAP_NAMES = ['理解能力','应用能力','刷题效率','记忆留存','纠错能力'];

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

  useEffect(() => { loadAll(); }, []);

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

  const meta = analysis?.meta || {};
  const caps = analysis?.capabilities || [];
  const wr = analysis?.weekly_report || {};
  const guidance = analysis?.guidance || {};

  if (loading) return <div style={{ maxWidth: 1000, margin: '0 auto', padding: 24 }}><Skeleton active paragraph={{ rows: 8 }} /></div>;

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

      {!analysis ? (
        <Card variant="borderless" style={{ borderRadius: 14, textAlign: 'center', padding: 60 }}>
          <FireOutlined style={{ fontSize: 48, color: '#d9d9d9', marginBottom: 16 }} />
          <Title level={5}>暂无分析数据</Title>
          <Button type="primary" size="large" icon={<RocketOutlined />} onClick={loadAll} style={{ borderRadius: 12, height: 48 }}>开始分析</Button>
        </Card>
      ) : (
        <>
          {/* ── Stats Row ── */}
          <Row gutter={[10, 10]} style={{ marginBottom: 16 }}>
            {[
              { t: '综合评分', v: analysis.overall_score, s: '分', c: '#6c5ce7' },
              { t: '已完成', v: meta.completed_steps || 0, s: `/${meta.total_steps || 0}步`, c: '#52c41a' },
              { t: '测评', v: meta.quiz_count || 0, s: '次', c: '#1890ff' },
              { t: '趋势', v: analysis.trend || '📊', s: '', c: '#f59e0b' },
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
                  {analysis.recommendations?.map((r: any, i: number) => (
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
                  <Paragraph style={{ fontSize: 15 }}>{analysis.assessment}</Paragraph>
                  {analysis.advice?.map((a: string, i: number) => (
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
        </>
      )}

      {/* Topic Detail Modal */}
      <TopicModal topic={topicModal || ''} open={!!topicModal} onClose={() => setTopicModal(null)} />
      </div>
    </div>
  );
}
