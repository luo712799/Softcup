import { Tag, Progress, Spin, Typography } from 'antd';
import { BulbOutlined } from '@ant-design/icons';
import {
  DIM_KEYS, DIM_LABELS, DIM_ANGLES, STAGE_LABELS, STAGE_COLORS, R, C,
} from '../hooks/usePortraitData';

const { Text, Paragraph } = Typography;

interface PortraitPanelProps {
  data: any;
  loading: boolean;
  curScores: Record<string, number>;
  cPts: { x: number; y: number; key: string }[];
  hPts: { x: number; y: number; key: string }[] | null;
  selDim: string;
  hoveredDim: string | null;
  summary: string;
  entropy: number;
  hIdx: number;
  snapshots: any[];
  setSelDim: (d: string) => void;
  setHoveredDim: (d: string | null) => void;
}

export default function PortraitPanel(props: PortraitPanelProps) {
  const {
    loading, curScores, cPts, hPts, selDim, hoveredDim, summary, entropy,
    hIdx, snapshots, setSelDim, setHoveredDim,
  } = props;

  const histDate = hIdx >= 0 && snapshots[hIdx]
    ? (snapshots[hIdx].timestamp?.slice(0, 10) || snapshots[hIdx].date?.slice(0, 10) || '')
    : '';

  if (loading) {
    // Skeleton placeholder — keeps layout stable while data loads
    return (
      <>
        <div style={{
          background: '#fff', borderRadius: 14, border: '1px solid #E9EDF4',
          padding: 10, display: 'flex', justifyContent: 'center', alignItems: 'center',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)', height: C * 2, maxHeight: 340,
        }}>
          <Spin size="default" />
        </div>
        <div style={{
          background: '#fff', borderRadius: 14, border: '1px solid #E9EDF4',
          padding: '14px 16px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <Spin size="small" /><Text style={{ fontSize: 12, color: '#94A3B8' }}>加载画像数据...</Text>
        </div>
        <div style={{
          background: '#fff', borderRadius: 14, border: '1px solid #E9EDF4',
          padding: '14px 16px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          height: 120,
        }} />
      </>
    );
  }

  return (
    <>
      {/* 1. 六维雷达图 */}
      <div style={{
        background: '#fff', borderRadius: 14, border: '1px solid #E9EDF4',
        padding: 10, display: 'flex', justifyContent: 'center',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)', flexShrink: 0,
      }}>
        <svg
          width={C * 2} height={C * 2}
          viewBox={`0 0 ${C * 2} ${C * 2}`}
          style={{ maxWidth: '100%' }}
        >
          {[.25, .5, .75, 1].map(s => {
            const r = R * s;
            return (
              <g key={s}>
                <circle cx={C} cy={C} r={r} fill="none" stroke="#E9EDF4"
                  strokeWidth={s === 1 ? 1.2 : .6}
                  strokeDasharray={s === .5 ? '4 3' : undefined} />
              </g>
            );
          })}
          {DIM_ANGLES.map((a, i) => (
            <line key={i} x1={C} y1={C} x2={C + Math.cos(a) * R} y2={C + Math.sin(a) * R}
              stroke="#E9EDF4" strokeWidth={.6} />
          ))}
          {hPts && (
            <>
              <polygon
                points={hPts.map(p => `${C + p.x},${C + p.y}`).join(' ')}
                fill="rgba(251,191,36,0.1)" stroke="#F59E0B" strokeWidth={2}
                strokeDasharray="6 3"
              />
              {/* 历史顶点圆点 */}
              {hPts.map((p, i) => (
                <circle key={`h${i}`} cx={C + p.x} cy={C + p.y} r={4}
                  fill="#F59E0B" stroke="#fff" strokeWidth={1.5} opacity={0.8} />
              ))}
            </>
          )}
          <polygon
            points={cPts.map(p => `${C + p.x},${C + p.y}`).join(' ')}
            fill="rgba(79,70,229,.06)" stroke="#4F46E5" strokeWidth={1.8}
          />
          {cPts.map((p, i) => {
            const h = hoveredDim === p.key || selDim === p.key;
            const r = h ? 5 : 3.5;
            return (
              <g key={i} style={{ cursor: 'pointer' }}
                onClick={() => setSelDim(p.key)}
                onMouseEnter={() => setHoveredDim(p.key)}
                onMouseLeave={() => setHoveredDim(null)}>
                <circle cx={C + p.x} cy={C + p.y} r={r}
                  fill={h ? '#818CF8' : '#A5B4FC'} stroke="#fff" strokeWidth={1.5} />
                {h && (
                  <circle cx={C + p.x} cy={C + p.y} r={r + 3}
                    fill="none" stroke="#4F46E5" strokeWidth={1.2} opacity={.2} />
                )}
              </g>
            );
          })}
          {cPts.map((p, i) => {
            const a = DIM_ANGLES[i]; const lR = R + 34;
            const lx = C + Math.cos(a) * lR;
            const ly = C + Math.sin(a) * lR;
            return (
              <g key={`l${i}`} style={{ cursor: 'pointer' }}
                onClick={() => setSelDim(p.key)}>
                <rect x={lx - 26} y={ly - 8} width={52} height={16} rx={5}
                  fill="rgba(255,255,255,.92)" stroke="#E9EDF4" strokeWidth={.5} />
                <text x={lx} y={ly + 2} textAnchor="middle" fontSize={9}
                  fontWeight={600} fill="#0F172A">{DIM_LABELS[p.key]}</text>
              </g>
            );
          })}
          <circle cx={C} cy={C} r={18} fill="#fff" stroke="#E9EDF4" strokeWidth={.8} />
          <text x={C} y={C - 2} textAnchor="middle" fontSize={9} fill="#94A3B8">熵</text>
          <text x={C} y={C + 8} textAnchor="middle" fontSize={11} fontWeight={700}
            fill={entropy > 40 ? '#DC2626' : entropy > 25 ? '#D97706' : '#16A34A'}>{entropy}</text>
          {/* 历史快照日期标签 */}
          {histDate && (
            <text x={C} y={C + 26} textAnchor="middle" fontSize={8} fill="#F59E0B" fontWeight={600}>
              {histDate}
            </text>
          )}
        </svg>
      </div>

      {/* 2. AI学习洞察 */}
      <div style={{
        background: '#fff', borderRadius: 14, border: '1px solid #E9EDF4',
        padding: '14px 16px', maxHeight: 100, overflowY: 'auto',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)', flexShrink: 0,
      }}>
        <Text style={{ fontSize: 11, color: '#4F46E5', fontWeight: 600, display: 'block', marginBottom: 6 }}>
          <BulbOutlined /> AI学习洞察
        </Text>
        <Paragraph style={{ fontSize: 12, color: '#475569', lineHeight: 1.7, margin: 0 }}>
          {summary || '正在基于画像数据生成洞察分析...'}
        </Paragraph>
      </div>

      {/* 3. 六维指标卡片 — 2列 × 3排 */}
      <div style={{
        background: '#fff', borderRadius: 14, border: '1px solid #E9EDF4',
        padding: '12px 14px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      }}>
        <Text style={{ fontSize: 11, color: '#94A3B8', display: 'block', marginBottom: 10 }}>
          六维画像指标
        </Text>
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8,
        }}>
          {DIM_KEYS.map(k => {
            const score = curScores[k] || 25;
            const st = score >= 80 ? 3 : score >= 60 ? 2 : score >= 40 ? 1 : 0;
            const isActive = selDim === k;
            return (
              <div key={k}
                onClick={() => setSelDim(k)}
                style={{
                  cursor: 'pointer', padding: '8px 10px',
                  borderRadius: 10,
                  background: isActive ? '#EEF2FF' : '#F8FAFC',
                  border: isActive ? '1px solid #C7D2FE' : '1px solid #E9EDF4',
                  transition: 'all 0.2s',
                }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{
                    fontSize: 11, fontWeight: isActive ? 600 : 500,
                    color: isActive ? '#4F46E5' : '#334155',
                  }}>
                    {DIM_LABELS[k]}
                  </Text>
                  <Text style={{
                    fontSize: 14, fontWeight: 700, color: '#0F172A',
                  }}>
                    {score}
                  </Text>
                </div>
                <Progress percent={score} showInfo={false}
                  strokeColor={STAGE_COLORS[st]} trailColor="#E9EDF4"
                  size="small" strokeWidth={4} />
                <Tag color={['red', 'orange', 'blue', 'green'][st]}
                  style={{ borderRadius: 8, fontSize: 9, margin: '4px 0 0 0', padding: '0 6px', lineHeight: '18px' }}>
                  {STAGE_LABELS[st]}
                </Tag>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
