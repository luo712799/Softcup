import { useState, useMemo } from 'react';
import {
  Modal, Tabs, Progress, Tag, Timeline, Statistic, Row, Col, List,
  Typography, Descriptions, Button, Spin, Space, Tooltip, message,
} from 'antd';
import {
  RiseOutlined, ClockCircleOutlined, TrophyOutlined, BookOutlined,
  BulbOutlined, FileTextOutlined, CodeOutlined,
  PlayCircleOutlined, CheckCircleOutlined, MinusCircleOutlined,
  StarOutlined, BarChartOutlined, ThunderboltOutlined, AimOutlined,
  SunOutlined, ScheduleOutlined, FundOutlined, ExperimentOutlined,
  PartitionOutlined,
} from '@ant-design/icons';

const { Text, Title } = Typography;

/* ===================== Types ===================== */

export interface HeatmapCellData {
  knowledgePoint: string;
  date: string;
  masteryLevel: number;
}

interface KnowledgeDetail {
  overview: {
    quizCount: number; avgScore: number; studyMinutes: number;
    progressPercent: number; firstStudied: string; lastStudied: string;
    masteryStatus: '优秀' | '良好' | '待提高'; suggestedFrequency: string;
  };
  timeline: { date: string; score: number; activity: string; durationMin: number; label: string }[];
  timeDistribution: { period: string; hours: number; percent: number }[];
  performanceDist: { level: string; count: number; color: string }[];
  relatedPoints: { name: string; mastery: number; relevance: number }[];
  weakAreas: { name: string; currentMastery: number; severity: '高' | '中' | '低'; suggestion: string }[];
  learningPattern: { style: string; bestPeriod: string; retentionRate: number; avgFocusMin: number };
  efficiency: { efficiency: number; focus: number; depth: number };
  suggestions: { title: string; description: string; estimatedMinutes: number; difficulty: '简单' | '中等' | '较难'; priority: '高' | '中' | '低' }[];
  resources: { icon: React.ReactNode; title: string; type: string; duration: string; rating: number }[];
}

/* ===================== Helpers ===================== */

function getBgColor(level: number): string {
  if (level >= 85) return '#2e7d32';
  if (level >= 70) return '#4caf50';
  if (level >= 55) return '#81c784';
  if (level >= 40) return '#a5d6a7';
  if (level >= 20) return '#c8e6c9';
  return '#e8f5e9';
}
function getTextColor(level: number): string {
  return level >= 55 ? '#fff' : '#333';
}

/* ===================== Mock Data ===================== */

const knowledgeGraph: Record<string, string[]> = {
  '微积分': ['函数与极限', '导数应用', '积分技巧'],
  '线性代数': ['矩阵运算', '行列式计算', '特征值与特征向量'],
  '概率论': ['随机变量', '分布函数', '大数定律'],
  'Python编程': ['数据结构', '面向对象', '标准库应用'],
  '机器学习': ['监督学习', '无监督学习', '模型评估与调优'],
  '深度学习': ['神经网络基础', '反向传播', 'CNN/RNN架构'],
};

function getMockDetail(kp: string, mastery: number): KnowledgeDetail {
  const rng = (min: number, max: number) => Math.round(min + Math.random() * (max - min));
  const status = mastery >= 70 ? '优秀' as const : mastery >= 45 ? '良好' as const : '待提高' as const;
  return {
    overview: {
      quizCount: rng(3, 18), avgScore: mastery, studyMinutes: rng(60, 480),
      progressPercent: rng(mastery - 10, mastery + 5), firstStudied: '2026-07-01',
      lastStudied: '2026-07-16', masteryStatus: status,
      suggestedFrequency: mastery < 50 ? '每天45分钟' : mastery < 75 ? '每周3次' : '每周1-2次巩固',
    },
    timeline: [
      { date: '07-01', score: rng(25, 45), activity: '首次学习基础知识', durationMin: 60, label: '入门' },
      { date: '07-04', score: rng(35, 55), activity: '完成基础练习题', durationMin: 45, label: '基础' },
      { date: '07-07', score: rng(45, 65), activity: '参加章节测验', durationMin: 30, label: '巩固' },
      { date: '07-10', score: rng(55, 75), activity: '完成综合练习', durationMin: 90, label: '进阶' },
      { date: '07-13', score: rng(60, 85), activity: '错题复盘与复习', durationMin: 40, label: '复习' },
      { date: '07-16', score: mastery, activity: '当前掌握度评估', durationMin: 25, label: '评估' },
    ],
    timeDistribution: [
      { period: '上午 (6-12)', hours: rng(1, 4), percent: rng(20, 40) },
      { period: '下午 (12-18)', hours: rng(2, 5), percent: rng(30, 50) },
      { period: '晚上 (18-24)', hours: rng(1, 3), percent: rng(15, 35) },
    ],
    performanceDist: [
      { level: '优秀 (≥80)', count: rng(1, 5), color: '#52c41a' },
      { level: '良好 (60-79)', count: rng(2, 6), color: '#faad14' },
      { level: '待提高 (<60)', count: rng(0, 3), color: '#ff4d4f' },
    ],
    relatedPoints: (knowledgeGraph[kp] || ['前置概念A', '前置概念B', '延伸概念C']).map((name, i) => ({
      name, mastery: rng(30, 95), relevance: [0.9, 0.75, 0.6][i] || 0.5,
    })),
    weakAreas: mastery < 50
      ? [
          { name: '基础概念理解', currentMastery: rng(20, 45), severity: '高' as const, suggestion: '建议回看教学视频第1-3节' },
          { name: '公式记忆', currentMastery: rng(25, 50), severity: '高' as const, suggestion: '制作公式卡片每日记忆' },
          { name: '解题规范性', currentMastery: rng(30, 55), severity: '中' as const, suggestion: '练习标准答题模板' },
        ]
      : mastery < 75
        ? [
            { name: '综合应用', currentMastery: rng(40, 65), severity: '中' as const, suggestion: '增加跨知识点综合题练习' },
            { name: '解题速度', currentMastery: rng(50, 70), severity: '中' as const, suggestion: '限时训练提升答题效率' },
          ]
        : [{ name: '高阶思维', currentMastery: rng(55, 75), severity: '低' as const, suggestion: '参与学术讨论和研究性学习' }],
    learningPattern: {
      style: mastery > 60 ? '视觉+实践型' : '听觉+阅读型',
      bestPeriod: '下午14:00-17:00', retentionRate: rng(55, 92), avgFocusMin: rng(15, 45),
    },
    efficiency: { efficiency: rng(50, 90), focus: rng(45, 88), depth: rng(40, 85) },
    suggestions: [
      {
        title: mastery < 60 ? '强化基础知识点' : '挑战进阶内容',
        description: mastery < 60
          ? `当前掌握度${mastery}%，基础薄弱。建议先从教学视频入手，配合基础练习题逐步提升。`
          : '基础知识扎实，建议尝试综合性案例和实际项目，深化理解。',
        estimatedMinutes: 60, difficulty: '中等' as const, priority: '高' as const,
      },
      {
        title: '建立错题集和知识框架',
        description: '整理过往错题，构建思维导图，关联相关知识点形成知识网络。',
        estimatedMinutes: 30, difficulty: '简单' as const, priority: '中' as const,
      },
      ...(mastery < 70 ? [{
        title: '调整学习节奏与频率',
        description: '当前学习频率偏低，建议增加每周练习次数并保证每次至少45分钟深度学习。',
        estimatedMinutes: 45, difficulty: '简单' as const, priority: '高' as const,
      }] : []),
    ],
    resources: [
      { icon: <PlayCircleOutlined />, title: `${kp}精讲视频`, type: '视频', duration: '45分钟', rating: 4.8 },
      { icon: <FileTextOutlined />, title: `${kp}学习笔记`, type: '文档', duration: '20分钟', rating: 4.5 },
      { icon: <CodeOutlined />, title: `${kp}实战案例`, type: '代码', duration: '60分钟', rating: 4.6 },
      { icon: <ExperimentOutlined />, title: `${kp}综合测验`, type: '练习', duration: '30分钟', rating: 4.3 },
    ],
  };
}

/* ===================== Detail Modal ===================== */

const scoreTagColor = (s: number) => (s >= 80 ? 'success' : s >= 60 ? 'warning' : 'error');
const severityColor = (s: string) => (s === '高' ? '#ff4d4f' : s === '中' ? '#faad14' : '#1890ff');
const severityBg = (s: string) => (s === '高' ? '#fff2f0' : s === '中' ? '#fffbe6' : '#e6f7ff');
const diffColor = (d: string) => (d === '较难' ? '#ff4d4f' : d === '中等' ? '#faad14' : '#52c41a');

function DetailModal({ open, onClose, selected, detail, loading, heatmapPlan, planGenerating, onGeneratePlan, onClosePlan }: {
  open: boolean; onClose: () => void;
  selected: HeatmapCellData | null; detail: KnowledgeDetail | null; loading: boolean;
  heatmapPlan: any; planGenerating: boolean; onGeneratePlan: () => void; onClosePlan: () => void;
}) {
  return (
    <Modal open={open} onCancel={onClose} footer={null} width={900}
      style={{ top: '10vh' }}
      styles={{ body: { maxHeight: '80vh', overflowY: 'auto', padding: '16px 24px' } }}
      title={selected ? (
        <Space>
          <span style={{ fontSize: 16 }}>{selected.knowledgePoint}</span>
          <Tag color={selected.masteryLevel >= 70 ? 'success' : selected.masteryLevel >= 40 ? 'warning' : 'error'}>
            掌握度 {selected.masteryLevel}%
          </Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>{selected.date}</Text>
        </Space>
      ) : '知识详情'}
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" tip="加载详情数据..." /></div>
      ) : !detail ? null : (
        <Tabs defaultActiveKey="overview" items={[
          /* ===== Tab 1: 概览 ===== */
          {
            key: 'overview', label: '概览',
            children: (
              <div>
                <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
                  {[
                    { title: '学习次数', value: detail.overview.quizCount, suffix: '次', icon: <TrophyOutlined />, color: '#52c41a' },
                    { title: '平均得分', value: detail.overview.avgScore, suffix: '分', icon: <StarOutlined />, color: '#faad14' },
                    { title: '学习时长', value: detail.overview.studyMinutes, suffix: '分钟', icon: <ClockCircleOutlined />, color: '#1890ff' },
                    { title: '进步幅度', value: detail.overview.progressPercent, suffix: '%', icon: <RiseOutlined />, color: '#6c5ce7' },
                  ].map(s => (
                    <Col span={12} key={s.title}>
                      <div style={{ padding: '14px 16px', borderRadius: 10, background: '#faf9f7', border: '1px solid #f0edf8', display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 40, height: 40, borderRadius: 10, background: `${s.color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: s.color }}>{s.icon}</div>
                        <div>
                          <div style={{ fontSize: 11, color: '#8a86a3' }}>{s.title}</div>
                          <Statistic value={s.value} suffix={s.suffix} valueStyle={{ fontSize: 22, fontWeight: 700, color: '#1e1b2e' }} />
                        </div>
                      </div>
                    </Col>
                  ))}
                </Row>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e', marginBottom: 10 }}><FundOutlined style={{ marginRight: 6, color: '#6c5ce7' }} />掌握度进度</div>
                <Progress percent={detail.overview.avgScore} strokeColor={{ '0%': '#4caf50', '100%': '#2e7d32' }} trailColor="#e8f5e9" style={{ marginBottom: 20 }} />
                <Descriptions bordered size="small" column={2} styles={{ labelStyle: { fontWeight: 600, fontSize: 12 }, contentStyle: { fontSize: 13 } }}>
                  <Descriptions.Item label="首次学习">{detail.overview.firstStudied}</Descriptions.Item>
                  <Descriptions.Item label="最近学习">{detail.overview.lastStudied}</Descriptions.Item>
                  <Descriptions.Item label="掌握状态">
                    <Tag color={detail.overview.masteryStatus === '优秀' ? 'success' : detail.overview.masteryStatus === '良好' ? 'warning' : 'error'}>
                      {detail.overview.masteryStatus}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="建议频率">{detail.overview.suggestedFrequency}</Descriptions.Item>
                </Descriptions>
              </div>
            ),
          },
          /* ===== Tab 2: 深度分析 ===== */
          {
            key: 'analysis', label: '深度分析',
            children: (
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e', marginBottom: 10 }}><PartitionOutlined style={{ marginRight: 6, color: '#6c5ce7' }} />关联知识点</div>
                {detail.relatedPoints.map(rp => (
                  <div key={rp.name} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10, padding: '10px 14px', borderRadius: 8, background: '#faf9f7' }}>
                    <span style={{ fontSize: 13, fontWeight: 500, width: 100, flexShrink: 0 }}>{rp.name}</span>
                    <Progress percent={rp.mastery} size="small" style={{ flex: 1, margin: 0 }} strokeColor={rp.mastery >= 70 ? '#52c41a' : rp.mastery >= 45 ? '#faad14' : '#ff4d4f'} trailColor="#eeebf5" />
                    <span style={{ fontSize: 11, fontWeight: 600, color: '#59557a', width: 32, textAlign: 'right' }}>{rp.mastery}%</span>
                    <Tag style={{ borderRadius: 6, fontSize: 10 }}>关联度 {Math.round(rp.relevance * 100)}%</Tag>
                  </div>
                ))}
                <Row gutter={16} style={{ marginTop: 18 }}>
                  <Col span={12}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e', marginBottom: 10 }}><AimOutlined style={{ marginRight: 6, color: '#722ed1' }} />学习模式</div>
                    <Descriptions column={1} size="small" bordered styles={{ labelStyle: { fontWeight: 600, fontSize: 11 }, contentStyle: { fontSize: 12 } }}>
                      <Descriptions.Item label="学习风格">{detail.learningPattern.style}</Descriptions.Item>
                      <Descriptions.Item label="最佳时段">{detail.learningPattern.bestPeriod}</Descriptions.Item>
                      <Descriptions.Item label="记忆保持率"><Progress percent={detail.learningPattern.retentionRate} size="small" style={{ width: 120, margin: 0 }} /></Descriptions.Item>
                      <Descriptions.Item label="平均专注">{detail.learningPattern.avgFocusMin}分钟</Descriptions.Item>
                    </Descriptions>
                  </Col>
                  <Col span={12}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e', marginBottom: 10 }}><ThunderboltOutlined style={{ marginRight: 6, color: '#faad14' }} />学习效率</div>
                    {[
                      { label: '效率值', value: detail.efficiency.efficiency },
                      { label: '专注度', value: detail.efficiency.focus },
                      { label: '理解深度', value: detail.efficiency.depth },
                    ].map(m => (
                      <div key={m.label} style={{ marginBottom: 10 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 3 }}>
                          <span style={{ color: '#59557a' }}>{m.label}</span><span style={{ color: '#8a86a3' }}>{m.value}%</span>
                        </div>
                        <Progress percent={m.value} showInfo={false} size="small" strokeColor={m.value >= 70 ? '#52c41a' : m.value >= 45 ? '#faad14' : '#ff4d4f'} trailColor="#eeebf5" />
                      </div>
                    ))}
                  </Col>
                </Row>
              </div>
            ),
          },
          /* ===== Tab 4: 行动建议 ===== */
          {
            key: 'suggestions', label: '行动建议',
            children: (
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e', marginBottom: 10 }}><BulbOutlined style={{ marginRight: 6, color: '#faad14' }} />AI 学习建议</div>
                {detail.suggestions.map((s, i) => (
                  <div key={i} style={{ padding: 14, borderRadius: 10, background: '#f6ffed', border: '1px solid #d9f7be', marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <Text strong style={{ fontSize: 14 }}>{s.title}</Text>
                        <div style={{ marginTop: 4 }}><Text style={{ color: '#59557a', fontSize: 12, lineHeight: 1.7 }}>{s.description}</Text></div>
                      </div>
                      <Space size={4} wrap>
                        <Tag color="purple" style={{ borderRadius: 6, fontSize: 10 }}>⏱ {s.estimatedMinutes}分钟</Tag>
                        <Tag style={{ borderRadius: 6, fontSize: 10, color: diffColor(s.difficulty), borderColor: diffColor(s.difficulty) }}>{s.difficulty}</Tag>
                        <Tag color={s.priority === '高' ? 'error' : s.priority === '中' ? 'warning' : 'processing'} style={{ borderRadius: 6, fontSize: 10 }}>{s.priority}优先</Tag>
                      </Space>
                    </div>
                  </div>
                ))}
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e1b2e', margin: '18px 0 10px' }}><BookOutlined style={{ marginRight: 6, color: '#1890ff' }} />推荐学习资源</div>
                <List dataSource={detail.resources} renderItem={(r, i) => (
                  <List.Item style={{ padding: '10px 0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
                      <div style={{ width: 36, height: 36, borderRadius: 10, background: '#e8f5e9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: '#4caf50' }}>{r.icon}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{r.title}</div>
                        <Space size={8} style={{ marginTop: 2 }}>
                          <Tag style={{ borderRadius: 4, fontSize: 10 }}>{r.type}</Tag>
                          <Text type="secondary" style={{ fontSize: 11 }}><ClockCircleOutlined /> {r.duration}</Text>
                          <Text type="secondary" style={{ fontSize: 11 }}><StarOutlined style={{ color: '#faad14', fontSize: 11 }} /> {r.rating}</Text>
                        </Space>
                      </div>
                    </div>
                  </List.Item>
                )} />
                <div style={{ textAlign: 'center', marginTop: 16 }}>
                  {heatmapPlan ? (
                    <div style={{ background: '#f6ffed', borderRadius: 12, padding: 16, textAlign: 'left', border: '1px solid #b7eb8f' }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#389e0d', marginBottom: 4 }}>✅ 计划已生成：{heatmapPlan.title}</div>
                      <div style={{ fontSize: 12, color: '#59557a', marginBottom: 12 }}>目标分数 {heatmapPlan.target_score} · 共{heatmapPlan.stages?.length || 0}阶段</div>
                      {heatmapPlan.stages?.map((s: any, si: number) => (
                        <div key={si} style={{ marginBottom: 10, padding: '10px 12px', background: '#fff', borderRadius: 8, border: '1px solid #f0edf8' }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#1e1b2e' }}>🔰 {s.name} <Tag style={{ marginLeft: 4, fontSize: 10 }}>{s.duration}</Tag></div>
                          <div style={{ fontSize: 11, color: '#8a86a3', marginBottom: 4 }}>{s.goal}</div>
                          {s.actions?.map((a: any, ai: number) => (
                            <div key={ai} style={{ fontSize: 12, color: '#333', padding: '2px 0', display: 'flex', gap: 6, alignItems: 'center' }}>
                              <span style={{ color: '#6c5ce7' }}>☐</span> {a.description}
                            </div>
                          ))}
                        </div>
                      ))}
                      <div style={{ textAlign: 'center', marginTop: 8 }}>
                        <Button size="small" onClick={onClosePlan} style={{ borderRadius: 6 }}>收起</Button>
                      </div>
                    </div>
                  ) : (
                    <Button type="primary" size="large" icon={<ScheduleOutlined />}
                      loading={planGenerating}
                      style={{ borderRadius: 10, background: '#4caf50', border: 'none', height: 42 }}
                      onClick={onGeneratePlan}>生成个性化学习计划</Button>
                  )}
                </div>
              </div>
            ),
          },
        ]} />
      )}
    </Modal>
  );
}

/* ===================== Main Component ===================== */

interface Props { data: HeatmapCellData[]; title?: string; height?: number }

export default function KnowledgeHeatmap({ data, title }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<HeatmapCellData | null>(null);
  const [detail, setDetail] = useState<KnowledgeDetail | null>(null);
  const [planGenerating, setPlanGenerating] = useState(false);
  const [heatmapPlan, setHeatmapPlan] = useState<any>(null);

  // Build grid from data
  const { cols, rows, grid } = useMemo(() => {
    const cols = [...new Set(data.map(d => d.knowledgePoint))];
    const rows = [...new Set(data.map(d => d.date))];
    const map = new Map<string, HeatmapCellData>();
    data.forEach(d => map.set(`${d.knowledgePoint}|${d.date}`, d));
    return { cols, rows, grid: map };
  }, [data]);

  const handleCellClick = async (d: HeatmapCellData) => {
    setSelected(d);
    setLoading(true);
    setOpen(true);
    try {
      const token = localStorage.getItem('token');
      const resp = await fetch('/api/plan/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic: d.knowledgePoint }),
      });
      const json = await resp.json();
      if (json.code === 200 && json.data) {
        const api = json.data;
        const realDetail: KnowledgeDetail = {
          overview: {
            quizCount: d.masteryLevel > 0 ? Math.round(d.masteryLevel / 5) : 3,
            avgScore: d.masteryLevel,
            studyMinutes: Math.round(d.masteryLevel * 3),
            progressPercent: d.masteryLevel,
            firstStudied: '近期',
            lastStudied: '今天',
            masteryStatus: d.masteryLevel >= 70 ? '优秀' : d.masteryLevel >= 45 ? '良好' : '待提高',
            suggestedFrequency: d.masteryLevel < 50 ? '每天45分钟' : d.masteryLevel < 75 ? '每周3次' : '每周1-2次',
          },
          timeline: [
            { date: '最近', score: d.masteryLevel, activity: `当前${d.knowledgePoint}掌握评估`, durationMin: 25, label: '评估' },
          ],
          timeDistribution: [{ period: '综合', hours: Math.round(d.masteryLevel * 0.05), percent: 100 }],
          performanceDist: [
            { level: '优秀 (≥80)', count: d.masteryLevel >= 80 ? 1 : 0, color: '#52c41a' },
            { level: '良好 (60-79)', count: d.masteryLevel >= 60 && d.masteryLevel < 80 ? 1 : 0, color: '#faad14' },
            { level: '待提高 (<60)', count: d.masteryLevel < 60 ? 1 : 0, color: '#ff4d4f' },
          ],
          relatedPoints: (api.related || []).map((name: string, i: number) => ({
            name, mastery: Math.round(30 + Math.random() * 40), relevance: 0.9 - i * 0.15,
          })),
          weakAreas: (api.difficulties || []).map((d: any) => ({
            name: d.title || d,
            currentMastery: Math.max(20, d.masteryLevel - 15),
            severity: d.level === 'hard' ? '高' as const : '中' as const,
            suggestion: d.content || '针对性练习',
          })),
          learningPattern: { style: '综合型', bestPeriod: '灵活安排', retentionRate: d.masteryLevel + 5, avgFocusMin: 25 },
          efficiency: { efficiency: d.masteryLevel, focus: 60, depth: Math.round(d.masteryLevel * 0.7) },
          suggestions: (api.study_tips ? [{
            title: '学习建议', description: api.study_tips, estimatedMinutes: 30, difficulty: '中等' as const, priority: '高' as const,
          }] : []).concat((api.key_points || []).map((kp: any) => ({
            title: kp.title || kp,
            description: kp.content || '',
            estimatedMinutes: 20,
            difficulty: (kp.importance === 'high' ? '较难' : '中等') as '较难' | '中等' | '简单',
            priority: (kp.importance === 'high' ? '高' : '中') as '高' | '中' | '低',
          }))),
          resources: (api.prerequisites || []).map((p: string, i: number) => ({
            icon: <BookOutlined />, title: p, type: '前置知识', duration: '30分钟', rating: 4,
          })),
        };
        setDetail(realDetail);
      } else {
        setDetail(getMockDetail(d.knowledgePoint, d.masteryLevel));
      }
    } catch {
      setDetail(getMockDetail(d.knowledgePoint, d.masteryLevel));
    } finally {
      setLoading(false);
    }
  };

  if (!data || data.length === 0) {
    return <div style={{ textAlign: 'center', padding: 40, color: '#8a86a3' }}>暂无数据</div>;
  }

  return (
    <div style={{ position: 'relative' }}>
      {title && <div style={{ fontSize: 15, fontWeight: 700, color: '#1e1b2e', marginBottom: 16 }}>{title}</div>}

      {/* ===== Custom HTML Heatmap ===== */}
      <div style={{ overflowX: 'auto' }}>
        <div style={{ display: 'inline-grid', gridTemplateColumns: `100px repeat(${cols.length}, 1fr)`, gap: 0, border: '1px solid #e8e4f0', borderRadius: 10, overflow: 'hidden' }}>
          {/* Top-left corner */}
          <div style={{ padding: '10px 12px', fontSize: 12, fontWeight: 600, color: '#8a86a3', background: '#faf9f7', borderBottom: '1px solid #f0edf8', borderRight: '1px solid #f0edf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>知识/时间</div>
          {/* Column headers */}
          {cols.map(col => (
            <div key={col} style={{ padding: '10px 8px', fontSize: 12, fontWeight: 600, color: '#1e1b2e', background: '#faf9f7', borderBottom: '1px solid #f0edf8', textAlign: 'center', whiteSpace: 'nowrap' }}>{col}</div>
          ))}
          {/* Rows */}
          {rows.map(date => (
            <>
              {/* Row header */}
              <div key={`h-${date}`} style={{ padding: '10px 12px', fontSize: 12, fontWeight: 500, color: '#59557a', background: '#faf9f7', borderRight: '1px solid #f0edf8', whiteSpace: 'nowrap' }}>{date}</div>
              {/* Cells */}
              {cols.map(kp => {
                const key = `${kp}|${date}`;
                const cell = grid.get(key);
                const level = cell?.masteryLevel ?? 0;
                return (
                  <Tooltip key={key} title={cell ? `${cell.knowledgePoint} · ${cell.date} · 掌握度 ${cell.masteryLevel}%` : `${kp} · ${date} · 无数据`}>
                    <div
                      onClick={() => cell && handleCellClick(cell)}
                      style={{
                        padding: '18px 16px', textAlign: 'center', fontSize: 14, fontWeight: 600,
                        background: cell ? getBgColor(level) : '#f9f9f9',
                        color: cell ? getTextColor(level) : '#ccc',
                        cursor: cell ? 'pointer' : 'default',
                        borderRight: '1px solid #f5f3f9',
                        borderBottom: '1px solid #f5f3f9',
                        transition: 'all 0.15s',
                        userSelect: 'none',
                        position: 'relative',
                      }}
                      onMouseEnter={e => {
                        if (cell) {
                          e.currentTarget.style.transform = 'scale(1.05)';
                          e.currentTarget.style.zIndex = '2';
                          e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,.15)';
                          e.currentTarget.style.borderRadius = '6px';
                        }
                      }}
                      onMouseLeave={e => {
                        if (cell) {
                          e.currentTarget.style.transform = '';
                          e.currentTarget.style.zIndex = '';
                          e.currentTarget.style.boxShadow = '';
                          e.currentTarget.style.borderRadius = '';
                        }
                      }}
                    >
                      {cell ? `${cell.masteryLevel}%` : '-'}
                    </div>
                  </Tooltip>
                );
              })}
            </>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 11, color: '#8a86a3' }}>
        <span>低</span>
        {['#e8f5e9', '#c8e6c9', '#a5d6a7', '#81c784', '#4caf50', '#2e7d32'].map(c => (
          <div key={c} style={{ width: 20, height: 14, borderRadius: 3, background: c }} />
        ))}
        <span>高</span>
      </div>

      {/* Detail Modal */}
      <DetailModal open={open} onClose={() => setOpen(false)} selected={selected} detail={detail} loading={loading}
        heatmapPlan={heatmapPlan} planGenerating={planGenerating}
        onClosePlan={() => setHeatmapPlan(null)}
        onGeneratePlan={async () => {
          setPlanGenerating(true);
          try {
            const token = localStorage.getItem('token');
            const resp = await fetch('/api/plan/generate-from-heatmap', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ knowledge_point: selected?.knowledgePoint || '', mastery_level: selected?.masteryLevel || 50 }),
            });
            const json = await resp.json();
            if (json.code === 200) {
              setHeatmapPlan(json.data);
              message.success('计划已生成，可前往学习规划页面查看');
            } else {
              message.error('生成失败');
            }
          } catch { message.error('网络错误'); }
          finally { setPlanGenerating(false); }
        }}
      />
    </div>
  );
}
