import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Typography, Spin, Table, Tag, Empty, Progress } from 'antd';
import {
  TeamOutlined, RiseOutlined, BookOutlined, BugOutlined,
  QuestionCircleOutlined, DashboardOutlined,
} from '@ant-design/icons';
import MiniRadar from '../components/MiniRadar';

const { Title, Text } = Typography;

const DIM_LABELS: Record<string, string> = {
  knowledge: '知识掌握', cognitive: '认知风格', error: '易错模式',
  engagement: '学习投入', focus: '专注度', goal: '目标对齐',
};
const DIM_COLORS: Record<string, string> = {
  knowledge: '#4F46E5', cognitive: '#7C3AED', error: '#0EA5E9',
  engagement: '#10B981', focus: '#F59E0B', goal: '#EF4444',
};

export default function TeacherDashboard() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    const token = localStorage.getItem('token');
    try {
      const r = await fetch('/api/teacher/summary', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await r.json();
      if (d.code === 200) setData(d.data);
    } catch {} finally { setLoading(false); }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  const portrait = data?.avg_portrait || {};
  const radarDims = Object.entries(portrait).map(([k, v]) => ({
    key: k,
    label: DIM_LABELS[k] || k,
    score: v as number,
  }));

  const hotColumns = [
    { title: '高频提问', dataIndex: 'question', key: 'question', ellipsis: true },
    { title: '次数', dataIndex: 'count', key: 'count', width: 60,
      render: (c: number) => <Tag color="blue">{c}</Tag> },
  ];

  const stuckColumns = [
    { title: '卡点知识点', dataIndex: 0, key: 'keyword', render: (t: string) => <Text strong>{t}</Text> },
    { title: '卡住次数', dataIndex: 1, key: 'count', width: 80,
      render: (c: number) => <Tag color="red">{c}</Tag> },
  ];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 0 24px' }}>
      {/* Header */}
      <div style={{ marginBottom: 20 }}>
        <Title level={4} style={{ margin: 0, fontWeight: 700, color: '#0F172A' }}>
          <DashboardOutlined style={{ marginRight: 8, color: '#4F46E5' }} />教师看板
        </Title>
        <Text style={{ color: '#64748B', fontSize: 13 }}>
          班级整体学习情况概览 · 数据每30秒自动刷新
        </Text>
      </div>

      {/* Stat Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={12} sm={6}>
          <Card bordered={false} style={cardStyle}>
            <Statistic title="班级人数" value={data?.student_count || 0}
              prefix={<TeamOutlined style={{ color: '#4F46E5' }} />}
              valueStyle={{ color: '#0F172A', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card bordered={false} style={cardStyle}>
            <Statistic title="平均进度" value={data?.avg_progress || 0}
              suffix="%" precision={1}
              prefix={<RiseOutlined style={{ color: '#10B981' }} />}
              valueStyle={{ color: '#0F172A', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card bordered={false} style={cardStyle}>
            <Statistic title="资源总数" value={
              (data?.resource_stats || []).reduce((s: number, r: any) => s + r.count, 0)
            }
              prefix={<BookOutlined style={{ color: '#F59E0B' }} />}
              valueStyle={{ color: '#0F172A', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card bordered={false} style={cardStyle}>
            <Statistic title="卡点数量" value={data?.stuck_steps?.length || 0}
              prefix={<BugOutlined style={{ color: '#DC2626' }} />}
              valueStyle={{ color: '#0F172A', fontWeight: 700 }} />
          </Card>
        </Col>
      </Row>

      {/* Main Content */}
      <Row gutter={[16, 16]}>
        {/* Left: Portrait Radar */}
        <Col xs={24} md={10}>
          <Card bordered={false} style={cardStyle}
            title={<span style={{ fontWeight: 600, fontSize: 15 }}>班级平均6维画像</span>}>
            {radarDims.length > 0 ? (
              <div style={{ display: 'flex', gap: 40, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                <MiniRadar dimensions={radarDims} size={240} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {radarDims.map(d => (
                    <div key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: 2, background: DIM_COLORS[d.key] || '#6c5ce7', flexShrink: 0 }} />
                      <Text style={{ fontSize: 12, width: 56, color: '#475569' }}>{d.label}</Text>
                      <Progress percent={d.score} showInfo={false} size="small"
                        strokeColor={DIM_COLORS[d.key] || '#6c5ce7'}
                        trailColor="#F1F5F9" style={{ width: 100, margin: 0 }} />
                      <Text strong style={{ fontSize: 13, width: 30, textAlign: 'right' }}>{d.score}</Text>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <Empty description="暂无画像数据" />
            )}
          </Card>
        </Col>

        {/* Right: Resource Stats */}
        <Col xs={24} md={14}>
          <Card bordered={false} style={cardStyle}
            title={<span style={{ fontWeight: 600, fontSize: 15 }}>资源分布</span>}>
            {(data?.resource_stats || []).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {data.resource_stats.map((r: any, i: number) => {
                  const total = data.resource_stats.reduce((s: number, x: any) => s + x.count, 0) || 1;
                  const pct = Math.round(r.count / total * 100);
                  return (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <Text style={{ fontSize: 13, width: 80, color: '#475569', flexShrink: 0 }}>{r.type}</Text>
                      <div style={{ flex: 1 }}>
                        <Progress percent={pct} showInfo={false}
                          strokeColor={['#4F46E5','#10B981','#F59E0B','#0EA5E9','#7C3AED'][i % 5]}
                          trailColor="#F1F5F9" size="small" />
                      </div>
                      <Text strong style={{ fontSize: 13, width: 36, textAlign: 'right' }}>{r.count}</Text>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty description="暂无资源数据" />
            )}
          </Card>
        </Col>
      </Row>

      {/* Bottom Row: Hot Questions + Stuck Steps */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} md={12}>
          <Card bordered={false} style={cardStyle}
            title={<span style={{ fontWeight: 600, fontSize: 15 }}>
              <QuestionCircleOutlined style={{ color: '#0EA5E9', marginRight: 6 }} />高频提问
            </span>}>
            {(data?.hot_questions || []).length > 0 ? (
              <Table dataSource={data.hot_questions} columns={hotColumns}
                rowKey="question" size="small" pagination={false} showHeader={false} />
            ) : (
              <Empty description="暂无提问记录" />
            )}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card bordered={false} style={cardStyle}
            title={<span style={{ fontWeight: 600, fontSize: 15 }}>
              <BugOutlined style={{ color: '#DC2626', marginRight: 6 }} />关卡卡点
            </span>}>
            {(data?.stuck_steps || []).length > 0 ? (
              <Table dataSource={data.stuck_steps} columns={stuckColumns}
                rowKey={(r: any) => r[0]} size="small" pagination={false} showHeader={false} />
            ) : (
              <Empty description="暂无卡点数据" />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  borderRadius: 14,
  border: '1px solid #E9EDF4',
  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
  height: '100%',
};
